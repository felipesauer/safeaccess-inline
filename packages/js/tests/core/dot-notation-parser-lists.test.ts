import { describe, expect, it } from 'vitest';
import { DotNotationParser } from '../../src/core/dot-notation-parser.js';
import { hasKey, isListIndex } from '../../src/core/has-key.js';
import { Inline } from '../../src/inline.js';

function makeParser(): DotNotationParser {
    return new DotNotationParser();
}

describe('hasKey', () => {
    it('finds an index that exists in a list', () => {
        expect(hasKey([10, 20], '0')).toBe(true);
        expect(hasKey([10, 20], '1')).toBe(true);
    });

    it('does not find an index past the end of a list', () => {
        expect(hasKey([10, 20], '2')).toBe(false);
    });

    it('does not treat list properties as keys', () => {
        expect(hasKey([10, 20], 'length')).toBe(false);
        expect(hasKey([10, 20], 'map')).toBe(false);
    });

    it('does not treat a padded or negative index as a list key', () => {
        expect(hasKey([10, 20], '01')).toBe(false);
        expect(hasKey([10, 20], '-1')).toBe(false);
    });

    it('finds own keys on an object and ignores inherited ones', () => {
        expect(hasKey({ a: 1 }, 'a')).toBe(true);
        expect(hasKey({ a: 1 }, 'toString')).toBe(false);
    });
});

describe('isListIndex', () => {
    it('accepts canonical non-negative integers', () => {
        expect(isListIndex('0')).toBe(true);
        expect(isListIndex('7')).toBe(true);
        expect(isListIndex('120')).toBe(true);
    });

    it('rejects anything that is not a canonical index', () => {
        expect(isListIndex('')).toBe(false);
        expect(isListIndex('01')).toBe(false);
        expect(isListIndex('-1')).toBe(false);
        expect(isListIndex('1.5')).toBe(false);
        expect(isListIndex('a1')).toBe(false);
        expect(isListIndex('1a')).toBe(false);
    });
});

describe(`${DotNotationParser.name} > reading lists`, () => {
    it('does not expose list properties as values', () => {
        const parser = makeParser();
        expect(parser.get({ a: [1, 2] }, 'a.length')).toBeNull();
        expect(parser.has({ a: [1, 2] }, 'a.length')).toBe(false);
    });

    it('reads an existing index', () => {
        expect(makeParser().get({ a: [1, 2] }, 'a.1')).toBe(2);
    });
});

describe(`${DotNotationParser.name} > set on lists`, () => {
    it('replaces an existing index and keeps the list', () => {
        const result = makeParser().set({ l: [1, 2, 3] }, 'l.1', 9);
        expect(result).toEqual({ l: [1, 9, 3] });
        expect(Array.isArray(result['l'])).toBe(true);
    });

    it('appends at the next index and keeps the list', () => {
        const result = makeParser().set({ l: [1, 2] }, 'l.2', 3);
        expect(result).toEqual({ l: [1, 2, 3] });
        expect(Array.isArray(result['l'])).toBe(true);
    });

    it('turns the list into a keyed object when the index leaves a gap', () => {
        const result = makeParser().set({ l: [1, 2] }, 'l.5', 3);
        expect(result).toEqual({ l: { '0': 1, '1': 2, '5': 3 } });
        expect(Array.isArray(result['l'])).toBe(false);
    });

    it('turns the list into a keyed object when a named key is set', () => {
        const result = makeParser().set({ l: [1, 2] }, 'l.x', 3);
        expect(result).toEqual({ l: { '0': 1, '1': 2, x: 3 } });
    });

    it('sets a field inside a list item and keeps both levels', () => {
        const result = makeParser().set({ l: [{ a: 1 }, { a: 2 }] }, 'l.0.a', 9);
        expect(result).toEqual({ l: [{ a: 9 }, { a: 2 }] });
        expect(Array.isArray(result['l'])).toBe(true);
    });

    it('creates a list for a missing intermediate followed by index 0', () => {
        const result = makeParser().set({}, 'tags.0', 'x');
        expect(result).toEqual({ tags: ['x'] });
        expect(Array.isArray(result['tags'])).toBe(true);
    });

    it('creates an object for a missing intermediate followed by a name', () => {
        expect(makeParser().set({}, 'user.name', 'Ana')).toEqual({ user: { name: 'Ana' } });
    });

    it('replaces a null intermediate', () => {
        expect(makeParser().set({ a: null }, 'a.b', 1)).toEqual({ a: { b: 1 } });
        expect(makeParser().set({ a: null }, 'a.b.c', 1)).toEqual({ a: { b: { c: 1 } } });
    });

    it('replaces a scalar intermediate', () => {
        expect(makeParser().set({ a: 1 }, 'a.0', 'x')).toEqual({ a: ['x'] });
    });

    it('keeps a root list a list', () => {
        const root = [1, 2] as unknown as Record<string, unknown>;
        const result = makeParser().set(root, '1', 9);
        expect(result).toEqual([1, 9]);
        expect(Array.isArray(result)).toBe(true);
    });

    it('does not change the input', () => {
        const input = { l: [1, 2] };
        makeParser().set(input, 'l.0', 9);
        expect(input).toEqual({ l: [1, 2] });
    });

    it('accepts numeric segments in setAt', () => {
        const result = makeParser().setAt({ arr: [1, 2] }, ['arr', 0], 9);
        expect(result).toEqual({ arr: [9, 2] });
    });
});

describe(`${DotNotationParser.name} > remove on lists`, () => {
    it('keeps a list when the last index is removed', () => {
        const result = makeParser().remove({ l: [1, 2, 3] }, 'l.2');
        expect(result).toEqual({ l: [1, 2] });
        expect(Array.isArray(result['l'])).toBe(true);
    });

    it('turns the list into a keyed object when an inner index is removed', () => {
        const result = makeParser().remove({ l: [1, 2, 3] }, 'l.0');
        expect(result).toEqual({ l: { '1': 2, '2': 3 } });
    });

    it('removes a field inside a list item and keeps the list', () => {
        const result = makeParser().remove({ l: [{ a: 1, b: 2 }] }, 'l.0.a');
        expect(result).toEqual({ l: [{ b: 2 }] });
        expect(Array.isArray(result['l'])).toBe(true);
    });

    it('leaves the data alone when the index does not exist', () => {
        const input = { l: [1, 2] };
        expect(makeParser().remove(input, 'l.5')).toEqual({ l: [1, 2] });
        expect(makeParser().remove(input, 'l.length')).toEqual({ l: [1, 2] });
    });

    it('leaves the data alone when an intermediate is a scalar', () => {
        const input = { a: 1 };
        expect(makeParser().remove(input, 'a.b')).toBe(input);
    });

    it('accepts numeric segments in removeAt', () => {
        expect(makeParser().removeAt({ arr: [1, 2] }, ['arr', 1])).toEqual({ arr: [1] });
    });
});

describe(`${DotNotationParser.name} > merge on lists`, () => {
    it('merges into a list item and keeps the list', () => {
        const result = makeParser().merge({ l: [{ a: 1 }, { a: 2 }] }, 'l.0', { b: 2 });
        expect(result).toEqual({ l: [{ a: 1, b: 2 }, { a: 2 }] });
        expect(Array.isArray(result['l'])).toBe(true);
    });
});

describe(`${Inline.name} > list writes through accessors`, () => {
    it('keeps a JSON list a list after set and remove', () => {
        const accessor = Inline.fromJson('{"items":[{"id":1},{"id":2}]}');
        const updated = accessor.set('items.1.id', 3).remove('items.0.id');
        expect(updated.all()).toEqual({ items: [{}, { id: 3 }] });
        expect(Array.isArray(updated.get('items'))).toBe(true);
    });
});

describe(`${DotNotationParser.name} > merge into a list`, () => {
    it('replaces items by index and keeps the list', () => {
        const result = makeParser().merge({ tags: ['a', 'b', 'c'] }, 'tags', ['m']);
        expect(result).toEqual({ tags: ['m', 'b', 'c'] });
        expect(Array.isArray(result['tags'])).toBe(true);
    });

    it('appends at the next index and keeps the list', () => {
        const result = makeParser().merge({ tags: ['a', 'b'] }, 'tags', { '2': 'c' });
        expect(result['tags']).toEqual(['a', 'b', 'c']);
    });

    it('turns the list into an object when a key skips ahead', () => {
        const result = makeParser().merge({ tags: ['a'] }, 'tags', { '3': 'd' });
        expect(result['tags']).toEqual({ '0': 'a', '3': 'd' });
        expect(Array.isArray(result['tags'])).toBe(false);
    });

    it('turns the list into an object for a named key and keeps merging', () => {
        const result = makeParser().merge({ tags: ['a'] }, 'tags', { x: 1, y: 2 });
        expect(result['tags']).toEqual({ '0': 'a', x: 1, y: 2 });
    });

    it('deep-merges an object item of a list', () => {
        const result = makeParser().merge({ l: [{ a: 1 }] }, 'l', { '0': { b: 2 } });
        expect(result).toEqual({ l: [{ a: 1, b: 2 }] });
        expect(Array.isArray(result['l'])).toBe(true);
    });

    it('does not read list properties as items', () => {
        const result = makeParser().merge({ l: ['a'] }, 'l', { length: { x: 1 } });
        expect(result['l']).toEqual({ '0': 'a', length: { x: 1 } });
    });

    it('leaves the original list untouched', () => {
        const data = { tags: ['a', 'b'] };
        makeParser().merge(data, 'tags', ['z']);
        expect(data.tags).toEqual(['a', 'b']);
    });
});
