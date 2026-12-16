<?php

declare(strict_types=1);

use SafeAccess\Inline\Exceptions\InvalidFormatException;
use SafeAccess\Inline\Inline;
use SafeAccess\Inline\PathQuery\SegmentFilterParser;
use SafeAccess\Inline\Security\SecurityGuard;

/**
 * @param array<string, mixed> $item
 */
function filterMatches(string $expression, array $item): bool
{
    $parser = new SegmentFilterParser(new SecurityGuard());

    return $parser->evaluate($item, $parser->parse($expression));
}

describe(SegmentFilterParser::class . ' > precedence', function (): void {
    it('gives AND priority when OR comes first', function (): void {
        // true || (false && false) is true; left to right would give false.
        expect(filterMatches('a==1 || b==1 && c==1', ['a' => 1, 'b' => 0, 'c' => 0]))->toBeTrue();
    });

    it('gives AND priority when AND comes first', function (): void {
        expect(filterMatches('a==1 && b==1 || c==1', ['a' => 0, 'b' => 1, 'c' => 1]))->toBeTrue();
        expect(filterMatches('a==1 && b==1 || c==1', ['a' => 1, 'b' => 0, 'c' => 0]))->toBeFalse();
    });

    it('combines several AND chains joined by OR', function (): void {
        $expr = 'a==1 && b==1 || c==1 && d==1 || e==1';
        expect(filterMatches($expr, ['a' => 0, 'b' => 0, 'c' => 1, 'd' => 1, 'e' => 0]))->toBeTrue();
        expect(filterMatches($expr, ['a' => 1, 'b' => 0, 'c' => 1, 'd' => 0, 'e' => 0]))->toBeFalse();
        expect(filterMatches($expr, ['a' => 0, 'b' => 0, 'c' => 0, 'd' => 0, 'e' => 1]))->toBeTrue();
    });
});

describe(SegmentFilterParser::class . ' > parentheses', function (): void {
    it('groups terms so OR is evaluated first', function (): void {
        expect(filterMatches('(a==1 || b==1) && c==1', ['a' => 0, 'b' => 1, 'c' => 0]))->toBeFalse();
        expect(filterMatches('(a==1 || b==1) && c==1', ['a' => 0, 'b' => 1, 'c' => 1]))->toBeTrue();
    });

    it('parses a group as a nested expression', function (): void {
        $expr = (new SegmentFilterParser(new SecurityGuard()))->parse('(a==1 || b==2) && c==3');
        expect($expr['logicals'])->toBe(['&&']);
        expect($expr['conditions'][0])->toBe([
            'group' => [
                'conditions' => [
                    ['field' => 'a', 'operator' => '==', 'value' => 1],
                    ['field' => 'b', 'operator' => '==', 'value' => 2],
                ],
                'logicals' => ['||'],
            ],
        ]);
    });

    it('supports nested groups', function (): void {
        expect(filterMatches('((a==1 || b==1) && (c==1 || d==1))', ['a' => 1, 'd' => 1]))->toBeTrue();
        expect(filterMatches('((a==1 || b==1) && (c==1 || d==1))', ['a' => 1]))->toBeFalse();
    });

    it('keeps function calls inside a group', function (): void {
        expect(filterMatches("(starts_with(@.name, 'A') || age>40)", ['name' => 'Ana', 'age' => 1]))->toBeTrue();
    });

    it('ignores parentheses and operators inside quoted strings', function (): void {
        expect(filterMatches("name == 'a (b) && c || d'", ['name' => 'a (b) && c || d']))->toBeTrue();
    });

    it('rejects an unclosed group', function (): void {
        expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse('(a==1 || b==1'))
            ->toThrow(InvalidFormatException::class);
    });

    it('rejects a stray closing parenthesis', function (): void {
        expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse('a==1) || (b==1'))
            ->toThrow(InvalidFormatException::class);
    });

    it('rejects text after a group', function (): void {
        expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse('(a==1) b'))
            ->toThrow(InvalidFormatException::class);
    });

    it('rejects an empty group', function (): void {
        expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse('()'))
            ->toThrow(InvalidFormatException::class);
    });
});

describe(SegmentFilterParser::class . ' > negation', function (): void {
    it('negates a condition', function (): void {
        expect(filterMatches('!a==1', ['a' => 1]))->toBeFalse();
        expect(filterMatches('!a==1', ['a' => 2]))->toBeTrue();
    });

    it('marks a negated condition', function (): void {
        expect((new SegmentFilterParser(new SecurityGuard()))->parse('!a==1')['conditions'][0])->toBe([
            'field'    => 'a',
            'operator' => '==',
            'value'    => 1,
            'negated'  => true,
        ]);
    });

    it('negates a group', function (): void {
        expect(filterMatches('!(a==1 || b==1)', ['a' => 0, 'b' => 0]))->toBeTrue();
        expect(filterMatches('!(a==1 || b==1)', ['a' => 0, 'b' => 1]))->toBeFalse();
    });

    it('negates a function call', function (): void {
        expect(filterMatches("!starts_with(@.name, 'A')", ['name' => 'Bob']))->toBeTrue();
        expect(filterMatches("!starts_with(@.name, 'A')", ['name' => 'Ana']))->toBeFalse();
    });

    it('cancels a double negation', function (): void {
        expect(filterMatches('!!a==1', ['a' => 1]))->toBeTrue();
        expect((new SegmentFilterParser(new SecurityGuard()))->parse('! !a==1')['conditions'][0])->toBe([
            'field'    => 'a',
            'operator' => '==',
            'value'    => 1,
            'negated'  => false,
        ]);
    });

    it('binds tighter than AND', function (): void {
        expect(filterMatches('!a==1 && b==1', ['a' => 0, 'b' => 1]))->toBeTrue();
        expect(filterMatches('!a==1 && b==1', ['a' => 1, 'b' => 1]))->toBeFalse();
    });

    it('rejects a bare negation', function (): void {
        expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse('!'))
            ->toThrow(InvalidFormatException::class);
    });
});

describe(SegmentFilterParser::class . ' > field references', function (): void {
    it('resolves @.field in a plain comparison', function (): void {
        expect(filterMatches('@.age > 15', ['age' => 20]))->toBeTrue();
        expect(filterMatches('@.age > 15', ['age' => 10]))->toBeFalse();
    });

    it('resolves a nested @.field path in a plain comparison', function (): void {
        expect(filterMatches("@.user.role == 'admin'", ['user' => ['role' => 'admin']]))->toBeTrue();
    });

});

describe(SegmentFilterParser::class . ' > operators inside values', function (): void {
    it('finds the operator outside a quoted value', function (): void {
        expect((new SegmentFilterParser(new SecurityGuard()))->parse("name == 'a>=b'")['conditions'][0])
            ->toBe(['field' => 'name', 'operator' => '==', 'value' => 'a>=b']);
    });

    it('finds each comparison operator', function (): void {
        $parser = new SegmentFilterParser(new SecurityGuard());
        foreach (['>=', '<=', '!=', '==', '>', '<'] as $op) {
            expect($parser->parse("a {$op} 1")['conditions'][0])
                ->toBe(['field' => 'a', 'operator' => $op, 'value' => 1]);
        }
    });

    it('skips a double-quoted value when looking for the operator', function (): void {
        expect((new SegmentFilterParser(new SecurityGuard()))->parse('name == "a<b"')['conditions'][0])
            ->toBe(['field' => 'name', 'operator' => '==', 'value' => 'a<b']);
        expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse('"x>1"'))
            ->toThrow(InvalidFormatException::class);
    });
});

describe(SegmentFilterParser::class . ' > malformed conditions', function (): void {
    it('rejects malformed expressions', function (): void {
        $invalid = [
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

        foreach ($invalid as $expression) {
            expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse($expression))
                ->toThrow(InvalidFormatException::class);
        }
    });

    it('treats a hyphenated chain with no spaces as unresolved arithmetic', function (): void {
        expect(filterMatches('a-b-c > 1', ['a' => 9, 'b' => 1, 'c' => 1]))->toBeFalse();
    });

    it('still accepts arithmetic with spaces', function (): void {
        expect(filterMatches('@.price * @.qty > 10', ['price' => 5, 'qty' => 3]))->toBeTrue();
    });
});

describe(Inline::class . ' > filters through PathQuery', function (): void {
    $data = [
        'users' => [
            ['name' => 'Ana', 'age' => 30, 'role' => 'admin', 'active' => true],
            ['name' => 'Bia', 'age' => 17, 'role' => 'user', 'active' => true],
            ['name' => 'Caio', 'age' => 45, 'role' => 'user', 'active' => false],
        ],
    ];

    it('filters with @.field comparisons', function () use ($data): void {
        expect(Inline::fromArray($data)->get('users[?@.age > 18].name'))->toBe(['Ana', 'Caio']);
    });

    it('filters with a group and a negation', function () use ($data): void {
        expect(Inline::fromArray($data)->get("users[?(role=='admin' || age<18) && !active==false].name"))
            ->toBe(['Ana', 'Bia']);
    });

    it('throws on a malformed filter', function () use ($data): void {
        expect(fn () => Inline::fromArray($data)->get('users[?foo bar > 1]'))
            ->toThrow(InvalidFormatException::class);
    });
});

describe(SegmentFilterParser::class . ' > error messages', function (): void {
    it('names an unbalanced parenthesis', function (): void {
        expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse('a==1)'))
            ->toThrow(InvalidFormatException::class, 'Unbalanced parentheses in filter: "a==1)"');
        expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse('(a==1'))
            ->toThrow(InvalidFormatException::class, 'Unbalanced parentheses in filter: "(a==1"');
    });

    it('names an unterminated string', function (): void {
        expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse("a=='x"))
            ->toThrow(InvalidFormatException::class, 'Unterminated string in filter: "a==\'x"');
    });

    it('names an invalid condition', function (): void {
        expect(fn () => (new SegmentFilterParser(new SecurityGuard()))->parse('foo bar > 1'))
            ->toThrow(InvalidFormatException::class, 'Invalid filter condition: "foo bar > 1"');
    });
});
