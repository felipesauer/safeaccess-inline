import { describe, expect, it } from 'vitest';
import { EnvAccessor } from '../../../src/accessors/formats/env-accessor.js';
import { DotNotationParser } from '../../../src/core/dot-notation-parser.js';
import { SecurityGuard } from '../../../src/security/security-guard.js';
import { SecurityParser } from '../../../src/security/security-parser.js';

function env(raw: string): EnvAccessor {
    return new EnvAccessor(new DotNotationParser(new SecurityGuard(), new SecurityParser())).from(
        raw,
    );
}

describe(`${EnvAccessor.name} values`, () => {
    it('drops a leading export keyword from the key', () => {
        const a = env('export API_URL=https://example.test');
        expect(a.get('API_URL')).toBe('https://example.test');
        expect(a.has('export API_URL')).toBe(false);
    });

    it('drops export followed by several spaces', () => {
        expect(env('export    PORT=8080').get('PORT')).toBe('8080');
    });

    it('keeps a key that only starts with the letters export', () => {
        expect(env('exported=1').get('exported')).toBe('1');
    });

    it('drops an inline comment after an unquoted value', () => {
        expect(env('PORT=8080 # web port').get('PORT')).toBe('8080');
    });

    it('drops an inline comment after several spaces', () => {
        expect(env('PORT=8080   # web port').get('PORT')).toBe('8080');
    });

    it('drops export only at the start of the key', () => {
        expect(env('MY export KEY=1').get('MY export KEY')).toBe('1');
    });

    it('drops an inline comment after a tab', () => {
        expect(env('PORT=8080\t# web port').get('PORT')).toBe('8080');
    });

    it('keeps a hash that starts the value', () => {
        expect(env('COLOR=#fff').get('COLOR')).toBe('#fff');
    });

    it('keeps a hash inside the value', () => {
        expect(env('TAG=a#b').get('TAG')).toBe('a#b');
    });

    it('keeps a hash inside double quotes and drops the comment after them', () => {
        expect(env('MSG="a # b" # note').get('MSG')).toBe('a # b');
    });

    it('keeps a hash inside single quotes and drops the comment after them', () => {
        expect(env("MSG='a # b' # note").get('MSG')).toBe('a # b');
    });

    it('returns an empty string for empty quotes', () => {
        expect(env('EMPTY=""').get('EMPTY')).toBe('');
    });

    it('keeps an unterminated double quote as written', () => {
        expect(env('BROKEN="abc').get('BROKEN')).toBe('"abc');
    });

    it('keeps an unterminated single quote as written', () => {
        expect(env("BROKEN='abc").get('BROKEN')).toBe("'abc");
    });

    it('does not end a double quoted value at a single quote', () => {
        expect(env(`MSG="it's fine"`).get('MSG')).toBe("it's fine");
    });

    it('keeps a value that only ends with a quote', () => {
        expect(env('Q=abc"').get('Q')).toBe('abc"');
    });
});
