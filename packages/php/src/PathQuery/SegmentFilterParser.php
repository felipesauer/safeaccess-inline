<?php

declare(strict_types=1);

namespace SafeAccess\Inline\PathQuery;

use SafeAccess\Inline\Contracts\FilterEvaluatorInterface;
use SafeAccess\Inline\Contracts\SecurityGuardInterface;
use SafeAccess\Inline\Exceptions\InvalidFormatException;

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
final class SegmentFilterParser implements FilterEvaluatorInterface
{
    /**
     * Create a filter parser with security guard for field validation.
     *
     * @param SecurityGuardInterface $guard Key validator for field access.
     */
    public function __construct(
        private readonly SecurityGuardInterface $guard
    ) {
    }

    /**
     * Parse a filter expression into structured terms and logical operators.
     *
     * `&&` binds tighter than `||`, parentheses group terms, and a leading `!`
     * negates a condition or a group.
     *
     * @param string $expression Raw filter string (e.g. "age>18 && active==true").
     *
     * @return array{conditions: list<array<string, mixed>>, logicals: list<string>} Parsed structure.
     *
     * @throws \SafeAccess\Inline\Exceptions\InvalidFormatException When the expression syntax is invalid.
     */
    public function parse(string $expression): array
    {
        $parts = $this->splitLogical($expression);
        $conditions = array_map(fn (string $token): array => $this->parseTerm(trim($token)), $parts['tokens']);

        return ['conditions' => $conditions, 'logicals' => $parts['operators']];
    }

    /**
     * Evaluate a parsed filter expression against a data item.
     *
     * Every term is evaluated, then `&&` chains are combined before `||`.
     *
     * @param array<string, mixed>                                                   $item Data item to test.
     * @param array{conditions: list<array<string, mixed>>, logicals: list<string>}   $expr Parsed expression.
     *
     * @return bool True if the item satisfies the expression.
     */
    public function evaluate(array $item, array $expr): bool
    {
        if (count($expr['conditions']) === 0) {
            return false;
        }

        $results = array_map(fn (array $term): bool => $this->evaluateTerm($item, $term), $expr['conditions']);
        $anyChain = false;
        $chain = $results[0];

        foreach ($expr['logicals'] as $i => $logical) {
            if ($logical === '&&') {
                $chain = $chain && $results[$i + 1];
            } else {
                $anyChain = $anyChain || $chain;
                $chain = $results[$i + 1];
            }
        }

        return $anyChain || $chain;
    }

    /**
     * Evaluate one term, applying its negation.
     *
     * @param array<string, mixed> $item Data item.
     * @param array<string, mixed> $term Condition or group.
     *
     * @return bool Result of the term.
     */
    private function evaluateTerm(array $item, array $term): bool
    {
        if (isset($term['group'])) {
            /** @var array{conditions: list<array<string, mixed>>, logicals: list<string>} $group */
            $group = $term['group'];
            $result = $this->evaluate($item, $group);
        } else {
            /** @var array{field: string, operator: string, value: mixed, func?: string, funcArgs?: list<string>} $term */
            $result = $this->evaluateCondition($item, $term);
        }

        return ($term['negated'] ?? false) === true ? !$result : $result;
    }

    /**
     * Split expression by top-level logical operators (&& and ||).
     *
     * Operators inside quotes or parentheses are not split points.
     *
     * @param string $expression Raw expression string.
     *
     * @return array{tokens: list<string>, operators: list<string>} Tokens and their joining operators.
     *
     * @throws \SafeAccess\Inline\Exceptions\InvalidFormatException When quotes or parentheses are unbalanced.
     */
    private function splitLogical(string $expression): array
    {
        $tokens = [];
        $operators = [];
        $current = '';
        $depth = 0;
        $stringChar = '';
        $len = strlen($expression);

        for ($i = 0; $i < $len; $i++) {
            $ch = $expression[$i];

            if ($stringChar !== '') {
                $current .= $ch;
                if ($ch === $stringChar) {
                    $stringChar = '';
                }
                continue;
            }

            if ($ch === "'" || $ch === '"') {
                $stringChar = $ch;
            } elseif ($ch === '(') {
                $depth++;
            } elseif ($ch === ')') {
                $depth--;
                if ($depth < 0) {
                    throw new InvalidFormatException("Unbalanced parentheses in filter: \"{$expression}\"");
                }
            } elseif ($depth === 0 && ($ch === '&' || $ch === '|') && ($expression[$i + 1] ?? '') === $ch) {
                $tokens[] = $current;
                $operators[] = $ch . $ch;
                $current = '';
                $i++;
                continue;
            }

            $current .= $ch;
        }

        if ($stringChar !== '') {
            throw new InvalidFormatException("Unterminated string in filter: \"{$expression}\"");
        }

        if ($depth !== 0) {
            throw new InvalidFormatException("Unbalanced parentheses in filter: \"{$expression}\"");
        }

        $tokens[] = $current;
        return ['tokens' => $tokens, 'operators' => $operators];
    }

    /**
     * Parse one term: a negation, a parenthesised group or a condition.
     *
     * A group's inner text is parsed as a full expression, so text after the
     * closing parenthesis leaves the inner text unbalanced and is rejected there.
     *
     * @param string $token Trimmed term text.
     *
     * @return array<string, mixed> Parsed term.
     *
     * @throws \SafeAccess\Inline\Exceptions\InvalidFormatException When the term syntax is invalid.
     */
    private function parseTerm(string $token): array
    {
        if (str_starts_with($token, '!')) {
            $inner = $this->parseTerm(trim(substr($token, 1)));
            $inner['negated'] = ($inner['negated'] ?? false) !== true;

            return $inner;
        }

        if (str_starts_with($token, '(')) {
            return ['group' => $this->parse(substr($token, 1, -1))];
        }

        return $this->parseCondition($token);
    }

    /**
     * Parse a single condition token into a structured array.
     *
     * @param string $token Single condition (e.g. "age>18", "starts_with(@.name, 'J')").
     *
     * @return array{field: string, operator: string, value: mixed, func?: string, funcArgs?: list<string>} Parsed condition.
     *
     * @throws \SafeAccess\Inline\Exceptions\InvalidFormatException When the condition syntax is invalid.
     */
    private function parseCondition(string $token): array
    {
        if (preg_match('/^(\w+)\(([^)]*)\)\s*(>=|<=|!=|==|>|<)\s*(.+)$/', $token, $funcMatch)) {
            $func = $funcMatch[1];
            $argsRaw = $funcMatch[2];
            $operator = $funcMatch[3];
            $rawValue = trim($funcMatch[4]);
            $funcArgs = array_map('trim', explode(',', $argsRaw));

            return [
                'field'    => $funcArgs[0],
                'operator' => $operator,
                'value'    => $this->parseValue($rawValue),
                'func'     => $func,
                'funcArgs' => $funcArgs,
            ];
        }

        if (preg_match('/^(\w+)\(([^)]*)\)$/', $token, $funcBoolMatch)) {
            $func = $funcBoolMatch[1];
            $argsRaw = $funcBoolMatch[2];
            $funcArgs = array_map('trim', explode(',', $argsRaw));

            return [
                'field'    => $funcArgs[0],
                'operator' => '==',
                'value'    => true,
                'func'     => $func,
                'funcArgs' => $funcArgs,
            ];
        }

        $found = $this->findOperator($token);
        if ($found !== null) {
            $field = trim(substr($token, 0, $found['pos']));
            $rawValue = trim(substr($token, $found['pos'] + strlen($found['op'])));

            if ($this->isValidField($field) && $rawValue !== '') {
                return [
                    'field'    => $field,
                    'operator' => $found['op'],
                    'value'    => $this->parseValue($rawValue),
                ];
            }
        }

        throw new InvalidFormatException("Invalid filter condition: \"{$token}\"");
    }

    /**
     * Find the first comparison operator in a condition.
     *
     * A quote before the operator would belong to the field, which
     * {@see isValidField()} rejects, so quotes need no special handling here.
     *
     * @param string $token Condition text.
     *
     * @return array{op: string, pos: int}|null Operator and its position, or null when there is none.
     */
    private function findOperator(string $token): ?array
    {
        if (preg_match('/(>=|<=|!=|==|>|<)/', $token, $match, PREG_OFFSET_CAPTURE) !== 1) {
            return null;
        }

        return ['op' => $match[1][0], 'pos' => $match[1][1]];
    }

    /**
     * Check that the left side of a comparison is a field path or arithmetic.
     *
     * @param string $field Trimmed left side.
     *
     * @return bool True when the field can be resolved.
     */
    private function isValidField(string $field): bool
    {
        return preg_match('/^[^\s\'"()!=<>&|]+$/', $field) === 1 || $this->isArithmetic($field);
    }

    /**
     * Check whether a field is a two-operand arithmetic expression.
     *
     * @param string $field Trimmed left side.
     *
     * @return bool True for expressions such as "@.price * @.qty".
     */
    private function isArithmetic(string $field): bool
    {
        return preg_match('/^[@\w.]+\s*[+\-*\/]\s*[@\w.]+$/', $field) === 1;
    }

    /**
     * Parse a raw value string to its PHP native type.
     *
     * @param string $raw Raw value (e.g. "true", "'hello'", "42").
     *
     * @return bool|null|int|float|string PHP native value.
     */
    private function parseValue(string $raw): mixed
    {
        return match ($raw) {
            'true'  => true,
            'false' => false,
            'null'  => null,
            default => $this->parseValueDefault($raw),
        };
    }

    /**
     * Parse a non-keyword raw value to int, float, or string.
     *
     * @param string $raw Raw value string.
     *
     * @return int|float|string Typed value.
     */
    private function parseValueDefault(string $raw): int|float|string
    {
        if (
            (str_starts_with($raw, "'") && str_ends_with($raw, "'"))
            || (str_starts_with($raw, '"') && str_ends_with($raw, '"'))
        ) {
            return substr($raw, 1, -1);
        }

        return $this->numericLiteral($raw) ?? $raw;
    }

    /**
     * Coerce a raw token to a number using a runtime-agnostic rule.
     *
     * Only plain decimal integers and decimal floats (including scientific
     * notation) are treated as numbers. Hex (`0x`), binary (`0b`), octal
     * (`0o`), and underscore-grouped literals are intentionally left as
     * strings so PHP and JS produce identical results for untrusted input.
     *
     * A value that is mathematically an integer (e.g. `1e3`, `1.5e2`) is
     * returned as an int so it compares equal to integer data under strict
     * equality; only genuinely fractional values (e.g. `2.5`, `1e-3`) stay
     * floats. This keeps PHP (int/float distinct) and JS (single number
     * type) identical under `==`.
     *
     * @param string $raw Raw token.
     *
     * @return int|float|null The number, or null when the token is not numeric.
     */
    private function numericLiteral(string $raw): int|float|null
    {
        // Plain decimal integer (handled first so the float branch below
        // always carries a dot or exponent).
        if (preg_match('/^[+-]?\d+$/', $raw) === 1) {
            return (int) $raw;
        }

        // Decimal float (with a dot, optional exponent) or an integer mantissa
        // with a mandatory exponent (e.g. 1e3). Hex/binary/octal never match.
        if (preg_match('/^[+-]?(?:(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?|\d+[eE][+-]?\d+)$/', $raw) === 1) {
            $float = (float) $raw;

            // Collapse integral values (1e3 → 1000) to int so they match
            // integer data; keep fractional values as float.
            if (is_finite($float) && floor($float) === $float && abs($float) < (float) PHP_INT_MAX) {
                return (int) $float;
            }

            return $float;
        }

        return null;
    }

    /**
     * Evaluate a single parsed condition against a data item.
     *
     * @param array<string, mixed>                                                                          $item      Data item.
     * @param array{field: string, operator: string, value: mixed, func?: string, funcArgs?: list<string>}  $condition Parsed condition.
     *
     * @return bool True if the condition is satisfied.
     */
    private function evaluateCondition(array $item, array $condition): bool
    {
        $fieldValue = match (true) {
            isset($condition['func']) => $this->evaluateFunction($item, $condition['func'], $condition['funcArgs'] ?? []),
            preg_match('/[@\w.]+\s*[+\-*\/]\s*[@\w.]+/', $condition['field']) === 1 => $this->resolveArithmetic($item, $condition['field']),
            default => $this->resolveFilterArg($item, $condition['field']),
        };

        $expected = $condition['value'];

        // Relational operators only compare two numbers. Any other type
        // combination yields false, keeping PHP and JS identical (PHP's
        // native mixed-type comparison and JS coercion diverge otherwise).
        $bothNumbers = (is_int($fieldValue) || is_float($fieldValue))
            && (is_int($expected) || is_float($expected));

        return match ($condition['operator']) {
            '==' => $fieldValue === $expected,
            '!=' => $fieldValue !== $expected,
            '>'  => $bothNumbers && $fieldValue > $expected,
            '<'  => $bothNumbers && $fieldValue < $expected,
            '>=' => $bothNumbers && $fieldValue >= $expected,
            '<=' => $bothNumbers && $fieldValue <= $expected,
            default => false,
        };
    }

    /**
     * Dispatch and evaluate a built-in filter function.
     *
     * @param array<string, mixed> $item     Data item.
     * @param string               $func     Function name.
     * @param list<string>         $funcArgs Function arguments.
     *
     * @return mixed Function result.
     *
     * @throws \SafeAccess\Inline\Exceptions\InvalidFormatException When the function name is unknown.
     */
    private function evaluateFunction(array $item, string $func, array $funcArgs): mixed
    {
        return match ($func) {
            'starts_with' => $this->evalStartsWith($item, $funcArgs),
            'contains'    => $this->evalContains($item, $funcArgs),
            'values'      => $this->evalValues($item, $funcArgs),
            default       => throw new InvalidFormatException("Unknown filter function: \"{$func}\""),
        };
    }

    /**
     * Evaluate the starts_with() filter function.
     *
     * @param array<string, mixed> $item     Data item.
     * @param list<string>         $funcArgs [field, prefix].
     *
     * @return bool True if the field value starts with the prefix.
     */
    private function evalStartsWith(array $item, array $funcArgs): bool
    {
        $val = $this->resolveFilterArg($item, $funcArgs[0] ?? '@');
        if (!is_string($val)) {
            return false;
        }

        $prefix = (string) $this->parseValue(trim($funcArgs[1] ?? ''));

        return str_starts_with($val, $prefix);
    }

    /**
     * Evaluate the contains() filter function.
     *
     * @param array<string, mixed> $item     Data item.
     * @param list<string>         $funcArgs [field, needle].
     *
     * @return bool True if the field value contains the needle.
     */
    private function evalContains(array $item, array $funcArgs): bool
    {
        $val = $this->resolveFilterArg($item, $funcArgs[0] ?? '@');
        $needle = (string) $this->parseValue(trim($funcArgs[1] ?? ''));

        if (is_string($val)) {
            return str_contains($val, $needle);
        }

        if (is_array($val)) {
            return in_array($needle, $val, true);
        }

        return false;
    }

    /**
     * Evaluate the values() filter function (returns count).
     *
     * @param array<string, mixed> $item     Data item.
     * @param list<string>         $funcArgs [field].
     *
     * @return int Number of elements in the field array, or 0.
     */
    private function evalValues(array $item, array $funcArgs): int
    {
        $val = $this->resolveFilterArg($item, $funcArgs[0] ?? '@');
        if (is_array($val)) {
            return count($val);
        }

        return 0;
    }

    /**
     * Resolve an arithmetic expression from a filter predicate.
     *
     * @param array<string, mixed> $item Data item for field resolution.
     * @param string               $expr Arithmetic expression (e.g. "@.price * @.qty").
     *
     * @return float|int|null Computed result, or null on failure.
     */
    private function resolveArithmetic(array $item, string $expr): float|int|null
    {
        if (preg_match('/^([@\w.]+)\s*([+\-*\/])\s*([@\w.]+|\d+(?:\.\d+)?)$/', $expr, $m) !== 1) {
            return null;
        }

        $toNumber = function (string $token) use ($item): float|int|null {
            if (!str_starts_with($token, '@')) {
                $literal = $this->numericLiteral($token);
                if ($literal !== null) {
                    return $literal;
                }
            }

            $val = $this->resolveFilterArg($item, $token);

            if (is_int($val) || is_float($val)) {
                return $val;
            }

            if (is_string($val)) {
                return $this->numericLiteral($val);
            }

            return null;
        };

        $left  = $toNumber($m[1]);
        $right = $toNumber($m[3]);

        if ($left === null || $right === null) {
            return null;
        }

        return match ($m[2]) {
            '+'     => $left + $right,
            '-'     => $left - $right,
            '*'     => $left * $right,
            default => $right != 0 ? $left / $right : null,
        };
    }

    /**
     * Resolve a filter argument to its value from the data item.
     *
     * @param array<string, mixed> $item Data item.
     * @param string               $arg  Argument ("@", "@.field", or "field").
     *
     * @return mixed Resolved value.
     */
    private function resolveFilterArg(array $item, string $arg): mixed
    {
        if ($arg === '' || $arg === '@') {
            return $item;
        }

        if (str_starts_with($arg, '@.')) {
            return $this->resolveField($item, substr($arg, 2));
        }

        return $this->resolveField($item, $arg);
    }

    /**
     * Resolve a dot-separated field path from a data item.
     *
     * @param array<string, mixed> $item  Data item.
     * @param string               $field Dot-separated field path.
     *
     * @return mixed Resolved value, or null if not found.
     *
     * @throws \SafeAccess\Inline\Exceptions\SecurityException When a field key is forbidden.
     */
    private function resolveField(array $item, string $field): mixed
    {
        if (str_contains($field, '.')) {
            $current = $item;
            foreach (explode('.', $field) as $key) {
                $this->guard->assertSafeKey($key);

                if (is_array($current) && array_key_exists($key, $current)) {
                    $current = $current[$key];
                } else {
                    return null;
                }
            }

            return $current;
        }

        $this->guard->assertSafeKey($field);

        return $item[$field] ?? null;
    }
}
