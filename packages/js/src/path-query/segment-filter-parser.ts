import type { FilterEvaluatorInterface } from '../contracts/filter-evaluator-interface.js';
import type { SecurityGuardInterface } from '../contracts/security-guard-interface.js';
import type { FilterCondition, FilterExpression, FilterTerm } from './segment-type.js';
import { InvalidFormatException } from '../exceptions/invalid-format-exception.js';

/**
 * Parse and evaluate filter predicate expressions for path queries.
 *
 * Handles `[?expression]` syntax with comparison operators (==, !=, >, <, >=, <=),
 * logical operators (&& and ||), and built-in functions (starts_with, contains, values).
 * Supports arithmetic expressions and nested field access via dot-notation.
 *
 * @internal
 *
 * @see FilterEvaluatorInterface  Contract this class implements.
 * @see SegmentParser             Uses this for filter segment parsing.
 * @see SegmentPathResolver       Uses this for filter evaluation during resolution.
 * @see SecurityGuardInterface    Guards field access against forbidden keys.
 */
export class SegmentFilterParser implements FilterEvaluatorInterface {
    /**
     * Create a filter parser with security guard for field validation.
     *
     * @param guard - Key validator for field access.
     */
    constructor(private readonly guard: SecurityGuardInterface) {}

    /**
     * Parse a filter expression into structured terms and logical operators.
     *
     * `&&` binds tighter than `||`, parentheses group terms, and a leading `!`
     * negates a condition or a group.
     *
     * @param expression - Raw filter string (e.g. "age>18 && active==true").
     * @returns Parsed structure with terms and logical operators.
     *
     * @throws {InvalidFormatException} When the expression syntax is invalid.
     */
    parse(expression: string): FilterExpression {
        const parts = this.splitLogical(expression);
        const conditions = parts.tokens.map((token) => this.parseTerm(token.trim()));

        return { conditions, logicals: parts.operators };
    }

    /**
     * Evaluate a parsed filter expression against a data item.
     *
     * Every term is evaluated, then `&&` chains are combined before `||`.
     *
     * @param item - Data item to test.
     * @param expr - Parsed expression.
     * @returns True if the item satisfies the expression.
     */
    evaluate(item: Record<string, unknown>, expr: FilterExpression): boolean {
        if (expr.conditions.length === 0) {
            return false;
        }

        const results = expr.conditions.map((term) => this.evaluateTerm(item, term));
        let anyChain = false;
        let chain = results[0];

        for (let i = 0; i < expr.logicals.length; i++) {
            if (expr.logicals[i] === '&&') {
                chain = chain && results[i + 1];
            } else {
                anyChain = anyChain || chain;
                chain = results[i + 1];
            }
        }

        return anyChain || chain;
    }

    /**
     * Evaluate one term, applying its negation.
     *
     * @param item - Data item.
     * @param term - Condition or group.
     * @returns Result of the term.
     */
    private evaluateTerm(item: Record<string, unknown>, term: FilterTerm): boolean {
        const result =
            'group' in term ? this.evaluate(item, term.group) : this.evaluateCondition(item, term);

        return term.negated === true ? !result : result;
    }

    /**
     * Split expression by top-level logical operators (&& and ||).
     *
     * Operators inside quotes or parentheses are not split points.
     *
     * @param expression - Raw expression string.
     * @returns Tokens and their joining operators.
     *
     * @throws {InvalidFormatException} When quotes or parentheses are unbalanced.
     */
    private splitLogical(expression: string): { tokens: string[]; operators: string[] } {
        const tokens: string[] = [];
        const operators: string[] = [];
        let current = '';
        let depth = 0;
        let stringChar = '';

        for (let i = 0; i < expression.length; i++) {
            const ch = expression[i];

            if (stringChar !== '') {
                current += ch;
                if (ch === stringChar) {
                    stringChar = '';
                }
                continue;
            }

            if (ch === "'" || ch === '"') {
                stringChar = ch;
            } else if (ch === '(') {
                depth++;
            } else if (ch === ')') {
                depth--;
                if (depth < 0) {
                    throw new InvalidFormatException(
                        `Unbalanced parentheses in filter: "${expression}"`,
                    );
                }
            } else if (depth === 0 && (ch === '&' || ch === '|') && expression[i + 1] === ch) {
                tokens.push(current);
                operators.push(ch + ch);
                current = '';
                i++;
                continue;
            }

            current += ch;
        }

        if (stringChar !== '') {
            throw new InvalidFormatException(`Unterminated string in filter: "${expression}"`);
        }

        if (depth !== 0) {
            throw new InvalidFormatException(`Unbalanced parentheses in filter: "${expression}"`);
        }

        tokens.push(current);
        return { tokens, operators };
    }

    /**
     * Parse one term: a negation, a parenthesised group or a condition.
     *
     * A group's inner text is parsed as a full expression, so text after the
     * closing parenthesis leaves the inner text unbalanced and is rejected there.
     *
     * @param token - Trimmed term text.
     * @returns Parsed term.
     *
     * @throws {InvalidFormatException} When the term syntax is invalid.
     */
    private parseTerm(token: string): FilterTerm {
        if (token.startsWith('!')) {
            const inner = this.parseTerm(token.substring(1).trim());
            return { ...inner, negated: inner.negated !== true };
        }

        if (token.startsWith('(')) {
            return { group: this.parse(token.substring(1, token.length - 1)) };
        }

        return this.parseCondition(token);
    }

    /**
     * Parse a single condition token into a structured object.
     *
     * @param token - Single condition (e.g. "age>18", "starts_with(@.name, 'J')").
     * @returns Parsed condition.
     *
     * @throws {InvalidFormatException} When the condition syntax is invalid.
     */
    private parseCondition(token: string): FilterCondition {
        const funcCompareMatch = token.match(/^(\w+)\(([^)]*)\)\s*(>=|<=|!=|==|>|<)\s*(.+)$/);
        if (funcCompareMatch) {
            const func = funcCompareMatch[1];
            const argsRaw = funcCompareMatch[2];
            const operator = funcCompareMatch[3];
            const rawValue = funcCompareMatch[4].trim();
            const funcArgs = argsRaw.split(',').map((a) => a.trim());

            return {
                field: funcArgs[0],
                operator,
                value: this.parseValue(rawValue),
                func,
                funcArgs,
            };
        }

        const funcBoolMatch = token.match(/^(\w+)\(([^)]*)\)$/);
        if (funcBoolMatch) {
            const func = funcBoolMatch[1];
            const argsRaw = funcBoolMatch[2];
            const funcArgs = argsRaw.split(',').map((a) => a.trim());

            return {
                field: funcArgs[0],
                operator: '==',
                value: true,
                func,
                funcArgs,
            };
        }

        const found = this.findOperator(token);
        if (found !== null) {
            const field = token.substring(0, found.pos).trim();
            const rawValue = token.substring(found.pos + found.op.length).trim();

            if (this.isValidField(field) && rawValue !== '') {
                return {
                    field,
                    operator: found.op,
                    value: this.parseValue(rawValue),
                };
            }
        }

        throw new InvalidFormatException(`Invalid filter condition: "${token}"`);
    }

    /**
     * Find the first comparison operator in a condition.
     *
     * A quote before the operator would belong to the field, which
     * {@link isValidField} rejects, so quotes need no special handling here.
     *
     * @param token - Condition text.
     * @returns Operator and its position, or null when there is none.
     */
    private findOperator(token: string): { op: string; pos: number } | null {
        const match = /(>=|<=|!=|==|>|<)/.exec(token);

        return match === null ? null : { op: match[1], pos: match.index };
    }

    /**
     * Check that the left side of a comparison is a field path or arithmetic.
     *
     * @param field - Trimmed left side.
     * @returns True when the field can be resolved.
     */
    private isValidField(field: string): boolean {
        return /^[^\s'"()!=<>&|]+$/.test(field) || this.isArithmetic(field);
    }

    /**
     * Check whether a field is a two-operand arithmetic expression.
     *
     * @param field - Trimmed left side.
     * @returns True for expressions such as "@.price * @.qty".
     */
    private isArithmetic(field: string): boolean {
        return /^[@\w.]+\s*[+\-*/]\s*[@\w.]+$/.test(field);
    }

    /**
     * Parse a raw value string to its native type.
     *
     * @param raw - Raw value (e.g. "true", "'hello'", "42").
     * @returns Native value.
     */
    private parseValue(raw: string): boolean | null | number | string {
        if (raw === 'true') return true;
        if (raw === 'false') return false;
        if (raw === 'null') return null;
        return this.parseValueDefault(raw);
    }

    /**
     * Parse a non-keyword raw value to number or string.
     *
     * @param raw - Raw value string.
     * @returns Typed value.
     */
    private parseValueDefault(raw: string): number | string {
        if (
            (raw.startsWith("'") && raw.endsWith("'")) ||
            (raw.startsWith('"') && raw.endsWith('"'))
        ) {
            return raw.substring(1, raw.length - 1);
        }

        return this.numericLiteral(raw) ?? raw;
    }

    /**
     * Coerce a raw token to a number using a runtime-agnostic rule.
     *
     * Only plain decimal integers and decimal floats (including scientific
     * notation) are treated as numbers. Hex (`0x`), binary (`0b`), octal
     * (`0o`), and underscore-grouped literals are intentionally left as
     * strings so PHP and JS produce identical results for untrusted input.
     *
     * The branch is chosen by which pattern matched (not by the presence of a
     * dot), so `1e3` parses as the number 1000. JS has a single number type,
     * so integral and fractional values are both plain numbers — this mirrors
     * the PHP side, which collapses integral values (1e3 → int 1000) so they
     * compare equal to integer data under strict equality.
     *
     * @param raw - Raw token.
     * @returns The number, or null when the token is not numeric.
     */
    private numericLiteral(raw: string): number | null {
        // Plain decimal integer (handled first so the float branch below
        // always carries a dot or exponent).
        if (/^[+-]?\d+$/.test(raw)) {
            return parseInt(raw, 10);
        }

        // Decimal float (with a dot, optional exponent) or an integer mantissa
        // with a mandatory exponent (e.g. 1e3). Hex/binary/octal never match.
        if (/^[+-]?(?:(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?|\d+[eE][+-]?\d+)$/.test(raw)) {
            return parseFloat(raw);
        }

        return null;
    }

    /**
     * Evaluate a single parsed condition against a data item.
     *
     * @param item - Data item.
     * @param condition - Parsed condition.
     * @returns True if the condition is satisfied.
     */
    private evaluateCondition(item: Record<string, unknown>, condition: FilterCondition): boolean {
        let fieldValue: unknown;

        if (condition.func !== undefined) {
            fieldValue = this.evaluateFunction(item, condition.func, condition.funcArgs ?? []);
        } else if (/[@\w.]+\s*[+\-*/]\s*[@\w.]+/.test(condition.field)) {
            fieldValue = this.resolveArithmetic(item, condition.field);
        } else {
            fieldValue = this.resolveFilterArg(item, condition.field);
        }

        const expected = condition.value;

        if (condition.operator === '==') {
            return fieldValue === expected;
        }
        if (condition.operator === '!=') {
            return fieldValue !== expected;
        }

        // Relational operators only compare two numbers. Any other type
        // combination yields false, keeping PHP and JS identical (PHP's
        // native mixed-type comparison and JS coercion diverge otherwise).
        if (typeof fieldValue !== 'number' || typeof expected !== 'number') {
            return false;
        }

        switch (condition.operator) {
            case '>':
                return fieldValue > expected;
            case '<':
                return fieldValue < expected;
            case '>=':
                return fieldValue >= expected;
            case '<=':
                return fieldValue <= expected;
            default:
                return false;
        }
    }

    /**
     * Dispatch and evaluate a built-in filter function.
     *
     * @param item - Data item.
     * @param func - Function name.
     * @param funcArgs - Function arguments.
     * @returns Function result.
     *
     * @throws {InvalidFormatException} When the function name is unknown.
     */
    private evaluateFunction(
        item: Record<string, unknown>,
        func: string,
        funcArgs: ReadonlyArray<string>,
    ): unknown {
        switch (func) {
            case 'starts_with':
                return this.evalStartsWith(item, funcArgs);
            case 'contains':
                return this.evalContains(item, funcArgs);
            case 'values':
                return this.evalValues(item, funcArgs);
            default:
                throw new InvalidFormatException(`Unknown filter function: "${func}"`);
        }
    }

    /**
     * Evaluate the starts_with() filter function.
     *
     * @param item - Data item.
     * @param funcArgs - [field, prefix].
     * @returns True if the field value starts with the prefix.
     */
    private evalStartsWith(
        item: Record<string, unknown>,
        funcArgs: ReadonlyArray<string>,
    ): boolean {
        const val = this.resolveFilterArg(item, funcArgs[0] ?? '@');
        if (typeof val !== 'string') {
            return false;
        }

        const prefix = String(this.parseValue((funcArgs[1] ?? '').trim()));
        return val.startsWith(prefix);
    }

    /**
     * Evaluate the contains() filter function.
     *
     * @param item - Data item.
     * @param funcArgs - [field, needle].
     * @returns True if the field value contains the needle.
     */
    private evalContains(item: Record<string, unknown>, funcArgs: ReadonlyArray<string>): boolean {
        const val = this.resolveFilterArg(item, funcArgs[0] ?? '@');
        const needle = String(this.parseValue((funcArgs[1] ?? '').trim()));

        if (typeof val === 'string') {
            return val.includes(needle);
        }

        if (Array.isArray(val)) {
            return val.includes(needle);
        }

        return false;
    }

    /**
     * Evaluate the values() filter function (returns count).
     *
     * @param item - Data item.
     * @param funcArgs - [field].
     * @returns Number of elements in the field array, or 0.
     */
    private evalValues(item: Record<string, unknown>, funcArgs: ReadonlyArray<string>): number {
        const val = this.resolveFilterArg(item, funcArgs[0] ?? '@');
        if (Array.isArray(val)) {
            return val.length;
        }
        return 0;
    }

    /**
     * Resolve an arithmetic expression from a filter predicate.
     *
     * @param item - Data item for field resolution.
     * @param expr - Arithmetic expression (e.g. "@.price * @.qty").
     * @returns Computed result, or null on failure.
     */
    private resolveArithmetic(item: Record<string, unknown>, expr: string): number | null {
        const m = expr.match(/^([@\w.]+)\s*([+\-*/])\s*([@\w.]+|\d+(?:\.\d+)?)$/);
        if (!m) {
            return null;
        }

        const toNumber = (token: string): number | null => {
            if (!token.startsWith('@')) {
                const literal = this.numericLiteral(token);
                if (literal !== null) {
                    return literal;
                }
            }

            const val = this.resolveFilterArg(item, token);

            if (typeof val === 'number') {
                return val;
            }

            if (typeof val === 'string') {
                return this.numericLiteral(val);
            }

            return null;
        };

        const left = toNumber(m[1]);
        const right = toNumber(m[3]);

        if (left === null || right === null) {
            return null;
        }

        switch (m[2]) {
            case '+':
                return left + right;
            case '-':
                return left - right;
            case '*':
                return left * right;
            default:
                return right !== 0 ? left / right : null;
        }
    }

    /**
     * Resolve a filter argument to its value from the data item.
     *
     * @param item - Data item.
     * @param arg - Argument ("@", "@.field", or "field").
     * @returns Resolved value.
     */
    private resolveFilterArg(item: Record<string, unknown>, arg: string): unknown {
        if (arg === '' || arg === '@') {
            return item;
        }

        if (arg.startsWith('@.')) {
            return this.resolveField(item, arg.substring(2));
        }

        return this.resolveField(item, arg);
    }

    /**
     * Resolve a dot-separated field path from a data item.
     *
     * @param item - Data item.
     * @param field - Dot-separated field path.
     * @returns Resolved value, or null if not found.
     *
     * @throws {SecurityException} When a field key is forbidden.
     */
    private resolveField(item: Record<string, unknown>, field: string): unknown {
        if (field.includes('.')) {
            let current: unknown = item;
            for (const key of field.split('.')) {
                this.guard.assertSafeKey(key);

                if (
                    typeof current === 'object' &&
                    current !== null &&
                    Object.prototype.hasOwnProperty.call(current, key)
                ) {
                    current = (current as Record<string, unknown>)[key];
                } else {
                    return null;
                }
            }
            return current;
        }

        this.guard.assertSafeKey(field);
        return (item as Record<string, unknown>)[field] ?? null;
    }
}
