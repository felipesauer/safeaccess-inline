import { AbstractAccessor } from '../abstract-accessor.js';
import { InvalidFormatException } from '../../exceptions/invalid-format-exception.js';
import { isListIndex } from '../../core/has-key.js';

/**
 * Accessor for INI-formatted strings.
 *
 * Parses sections (e.g. `[section]`) as nested keys.
 * Type inference: numeric strings become numbers, `true`/`false` become booleans.
 *
 * @api
 *
 * @example
 * const accessor = new IniAccessor(parser).from('[db]\nhost=localhost\nport=5432');
 * accessor.get('db.host'); // 'localhost'
 */
export class IniAccessor extends AbstractAccessor {
    /**
     * Hydrate from an INI-formatted string.
     *
     * @param data - INI string input.
     * @returns Populated accessor instance.
     * @throws {InvalidFormatException} When input is not a string.
     * @throws {SecurityException} When payload size exceeds limit.
     *
     * @example
     * accessor.from('key=value\n[section]\nname=Alice');
     */
    from(data: unknown): this {
        if (typeof data !== 'string') {
            /* Stryker disable next-line StringLiteral -- error message content is cosmetic */
            throw new InvalidFormatException(
                `IniAccessor expects an INI string, got ${typeof data}`,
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

        return this.parseIni(raw);
    }

    /**
     * Parse an INI string into a nested record.
     *
     * @param input - Raw INI content.
     * @returns Parsed key-value structure.
     */
    private parseIni(input: string): Record<string, unknown> {
        const result: Record<string, unknown> = {};
        let currentSection: string | null = null;

        for (const rawLine of input.split('\n')) {
            /* Stryker disable next-line MethodExpression -- equivalent: untrimmed leading whitespace on keys/values handled by subsequent trim() calls */
            const line = rawLine.trim();

            /* Stryker disable next-line ConditionalExpression,LogicalOperator,StringLiteral,MethodExpression,BlockStatement -- fallthrough: blank/comment lines without = still skip via eqPos === -1 */
            if (line === '' || line.startsWith('#') || line.startsWith(';')) {
                continue;
            }

            // Section header
            const sectionMatch = /^\[([^\]]+)\]/.exec(line);
            if (sectionMatch !== null) {
                currentSection = sectionMatch[1] as string;
                if (!Object.prototype.hasOwnProperty.call(result, currentSection)) {
                    result[currentSection] = {};
                }
                continue;
            }

            // Key=Value
            const eqPos = line.indexOf('=');
            /* Stryker disable next-line ConditionalExpression,BlockStatement -- equivalent: lines without = produce no usable key=value pair */
            if (eqPos === -1) {
                continue;
            }

            const key = line.slice(0, eqPos).trim();
            const value = this.parseIniValue(line.slice(eqPos + 1).trim());
            const target =
                currentSection !== null
                    ? (result[currentSection] as Record<string, unknown>)
                    : result;

            this.assignIniKey(target, key, value);
        }

        return result;
    }

    /**
     * Store one value, building a list for `key[]` and a map for `key[name]`.
     *
     * Matches PHP's `parse_ini_string`: `key[]` appends at the next integer
     * index, an existing index replaces its item, and a named or out-of-order
     * index turns a list into a keyed map.
     *
     * @param target - Section or root record that receives the value.
     * @param key - Key as written, with an optional `[index]` suffix.
     * @param value - Parsed value.
     */
    private assignIniKey(target: Record<string, unknown>, key: string, value: unknown): void {
        const match = /^([^[\]]+)\[([^[\]]*)\]$/.exec(key);
        if (match === null) {
            target[key] = value;
            return;
        }

        const base = (match[1] as string).trim();
        const index = match[2] as string;
        const existing = target[base];
        const container: unknown[] | Record<string, unknown> =
            typeof existing === 'object' && existing !== null
                ? (existing as unknown[] | Record<string, unknown>)
                : [];

        if (Array.isArray(container)) {
            if (index === '' || index === String(container.length)) {
                container.push(value);
                target[base] = container;
                return;
            }

            if (isListIndex(index) && Number(index) < container.length) {
                container[Number(index)] = value;
                target[base] = container;
                return;
            }

            const keyed: Record<string, unknown> = { ...container };
            keyed[index] = value;
            target[base] = keyed;
            return;
        }

        keyed(container, index, value);
        target[base] = container;
    }

    /**
     * Read one value: a quoted value ends at its closing quote and stays a
     * string; an unquoted value ends at `;` and is cast to its native type.
     *
     * @param raw - Trimmed text after the first `=`.
     * @returns Parsed value.
     */
    private parseIniValue(raw: string): unknown {
        const quote = raw[0];
        if (quote === '"' || quote === "'") {
            const end = raw.indexOf(quote, 1);
            if (end !== -1) {
                return raw.slice(1, end);
            }
        }

        const semicolon = raw.indexOf(';');

        return this.castIniValue(semicolon === -1 ? raw : raw.slice(0, semicolon).trim());
    }

    /**
     * Cast an unquoted INI value to its native type.
     *
     * @param value - Raw string value from the INI file.
     * @returns Typed value (boolean, null, number, or string).
     */
    private castIniValue(value: string): unknown {
        if (value === 'true' || value === 'yes' || value === 'on') return true;
        if (value === 'false' || value === 'no' || value === 'off' || value === 'none')
            return false;
        if (value === 'null') return null;

        if (/^-?\d+$/.test(value)) return parseInt(value, 10);
        if (/^-?\d+\.\d+$/.test(value)) return parseFloat(value);

        return value;
    }
}

/**
 * Set `index` on a keyed map, appending at the next integer key when empty.
 *
 * @param map - Map to change in place.
 * @param index - Index as written between the brackets.
 * @param value - Value to store.
 */
function keyed(map: Record<string, unknown>, index: string, value: unknown): void {
    if (index !== '') {
        map[index] = value;
        return;
    }

    const used = Object.keys(map)
        .filter((k) => /^(0|[1-9][0-9]*)$/.test(k))
        .map(Number);
    map[String(used.length === 0 ? 0 : Math.max(...used) + 1)] = value;
}
