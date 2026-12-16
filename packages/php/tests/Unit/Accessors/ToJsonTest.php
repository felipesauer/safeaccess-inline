<?php

declare(strict_types=1);

use SafeAccess\Inline\Inline;

describe('toJson', function (): void {
    it('serializes the data compactly by default', function (): void {
        expect(Inline::fromArray(['a' => 1, 'b' => [true, null], 'c' => ['d' => 'x']])->toJson())
            ->toBe('{"a":1,"b":[true,null],"c":{"d":"x"}}');
    });

    it('indents with four spaces when pretty', function (): void {
        expect(Inline::fromArray(['a' => [1]])->toJson(true))
            ->toBe("{\n    \"a\": [\n        1\n    ]\n}");
    });

    it('writes slashes, non-ASCII characters and line separators as they are', function (): void {
        expect(Inline::fromArray(['u' => "a/b é \u{2028}"])->toJson())
            ->toBe("{\"u\":\"a/b é \u{2028}\"}");
    });

    it('gives {} for empty data', function (): void {
        expect(Inline::fromArray([])->toJson())->toBe('{}');
    });

    it('reflects changes made with set()', function (): void {
        expect(Inline::fromJson('{"a":1}')->set('b', 2)->toJson())->toBe('{"a":1,"b":2}');
    });

    it('turns other formats into JSON', function (): void {
        expect(Inline::fromYaml("name: Alice\nage: 30")->toJson())
            ->toBe('{"name":"Alice","age":30}');
    });

    it('throws JsonException for invalid UTF-8', function (): void {
        expect(fn () => Inline::fromArray(['bad' => "\xB1\x31"])->toJson())
            ->toThrow(JsonException::class);
    });
});
