import { describe, expect, it } from 'vitest';
import { Inline } from '../../src/inline.js';

describe('toJson', () => {
    it('serializes the data compactly by default', () => {
        expect(Inline.fromArray({ a: 1, b: [true, null], c: { d: 'x' } }).toJson()).toBe(
            '{"a":1,"b":[true,null],"c":{"d":"x"}}',
        );
    });

    it('indents with four spaces when pretty', () => {
        expect(Inline.fromArray({ a: [1] }).toJson(true)).toBe(
            '{\n    "a": [\n        1\n    ]\n}',
        );
    });

    it('writes slashes, non-ASCII characters and line separators as they are', () => {
        expect(Inline.fromArray({ u: 'a/b é  ' }).toJson()).toBe('{"u":"a/b é  "}');
    });

    it('gives {} for empty data', () => {
        expect(Inline.fromArray({}).toJson()).toBe('{}');
    });

    it('reflects changes made with set()', () => {
        expect(Inline.fromJson('{"a":1}').set('b', 2).toJson()).toBe('{"a":1,"b":2}');
    });

    it('turns other formats into JSON', () => {
        expect(Inline.fromYaml('name: Alice\nage: 30').toJson()).toBe('{"name":"Alice","age":30}');
    });
});
