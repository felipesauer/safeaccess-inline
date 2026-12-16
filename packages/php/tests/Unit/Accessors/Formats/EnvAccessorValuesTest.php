<?php

declare(strict_types=1);

use SafeAccess\Inline\Accessors\Formats\EnvAccessor;

describe(EnvAccessor::class . ' values', function (): void {
    it('drops a leading export keyword from the key', function (): void {
        $accessor = factory()->env('export API_URL=https://example.test');

        expect($accessor->get('API_URL'))->toBe('https://example.test');
        expect($accessor->has('export API_URL'))->toBeFalse();
    });

    it('drops export followed by several spaces', function (): void {
        expect(factory()->env('export    PORT=8080')->get('PORT'))->toBe('8080');
    });

    it('keeps a key that only starts with the letters export', function (): void {
        expect(factory()->env('exported=1')->get('exported'))->toBe('1');
    });

    it('drops an inline comment after an unquoted value', function (): void {
        expect(factory()->env('PORT=8080 # web port')->get('PORT'))->toBe('8080');
    });

    it('drops an inline comment after several spaces', function (): void {
        expect(factory()->env('PORT=8080   # web port')->get('PORT'))->toBe('8080');
    });

    it('drops export only at the start of the key', function (): void {
        expect(factory()->env('MY export KEY=1')->get('MY export KEY'))->toBe('1');
    });

    it('drops an inline comment after a tab', function (): void {
        expect(factory()->env("PORT=8080\t# web port")->get('PORT'))->toBe('8080');
    });

    it('keeps a hash that starts the value', function (): void {
        expect(factory()->env('COLOR=#fff')->get('COLOR'))->toBe('#fff');
    });

    it('keeps a hash inside the value', function (): void {
        expect(factory()->env('TAG=a#b')->get('TAG'))->toBe('a#b');
    });

    it('keeps a hash inside double quotes and drops the comment after them', function (): void {
        expect(factory()->env('MSG="a # b" # note')->get('MSG'))->toBe('a # b');
    });

    it('keeps a hash inside single quotes and drops the comment after them', function (): void {
        expect(factory()->env("MSG='a # b' # note")->get('MSG'))->toBe('a # b');
    });

    it('returns an empty string for empty quotes', function (): void {
        expect(factory()->env('EMPTY=""')->get('EMPTY'))->toBe('');
    });

    it('keeps an unterminated double quote as written', function (): void {
        expect(factory()->env('BROKEN="abc')->get('BROKEN'))->toBe('"abc');
    });

    it('keeps an unterminated single quote as written', function (): void {
        expect(factory()->env("BROKEN='abc")->get('BROKEN'))->toBe("'abc");
    });

    it('does not end a double quoted value at a single quote', function (): void {
        expect(factory()->env('MSG="it\'s fine"')->get('MSG'))->toBe("it's fine");
    });

    it('keeps a value that only ends with a quote', function (): void {
        expect(factory()->env('Q=abc"')->get('Q'))->toBe('abc"');
    });
});
