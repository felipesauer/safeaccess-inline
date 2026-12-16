import { describe, expect, it } from 'vitest';
import { SegmentFilterParser } from '../../src/path-query/segment-filter-parser.js';
import { SecurityGuard } from '../../src/security/security-guard.js';
import { InvalidFormatException } from '../../src/exceptions/invalid-format-exception.js';
import { Inline } from '../../src/inline.js';

function makeParser(): SegmentFilterParser {
    return new SegmentFilterParser(new SecurityGuard());
}

function matches(expression: string, item: Record<string, unknown>): boolean {
    const parser = makeParser();
    return parser.evaluate(item, parser.parse(expression));
}

describe(`${SegmentFilterParser.name} > precedence`, () => {
    it('gives AND priority when OR comes first', () => {
        // true || (false && false) is true; left to right would give false.
        expect(matches('a==1 || b==1 && c==1', { a: 1, b: 0, c: 0 })).toBe(true);
    });

    it('gives AND priority when AND comes first', () => {
        // (false && true) || true is true.
        expect(matches('a==1 && b==1 || c==1', { a: 0, b: 1, c: 1 })).toBe(true);
        // (true && false) || false is false.
        expect(matches('a==1 && b==1 || c==1', { a: 1, b: 0, c: 0 })).toBe(false);
    });

    it('combines several AND chains joined by OR', () => {
        const expr = 'a==1 && b==1 || c==1 && d==1 || e==1';
        expect(matches(expr, { a: 0, b: 0, c: 1, d: 1, e: 0 })).toBe(true);
        expect(matches(expr, { a: 1, b: 0, c: 1, d: 0, e: 0 })).toBe(false);
        expect(matches(expr, { a: 0, b: 0, c: 0, d: 0, e: 1 })).toBe(true);
    });
});

describe(`${SegmentFilterParser.name} > parentheses`, () => {
    it('groups terms so OR is evaluated first', () => {
        expect(matches('(a==1 || b==1) && c==1', { a: 0, b: 1, c: 0 })).toBe(false);
        expect(matches('(a==1 || b==1) && c==1', { a: 0, b: 1, c: 1 })).toBe(true);
    });

    it('parses a group as a nested expression', () => {
        const expr = makeParser().parse('(a==1 || b==2) && c==3');
        expect(expr.logicals).toEqual(['&&']);
        expect(expr.conditions[0]).toEqual({
            group: {
                conditions: [
                    { field: 'a', operator: '==', value: 1 },
                    { field: 'b', operator: '==', value: 2 },
                ],
                logicals: ['||'],
            },
        });
    });

    it('supports nested groups', () => {
        expect(matches('((a==1 || b==1) && (c==1 || d==1))', { a: 1, d: 1 })).toBe(true);
        expect(matches('((a==1 || b==1) && (c==1 || d==1))', { a: 1 })).toBe(false);
    });

    it('keeps function calls inside a group', () => {
        expect(matches("(starts_with(@.name, 'A') || age>40)", { name: 'Ana', age: 1 })).toBe(true);
    });

    it('ignores parentheses and operators inside quoted strings', () => {
        expect(matches("name == 'a (b) && c || d'", { name: 'a (b) && c || d' })).toBe(true);
    });

    it('rejects an unclosed group', () => {
        expect(() => makeParser().parse('(a==1 || b==1')).toThrow(InvalidFormatException);
    });

    it('rejects a stray closing parenthesis', () => {
        expect(() => makeParser().parse('a==1) || (b==1')).toThrow(InvalidFormatException);
    });

    it('rejects text after a group', () => {
        expect(() => makeParser().parse('(a==1) b')).toThrow(InvalidFormatException);
    });

    it('rejects an empty group', () => {
        expect(() => makeParser().parse('()')).toThrow(InvalidFormatException);
    });
});

describe(`${SegmentFilterParser.name} > negation`, () => {
    it('negates a condition', () => {
        expect(matches('!a==1', { a: 1 })).toBe(false);
        expect(matches('!a==1', { a: 2 })).toBe(true);
    });

    it('marks a negated condition', () => {
        expect(makeParser().parse('!a==1').conditions[0]).toEqual({
            field: 'a',
            operator: '==',
            value: 1,
            negated: true,
        });
    });

    it('negates a group', () => {
        expect(matches('!(a==1 || b==1)', { a: 0, b: 0 })).toBe(true);
        expect(matches('!(a==1 || b==1)', { a: 0, b: 1 })).toBe(false);
    });

    it('negates a function call', () => {
        expect(matches("!starts_with(@.name, 'A')", { name: 'Bob' })).toBe(true);
        expect(matches("!starts_with(@.name, 'A')", { name: 'Ana' })).toBe(false);
    });

    it('cancels a double negation', () => {
        expect(matches('!!a==1', { a: 1 })).toBe(true);
        expect(makeParser().parse('! !a==1').conditions[0]).toEqual({
            field: 'a',
            operator: '==',
            value: 1,
            negated: false,
        });
    });

    it('binds tighter than AND', () => {
        expect(matches('!a==1 && b==1', { a: 0, b: 1 })).toBe(true);
        expect(matches('!a==1 && b==1', { a: 1, b: 1 })).toBe(false);
    });

    it('rejects a bare negation', () => {
        expect(() => makeParser().parse('!')).toThrow(InvalidFormatException);
    });
});

describe(`${SegmentFilterParser.name} > field references`, () => {
    it('resolves @.field in a plain comparison', () => {
        expect(matches('@.age > 15', { age: 20 })).toBe(true);
        expect(matches('@.age > 15', { age: 10 })).toBe(false);
    });

    it('resolves a nested @.field path in a plain comparison', () => {
        expect(matches("@.user.role == 'admin'", { user: { role: 'admin' } })).toBe(true);
    });
});

describe(`${SegmentFilterParser.name} > operators inside values`, () => {
    it('finds the operator outside a quoted value', () => {
        const expr = makeParser().parse("name == 'a>=b'");
        expect(expr.conditions[0]).toEqual({ field: 'name', operator: '==', value: 'a>=b' });
    });

    it('finds each comparison operator', () => {
        const parser = makeParser();
        for (const op of ['>=', '<=', '!=', '==', '>', '<']) {
            expect(parser.parse(`a ${op} 1`).conditions[0]).toEqual({
                field: 'a',
                operator: op,
                value: 1,
            });
        }
    });

    it('skips a double-quoted value when looking for the operator', () => {
        expect(makeParser().parse('name == "a<b"').conditions[0]).toEqual({
            field: 'name',
            operator: '==',
            value: 'a<b',
        });
        expect(() => makeParser().parse('"x>1"')).toThrow(InvalidFormatException);
    });
});

describe(`${SegmentFilterParser.name} > malformed conditions`, () => {
    const invalid = [
        'foo bar > 1',
        '> 1',
        'a >',
        'a',
        '',
        'a==1 &&',
        '|| a==1',
        "'a' == 1",
        'a(b == 1',
        'a == 1 && (b',
        "name == 'open",
        'name == "open',
    ];

    for (const expression of invalid) {
        it(`rejects "${expression}"`, () => {
            expect(() => makeParser().parse(expression)).toThrow(InvalidFormatException);
        });
    }

    it('treats a hyphenated chain with no spaces as unresolved arithmetic', () => {
        expect(matches('a-b-c > 1', { a: 9, b: 1, c: 1 })).toBe(false);
    });

    it('still accepts arithmetic with spaces', () => {
        expect(matches('@.price * @.qty > 10', { price: 5, qty: 3 })).toBe(true);
    });
});

describe(`${Inline.name} > filters through PathQuery`, () => {
    const data = {
        users: [
            { name: 'Ana', age: 30, role: 'admin', active: true },
            { name: 'Bia', age: 17, role: 'user', active: true },
            { name: 'Caio', age: 45, role: 'user', active: false },
        ],
    };

    it('filters with @.field comparisons', () => {
        expect(Inline.fromArray(data).get('users[?@.age > 18].name')).toEqual(['Ana', 'Caio']);
    });

    it('filters with a group and a negation', () => {
        expect(
            Inline.fromArray(data).get("users[?(role=='admin' || age<18) && !active==false].name"),
        ).toEqual(['Ana', 'Bia']);
    });

    it('throws on a malformed filter', () => {
        expect(() => Inline.fromArray(data).get('users[?foo bar > 1]')).toThrow(
            InvalidFormatException,
        );
    });
});

describe(`${SegmentFilterParser.name} > error messages`, () => {
    it('names an unbalanced parenthesis', () => {
        expect(() => makeParser().parse('a==1)')).toThrow(
            'Unbalanced parentheses in filter: "a==1)"',
        );
        expect(() => makeParser().parse('(a==1')).toThrow(
            'Unbalanced parentheses in filter: "(a==1"',
        );
    });

    it('names an unterminated string', () => {
        expect(() => makeParser().parse("a=='x")).toThrow(
            'Unterminated string in filter: "a==\'x"',
        );
    });

    it('names an invalid condition', () => {
        expect(() => makeParser().parse('foo bar > 1')).toThrow(
            'Invalid filter condition: "foo bar > 1"',
        );
    });
});
