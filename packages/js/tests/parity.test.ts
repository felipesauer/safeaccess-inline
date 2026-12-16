import { describe, expect, it } from 'vitest';
import { Inline } from '../src/inline.js';
import { ObjectAccessor } from '../src/accessors/formats/object-accessor.js';
import { IniAccessor } from '../src/accessors/formats/ini-accessor.js';
import { TomlAccessor } from '../src/accessors/formats/toml-accessor.js';
import { EnvAccessor } from '../src/accessors/formats/env-accessor.js';
import { NdjsonAccessor } from '../src/accessors/formats/ndjson-accessor.js';
import { CsvAccessor } from '../src/accessors/formats/csv-accessor.js';
import { TsvAccessor } from '../src/accessors/formats/tsv-accessor.js';
import { JsonAccessor } from '../src/accessors/formats/json-accessor.js';
import { DotNotationParser } from '../src/core/dot-notation-parser.js';
import { SecurityGuard } from '../src/security/security-guard.js';
import { SecurityParser } from '../src/security/security-parser.js';
import { SecurityException } from '../src/exceptions/security-exception.js';
import { InvalidFormatException } from '../src/exceptions/invalid-format-exception.js';
import { FakeParseIntegration } from './mocks/fake-parse-integration.js';

describe(`${Inline.name} > fromAny (parity)`, () => {
    it('throws InvalidFormatException when integration rejects the input', () => {
        const integration = new FakeParseIntegration(false, {});
        expect(() => Inline.fromAny('bad-input', integration)).toThrow(InvalidFormatException);
    });

    it('inline integration override takes precedence over builder integration', () => {
        const builderIntegration = new FakeParseIntegration(true, { from: 'builder' });
        const overrideIntegration = new FakeParseIntegration(true, { from: 'override' });

        const accessor = new Inline()
            .withParserIntegration(builderIntegration)
            .fromAny('raw', overrideIntegration);

        expect(accessor.get('from')).toBe('override');
    });

    it('resolves nested path through AnyAccessor', () => {
        const integration = new FakeParseIntegration(true, { user: { name: 'Alice' } });
        const accessor = Inline.fromAny('raw', integration);
        expect(accessor.get('user.name')).toBe('Alice');
    });

    it('throws InvalidFormatException when no integration is available', () => {
        expect(() => Inline.fromAny('data')).toThrow(InvalidFormatException);
    });

    it('throws InvalidFormatException with guidance message when no integration is set', () => {
        expect(() => Inline.fromAny('data')).toThrow(
            'AnyAccessor requires a ParseIntegrationInterface',
        );
    });
});

describe(`${Inline.name} > fromObject (static)`, () => {
    it('returns correct accessor and resolves property', () => {
        const accessor = Inline.fromObject({ user: { name: 'Alice' } });
        expect(accessor.get('user.name')).toBe('Alice');
    });
});

describe(`${Inline.name} > ENV values (parity)`, () => {
    it('reads export lines, inline comments and quoted hashes the same way', () => {
        const accessor = Inline.fromEnv(
            [
                'export API_URL=https://example.test',
                'PORT=8080 # web port',
                'COLOR=#fff',
                'TAG=a#b',
                'MSG="a # b" # note',
                'BROKEN="abc',
            ].join('\n'),
        );
        expect(accessor.all()).toEqual({
            API_URL: 'https://example.test',
            PORT: '8080',
            COLOR: '#fff',
            TAG: 'a#b',
            MSG: 'a # b',
            BROKEN: '"abc',
        });
    });
});

describe(`${Inline.name} > make (parity)`, () => {
    it('creates IniAccessor by constructor', () => {
        const accessor = Inline.make(IniAccessor, '[section]\nkey=value');
        expect(accessor.get('section.key')).toBe('value');
    });

    it('creates TomlAccessor by constructor', () => {
        const accessor = Inline.make(TomlAccessor, '[section]\nkey = "value"');
        expect(accessor.get('section.key')).toBe('value');
    });

    it('creates EnvAccessor by constructor', () => {
        const accessor = Inline.make(EnvAccessor, 'APP_NAME=MyApp');
        expect(accessor.get('APP_NAME')).toBe('MyApp');
    });

    it('creates NdjsonAccessor by constructor', () => {
        const accessor = Inline.make(NdjsonAccessor, '{"id":1}\n{"id":2}');
        expect(accessor.get('0.id')).toBe(1);
    });

    it('creates CsvAccessor by constructor', () => {
        const accessor = Inline.make(CsvAccessor, 'name,age\nAlice,30');
        expect(accessor.get('0.name')).toBe('Alice');
    });

    it('creates TsvAccessor by constructor', () => {
        const accessor = Inline.make(TsvAccessor, 'name\tage\nAlice\t30');
        expect(accessor.get('0.name')).toBe('Alice');
    });

    it('creates ObjectAccessor by constructor', () => {
        const accessor = Inline.make(ObjectAccessor, { name: 'Alice' });
        expect(accessor.get('name')).toBe('Alice');
    });
});

describe(`${Inline.name} > getMany (parity)`, () => {
    it('returns multiple values keyed by path', () => {
        const accessor = Inline.fromArray({ a: 1, b: { c: 2 } });
        const result = accessor.getMany({ a: null, 'b.c': null });
        expect(result).toEqual({ a: 1, 'b.c': 2 });
    });

    it('uses provided default for missing paths', () => {
        const accessor = Inline.fromArray({ a: 1 });
        const result = accessor.getMany({ a: null, missing: 'fallback' });
        expect(result).toEqual({ a: 1, missing: 'fallback' });
    });
});

describe(`${Inline.name} > getRaw (parity)`, () => {
    it('stores raw input for ArrayAccessor', () => {
        const raw = { name: 'Alice', age: 30 };
        const accessor = Inline.fromArray(raw);
        expect(accessor.getRaw()).toEqual(raw);
    });

    it('stores raw input for JsonAccessor', () => {
        const raw = '{"name":"Alice"}';
        const accessor = Inline.fromJson(raw);
        expect(accessor.getRaw()).toBe(raw);
    });

    it('stores raw input for YamlAccessor', () => {
        const raw = 'name: Alice';
        const accessor = Inline.fromYaml(raw);
        expect(accessor.getRaw()).toBe(raw);
    });

    it('stores raw input for TomlAccessor', () => {
        const raw = '[section]\nkey = "value"';
        const accessor = Inline.fromToml(raw);
        expect(accessor.getRaw()).toBe(raw);
    });

    it('stores raw input for IniAccessor', () => {
        const raw = '[section]\nkey=value';
        const accessor = Inline.fromIni(raw);
        expect(accessor.getRaw()).toBe(raw);
    });

    it('stores raw input for EnvAccessor', () => {
        const raw = 'APP_NAME=MyApp';
        const accessor = Inline.fromEnv(raw);
        expect(accessor.getRaw()).toBe(raw);
    });
});

describe(`${Inline.name} > toJson (parity)`, () => {
    it('serializes the same data to the same text', () => {
        const accessor = Inline.fromJson('{"name":"Zoë","path":"a/b","tags":["x"],"n":1.5}');
        expect(accessor.toJson()).toBe('{"name":"Zoë","path":"a/b","tags":["x"],"n":1.5}');
        expect(accessor.toJson(true)).toBe(
            '{\n    "name": "Zoë",\n    "path": "a/b",\n    "tags": [\n        "x"\n    ],\n    "n": 1.5\n}',
        );
    });
});

describe(`${Inline.name} > withStrictMode (parity)`, () => {
    it('withStrictMode(false) bypasses payload size validation for JSON', () => {
        const secParser = new SecurityParser({ maxPayloadBytes: 5 });
        const accessor = Inline.withSecurityParser(secParser)
            .withStrictMode(false)
            .fromJson('{"name":"Alice"}');
        expect(accessor.get('name')).toBe('Alice');
    });

    it('withStrictMode(false) bypasses forbidden key validation for JSON', () => {
        const accessor = Inline.withStrictMode(false).fromJson('{"__proto__":"injected"}');
        expect(accessor.get('__proto__')).toBe('injected');
    });

    it('withStrictMode(true) enforces forbidden key validation for JSON', () => {
        expect(() => Inline.withStrictMode(true).fromJson('{"__proto__":"injected"}')).toThrow(
            SecurityException,
        );
    });

    it('strict(false) bypasses payload size validation for JSON', () => {
        const tinyParser = new SecurityParser({ maxPayloadBytes: 5 });
        const parser = new DotNotationParser(new SecurityGuard(), tinyParser);
        const accessor = new JsonAccessor(parser).strict(false).from('{"name":"Alice"}');
        expect(accessor.get('name')).toBe('Alice');
    });

    it('strict(false) bypasses forbidden key validation for JSON', () => {
        const parser = new DotNotationParser(new SecurityGuard(), new SecurityParser());
        const accessor = new JsonAccessor(parser).strict(false).from('{"__proto__":"injected"}');
        expect(accessor.get('__proto__')).toBe('injected');
    });
});

describe(`${Inline.name} > withStrictMode + make (parity)`, () => {
    it('withStrictMode(false) bypasses forbidden key validation through make()', () => {
        const accessor = Inline.withStrictMode(false).make(JsonAccessor, '{"__proto__":"ok"}');
        expect(accessor.get('__proto__')).toBe('ok');
    });

    it('withStrictMode(true) enforces forbidden key validation through make()', () => {
        expect(() =>
            Inline.withStrictMode(true).make(JsonAccessor, '{"__proto__":"injected"}'),
        ).toThrow(SecurityException);
    });

    it('withStrictMode(false) bypasses payload size validation through make()', () => {
        const secParser = new SecurityParser({ maxPayloadBytes: 5 });
        const accessor = Inline.withSecurityParser(secParser)
            .withStrictMode(false)
            .make(JsonAccessor, '{"name":"Alice"}');
        expect(accessor.get('name')).toBe('Alice');
    });

    it('withStrictMode(true) enforces payload size validation through make()', () => {
        const secParser = new SecurityParser({ maxPayloadBytes: 5 });
        expect(() =>
            Inline.withSecurityParser(secParser)
                .withStrictMode(true)
                .make(JsonAccessor, '{"name":"Alice"}'),
        ).toThrow(SecurityException);
    });
});

describe(`${Inline.name} > INI arrays and comments (parity)`, () => {
    it('reads lists, maps, inline comments and quoted values the same way', () => {
        const accessor = Inline.fromIni(
            [
                'hosts[]=a',
                'hosts[]=b',
                'port=5432 ; default',
                'v="a;b" ; note',
                'b="true"',
                'z=',
                '[db]',
                'replicas[]=r1',
                'replicas[]=r2',
                'opt[host]=localhost',
                'opt[port]=5432',
            ].join('\n'),
        );
        expect(accessor.all()).toEqual({
            hosts: ['a', 'b'],
            port: 5432,
            v: 'a;b',
            b: 'true',
            z: '',
            db: { replicas: ['r1', 'r2'], opt: { host: 'localhost', port: 5432 } },
        });
    });

    it('turns lists into keyed maps the same way', () => {
        const accessor = Inline.fromIni(
            ['a=null', 'a[]=1', 'm[k]=v', 'm[10]=a', 'm[]=b', 'l[]=a', 'l[5]=b', 'l[]=c'].join(
                '\n',
            ),
        );
        expect(accessor.all()).toEqual({
            a: [1],
            m: { k: 'v', '10': 'a', '11': 'b' },
            l: { '0': 'a', '5': 'b', '6': 'c' },
        });
    });

    it('replaces an existing list item by index the same way', () => {
        const accessor = Inline.fromIni('k[]=1\nk[]=2\nk[0]=3');
        expect(accessor.get('k')).toEqual([3, 2]);
    });

    it('keeps a list a list when merging into it the same way', () => {
        const accessor = Inline.fromJson('{"tags":["a","b"]}');
        expect(accessor.merge('tags', ['z']).get('tags')).toEqual(['z', 'b']);
        expect(accessor.merge('tags', { '2': 'c' }).get('tags')).toEqual(['a', 'b', 'c']);
    });
});

describe(`${Inline.name} > keys (parity)`, () => {
    it('returns string keys for object-keyed data (JS and PHP both return string[])', () => {
        const accessor = Inline.fromJson('{"name":"Alice","age":30}');
        expect(accessor.keys()).toEqual(['name', 'age']);
    });

    it('returns numeric indices as strings for NDJSON (parity with PHP array_map strval fix)', () => {
        const accessor = Inline.fromNdjson('{"name":"Alice"}\n{"name":"Bob"}');
        expect(accessor.keys()).toEqual(['0', '1']);
    });
});

describe(`${Inline.name} > PathQuery > wildcard (parity)`, () => {
    it('expands all children with a wildcard', () => {
        const accessor = Inline.fromArray({ users: [{ name: 'Alice' }, { name: 'Bob' }] });
        expect(accessor.get('users.*.name')).toEqual(['Alice', 'Bob']);
    });

    it('returns null for a wildcard on a scalar value', () => {
        const accessor = Inline.fromArray({ x: 42 });
        expect(accessor.get('x.*')).toBeNull();
    });
});

describe(`${Inline.name} > PathQuery > filter (parity)`, () => {
    it('filters array items that satisfy a condition', () => {
        const accessor = Inline.fromArray({
            items: [
                { name: 'Alice', age: 30 },
                { name: 'Bob', age: 20 },
                { name: 'Charlie', age: 35 },
            ],
        });
        expect(accessor.get('items[?age > 25].name')).toEqual(['Alice', 'Charlie']);
    });

    it('returns empty array when no items match the filter', () => {
        const accessor = Inline.fromArray({
            items: [{ name: 'Alice', age: 10 }],
        });
        expect(accessor.get('items[?age > 100]')).toEqual([]);
    });

    it('filters with equality on a string field', () => {
        const accessor = Inline.fromArray({
            users: [
                { role: 'admin', name: 'Alice' },
                { role: 'user', name: 'Bob' },
            ],
        });
        expect(accessor.get("users[?role == 'admin'].name")).toEqual(['Alice']);
    });

    it('filters with logical AND', () => {
        const accessor = Inline.fromArray({
            items: [
                { a: 1, b: 2 },
                { a: 1, b: 5 },
                { a: 3, b: 2 },
            ],
        });
        expect(accessor.get('items[?a == 1 && b == 2]')).toEqual([{ a: 1, b: 2 }]);
    });

    it('filters with starts_with function', () => {
        const accessor = Inline.fromArray({
            items: [{ name: 'Alice' }, { name: 'Anna' }, { name: 'Bob' }],
        });
        expect(accessor.get("items[?starts_with(@.name, 'A')].name")).toEqual(['Alice', 'Anna']);
    });

    it('filters with contains function on a string', () => {
        const accessor = Inline.fromArray({
            items: [{ tag: 'hello-world' }, { tag: 'foo-bar' }],
        });
        expect(accessor.get("items[?contains(@.tag, 'world')].tag")).toEqual(['hello-world']);
    });

    it('matches integer data with a scientific-notation literal (1e3 == 1000)', () => {
        const accessor = Inline.fromArray({ items: [{ v: 1000 }, { v: 1 }] });
        expect(accessor.get('items[?v == 1e3].v')).toEqual([1000]);
    });

    it('treats a hex literal as a string, matching only string data (0x1A)', () => {
        const accessor = Inline.fromArray({ items: [{ v: '0x1A' }, { v: 26 }] });
        expect(accessor.get('items[?v == 0x1A].v')).toEqual(['0x1A']);
    });

    it('excludes a non-numeric string from a > comparison', () => {
        const accessor = Inline.fromArray({ items: [{ v: 'abc' }, { v: 10 }] });
        expect(accessor.get('items[?v > 5].v')).toEqual([10]);
    });

    it('excludes a numeric string from a > comparison', () => {
        const accessor = Inline.fromArray({ items: [{ v: '10' }, { v: 20 }] });
        expect(accessor.get('items[?v > 5].v')).toEqual([20]);
    });
});

describe(`${Inline.name} > PathQuery > YAML flow map (parity)`, () => {
    it('splits a quoted flow-map key on the first colon outside quotes', () => {
        const accessor = Inline.fromYaml('data: {"key:with:colons": value}');
        expect(accessor.get('data')).toEqual({ 'key:with:colons': 'value' });
    });

    it('rejects a merge key used inside a flow map', () => {
        expect(() => Inline.fromYaml('data: {<<: {a: 1}, b: 2}')).toThrow();
    });
});

describe(`${Inline.name} > PathQuery > multi-key and multi-index (parity)`, () => {
    it("selects multiple keys with ['a','b']", () => {
        const accessor = Inline.fromArray({ a: 1, b: 2, c: 3 });
        expect(accessor.get("['a','b']")).toEqual([1, 2]);
    });

    it('selects multiple indices [0,2]', () => {
        const accessor = Inline.fromArray({ items: ['x', 'y', 'z'] });
        expect(accessor.get('items[0,2]')).toEqual(['x', 'z']);
    });

    it('resolves a negative index [-1] as a key lookup', () => {
        const accessor = Inline.fromArray({ items: ['a', 'b', 'c'] });
        expect(accessor.get('items[-1]')).toBeNull();
    });
});

describe(`${Inline.name} > XML entities, CDATA and attributes (parity)`, () => {
    it('reads entities, CDATA and attributes the same way', () => {
        const accessor = Inline.fromXml(
            '<config id="7"><name>a &amp; b</name><code><![CDATA[<b>hi</b>]]></code>' +
                '<db driver="pg"><host>localhost</host></db><flag enabled="true"/>' +
                '<tag>x</tag><tag>y</tag></config>',
        );
        expect(accessor.all()).toEqual({
            '@attributes': { id: '7' },
            name: 'a & b',
            code: '<b>hi</b>',
            db: { '@attributes': { driver: 'pg' }, host: 'localhost' },
            flag: { '@attributes': { enabled: 'true' } },
            tag: ['x', 'y'],
        });
        expect(accessor.get('db.@attributes.driver')).toBe('pg');
    });
});

describe(`${Inline.name} > PathQuery > slice (parity)`, () => {
    it('slices an array [1:3]', () => {
        const accessor = Inline.fromArray({ items: [10, 20, 30, 40, 50] });
        expect(accessor.get('items[1:3]')).toEqual([20, 30]);
    });

    it('slices with a step [0:6:2]', () => {
        const accessor = Inline.fromArray({ items: [0, 1, 2, 3, 4, 5] });
        expect(accessor.get('items[0:6:2]')).toEqual([0, 2, 4]);
    });

    it('returns null for a slice on a scalar', () => {
        const accessor = Inline.fromArray({ x: 'hello' });
        expect(accessor.get('x[0:2]')).toBeNull();
    });
});

describe(`${Inline.name} > PathQuery > recursive descent (parity)`, () => {
    it('collects all values for a recursive descent key', () => {
        const accessor = Inline.fromArray({
            a: { name: 'top' },
            b: { nested: { name: 'deep' } },
        });
        expect(accessor.get('..name')).toEqual(['top', 'deep']);
    });

    it('collects values for DescentMulti with multiple keys', () => {
        const accessor = Inline.fromArray({
            a: { x: 1, y: 2 },
            b: { x: 3, z: 4 },
        });
        const result = accessor.get("..['x','y']") as number[];
        expect(result).toEqual([1, 3, 2]);
    });
});

describe(`${Inline.name} > PathQuery > projection (parity)`, () => {
    it('projects specific fields from a map', () => {
        const accessor = Inline.fromArray({ name: 'Alice', age: 30, city: 'NYC' });
        expect(accessor.get('.{name,age}')).toEqual({ name: 'Alice', age: 30 });
    });

    it('projects fields with an alias', () => {
        const accessor = Inline.fromArray({ name: 'Alice', age: 30 });
        expect(accessor.get('.{fullName: name, years: age}')).toEqual({
            fullName: 'Alice',
            years: 30,
        });
    });

    it('projects fields from a list of items', () => {
        const accessor = Inline.fromArray({
            users: [
                { name: 'Alice', age: 30 },
                { name: 'Bob', age: 25 },
            ],
        });
        expect(accessor.get('users.{name}')).toEqual([{ name: 'Alice' }, { name: 'Bob' }]);
    });

    it('sets projected field to null when source key is missing', () => {
        const accessor = Inline.fromArray({ name: 'Alice' });
        expect(accessor.get('.{name,missing}')).toEqual({ name: 'Alice', missing: null });
    });
});

describe(`${Inline.name} > PathQuery > bracket notation (parity)`, () => {
    it('resolves a bracket numeric index [0]', () => {
        const accessor = Inline.fromArray({ items: ['a', 'b', 'c'] });
        expect(accessor.get('items[0]')).toBe('a');
    });

    it("resolves a bracket quoted string key ['key']", () => {
        const accessor = Inline.fromArray({ key: 'value' });
        expect(accessor.get("['key']")).toBe('value');
    });
});

describe(`${Inline.name} > PathQuery > combined queries (parity)`, () => {
    it('chains filter with wildcard', () => {
        const accessor = Inline.fromArray({
            items: [{ tags: ['a', 'b'] }, { tags: ['c'] }],
        });
        expect(accessor.get('items.*.tags[0]')).toEqual(['a', 'c']);
    });

    it('uses default value when path does not exist', () => {
        const accessor = Inline.fromArray({ a: 1 });
        expect(accessor.get('missing.path', 'fallback')).toBe('fallback');
    });

    it('resolves deeply nested path through multiple levels', () => {
        const accessor = Inline.fromArray({
            level1: { level2: { level3: { value: 'deep' } } },
        });
        expect(accessor.get('level1.level2.level3.value')).toBe('deep');
    });
});

describe(`${Inline.name} > filter precedence and grouping (parity)`, () => {
    const users = Inline.fromJson(
        '[{"name":"Alice","age":25,"role":"admin"},{"name":"Bob","age":17,"role":"user"},{"name":"Carol","age":30,"role":"admin"}]',
    );

    it('binds AND tighter than OR', () => {
        expect(users.get('[?name=="Bob" || role=="admin" && age>26].name')).toEqual([
            'Bob',
            'Carol',
        ]);
    });

    it('groups with parentheses and negates with !', () => {
        expect(users.get('[?(role=="admin" || age<18) && !name=="Carol"].name')).toEqual([
            'Alice',
            'Bob',
        ]);
    });

    it('resolves @.field in a plain comparison', () => {
        expect(users.get('[?@.age > 20].name')).toEqual(['Alice', 'Carol']);
    });

    it('throws on a malformed filter', () => {
        expect(() => users.get('[?foo bar > 1]')).toThrow(InvalidFormatException);
    });
});

describe(`${Inline.name} > writes on lists (parity)`, () => {
    const json = (accessor: { all(): unknown }): string => JSON.stringify(accessor.all());

    it('replaces an existing index and keeps the list', () => {
        expect(json(Inline.fromJson('{"l":[1,2,3]}').set('l.1', 9))).toBe('{"l":[1,9,3]}');
    });

    it('appends at the next index and keeps the list', () => {
        expect(json(Inline.fromJson('{"l":[1,2]}').set('l.2', 3))).toBe('{"l":[1,2,3]}');
    });

    it('turns the list into keyed data when the index leaves a gap', () => {
        expect(json(Inline.fromJson('{"l":[1,2]}').set('l.5', 3))).toBe(
            '{"l":{"0":1,"1":2,"5":3}}',
        );
    });

    it('turns the list into keyed data when a named key is set', () => {
        expect(json(Inline.fromJson('{"l":[1,2]}').set('l.x', 3))).toBe(
            '{"l":{"0":1,"1":2,"x":3}}',
        );
    });

    it('sets a field inside a list item and keeps the list', () => {
        expect(json(Inline.fromJson('{"l":[{"a":1},{"a":2}]}').set('l.0.a', 9))).toBe(
            '{"l":[{"a":9},{"a":2}]}',
        );
    });

    it('keeps the list when the last index is removed', () => {
        expect(json(Inline.fromJson('{"l":[1,2,3]}').remove('l.2'))).toBe('{"l":[1,2]}');
    });

    it('turns the list into keyed data when an inner index is removed', () => {
        expect(json(Inline.fromJson('{"l":[1,2,3]}').remove('l.0'))).toBe('{"l":{"1":2,"2":3}}');
    });

    it('removes a field inside a list item and keeps the list', () => {
        expect(json(Inline.fromJson('{"l":[{"a":1,"b":2}]}').remove('l.0.a'))).toBe(
            '{"l":[{"b":2}]}',
        );
    });

    it('merges into a list item and keeps the list', () => {
        expect(json(Inline.fromJson('{"l":[{"a":1},{"a":2}]}').merge('l.0', { b: 2 }))).toBe(
            '{"l":[{"a":1,"b":2},{"a":2}]}',
        );
    });

    it('does not expose list properties as keys', () => {
        const accessor = Inline.fromJson('{"l":[1,2]}');
        expect(accessor.get('l.length')).toBeNull();
        expect(accessor.has('l.length')).toBe(false);
    });
});
