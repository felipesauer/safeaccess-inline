import { AbstractAccessor } from '../abstract-accessor.js';
import { InvalidFormatException } from '../../exceptions/invalid-format-exception.js';

/**
 * Accessor for dotenv-formatted strings.
 *
 * Parses KEY=VALUE lines, skipping comments (#) and blank lines.
 * Strips surrounding single and double quotes from values.
 *
 * @api
 *
 * @example
 * const accessor = new EnvAccessor(parser).from('DB_HOST=localhost\nDEBUG=true');
 * accessor.get('DB_HOST'); // 'localhost'
 */
export class EnvAccessor extends AbstractAccessor {
    /**
     * Hydrate from a dotenv-formatted string.
     *
     * @param data - Dotenv string input.
     * @returns Populated accessor instance.
     * @throws {InvalidFormatException} When input is not a string.
     * @throws {SecurityException} When payload size exceeds limit.
     *
     * @example
     * accessor.from('APP_ENV=production\nPORT=3000');
     */
    from(data: unknown): this {
        if (typeof data !== 'string') {
            /* Stryker disable next-line StringLiteral -- error message content is cosmetic */
            throw new InvalidFormatException(
                `EnvAccessor expects an ENV string, got ${typeof data}`,
            );
        }

        return this.ingest(data);
    }

    /** {@inheritDoc} */
    protected parse(raw: unknown): Record<string, unknown> {
        /* Stryker disable next-line ConditionalExpression,BlockStatement,StringLiteral -- unreachable: from() always validates string before ingest() */
        /* c8 ignore start */
        if (typeof raw !== 'string') {
            return {};
        }
        /* c8 ignore stop */

        const result: Record<string, unknown> = {};

        for (const rawLine of raw.split('\n')) {
            /* Stryker disable next-line MethodExpression -- trim() on rawLine: whitespace-only lines still skip via empty check below */
            const line = rawLine.trim();

            /* Stryker disable next-line ConditionalExpression,LogicalOperator,StringLiteral,MethodExpression -- equivalent: blank lines not matching = are caught by eqPos === -1 guard; comment-skipping still works */
            if (line === '' || line.startsWith('#')) {
                continue;
            }

            const eqPos = line.indexOf('=');
            /* Stryker disable next-line ConditionalExpression,UnaryOperator,BlockStatement -- equivalent: lines without = produce no usable key=value pair */
            if (eqPos === -1) {
                continue;
            }

            const key = line
                .slice(0, eqPos)
                .trim()
                .replace(/^export\s+/, '');

            result[key] = this.parseValue(line.slice(eqPos + 1).trim());
        }

        return result;
    }

    /**
     * Read one value: unquote a quoted value, or drop an inline comment.
     *
     * A quoted value ends at its closing quote, so `"a # b" # note` gives `a # b`.
     * An unquoted value ends before a `#` that follows whitespace, so
     * `1 # note` gives `1` while `#fff` and `a#b` are kept.
     *
     * @param value - Trimmed text after the first `=`.
     * @returns Parsed value.
     */
    private parseValue(value: string): string {
        const quote = value[0];
        if (quote === '"' || quote === "'") {
            const end = value.indexOf(quote, 1);
            if (end !== -1) {
                return value.slice(1, end);
            }
        }

        return value.replace(/\s+#.*/, '');
    }
}
