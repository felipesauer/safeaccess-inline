<p align="center">
  <img src="https://raw.githubusercontent.com/felipesauer/safeaccess-inline/main/.github/assets/logo.svg" width="80" alt="safeaccess-inline logo">
</p>

<h1 align="center">Safe Access Inline — TypeScript</h1>

TypeScript/JavaScript library for safe nested data access with security validation on by default — JSON, YAML, TOML, XML, INI, ENV, NDJSON, CSV/TSV, arrays and objects. Includes a full PathQuery engine with filters, wildcards, slices, and projections, plus optional schema validation. ESM, zero production dependencies.

<p align="center">
  <a href="https://www.npmjs.com/package/@safeaccess/inline"><img src="https://img.shields.io/npm/v/@safeaccess/inline?label=npm" alt="npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white" alt="Node.js 22+">
  <img src="https://img.shields.io/badge/ESM-native-F7DF1E?logo=javascript&logoColor=black" alt="ESM native">
  <img src="https://img.shields.io/badge/Tested%20with-Vitest-6E9F18" alt="Tested with Vitest">
  <img src="https://img.shields.io/endpoint?style=flat&url=https%3A%2F%2Fbadge-api.stryker-mutator.io%2Fgithub.com%2Ffelipesauer%2Fsafeaccess-inline%2Fmain" alt="Stryker MSI">
</p>

---

## What's new in 0.3.0

- **Filter precedence:** `&&` binds tighter than `||`, parentheses group conditions and `!` negates one. A malformed filter throws `InvalidFormatException`.
- **`toJson()`:** writes any accessor as JSON, compact or indented, with the same text in PHP and TypeScript.
- **Format fixes:** dotenv reads `export` lines and inline comments, INI builds lists from `key[]` lines, and the XML parser now decodes entities and CDATA and keeps attributes the way PHP does. This changes the shape `fromXml()` returns, which is why 0.3.0 is a breaking release for the TypeScript package.
- **Lists stay lists:** setting, removing or merging by index keeps an array an array.
- **Docs site:** a guide, API reference and playground at https://felipesauer.github.io/safeaccess-inline/.

See the [changelog](https://github.com/felipesauer/safeaccess-inline/blob/main/packages/js/CHANGELOG.md) for the full list.

## The problem

Reading nested data from external sources requires more than optional chaining. You also need to defend against prototype pollution in JSON, URI injection, Node.js global shadowing, and payload size attacks. Without a tool for this, that validation is boilerplate you write manually for every format and every endpoint.

**Without this library (JSON from an external API):**

```typescript
const parsed = JSON.parse(input); // no depth limit, no key validation
// check for __proto__, constructor, prototype manually...
// enforce maxDepth, maxKeys...
// check for javascript:, blob:, node: URIs...
const host = parsed?.database?.host ?? null;
```

**With this library:**

```typescript
const host = Inline.fromJson(input).get('database.host');
// prototype pollution blocked, forbidden keys validated, depth enforced — by default
```

## Installation

```bash
npm install @safeaccess/inline
```

**Requirements:** Node.js 22+

## Quick start

```typescript
import { Inline } from '@safeaccess/inline';

const accessor = Inline.fromJson('{"user": {"name": "Alice", "age": 30}}');

accessor.get('user.name'); // 'Alice'
accessor.get('user.email', 'N/A'); // 'N/A' (default when missing)
accessor.has('user.age'); // true
accessor.getOrFail('user.name'); // 'Alice' (throws if missing)

// Immutable writes - original is never modified
const updated = accessor.set('user.email', 'alice@example.com');
updated.get('user.email'); // 'alice@example.com'
accessor.has('user.email'); // false (original unchanged)
```

## Security

All public entry points validate input **by default**. Every key passes through `SecurityGuard` and `SecurityParser`.

### What gets blocked

| Category                      | Examples                                                                                                     | Reason                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Prototype pollution           | `__proto__`, `constructor`, `prototype`                                                                      | Prevents prototype pollution attacks                |
| Legacy prototype manipulation | `__defineGetter__`, `__defineSetter__`, `__lookupGetter__`, `__lookupSetter__`                               | Prevents legacy prototype tampering                 |
| Property shadow               | `hasOwnProperty`                                                                                             | Overriding it can bypass guard checks               |
| Node.js globals               | `__dirname`, `__filename`                                                                                    | Prevents path-injection via dynamic property access |
| Protocol / stream URIs        | `javascript:`, `blob:`, `ws://`, `wss://`, `node:`, `file://`, `http://`, `https://`, `ftp://`, `data:`, ... | Prevents URI injection and XSS vectors              |

### Format-specific protections

| Format | Protection                                       |
| ------ | ------------------------------------------------ |
| XML    | Rejects `<!DOCTYPE` — prevents XXE attacks       |
| YAML   | Blocks unsafe tags, anchors, aliases, merge keys |
| All    | Forbidden key validation on every parsed key     |

### Structural limits

| Limit                    | Default | Description                           |
| ------------------------ | ------- | ------------------------------------- |
| `maxPayloadBytes`        | 10 MB   | Maximum raw string input size         |
| `maxKeys`                | 10,000  | Maximum total key count               |
| `maxDepth`               | 512     | Maximum structural nesting depth      |
| `maxResolveDepth`        | 100     | Maximum recursion for path resolution |
| `maxCountRecursiveDepth` | 100     | Maximum recursion when counting keys  |

### Custom forbidden keys

```typescript
const guard = new SecurityGuard(512, ['secret', 'internal_token']);
const accessor = Inline.withSecurityGuard(guard).fromJson(data);
```

### Disabling validation for trusted input

```typescript
const accessor = Inline.withStrictMode(false).fromJson(trustedInput);
```

> **Warning:** Disabling strict mode skips **all** validation. Only use with application-controlled input.

For vulnerability reports, see [SECURITY.md](../../SECURITY.md).

## Dot notation syntax

### Basic syntax

| Syntax            | Example            | Description                     |
| ----------------- | ------------------ | ------------------------------- |
| `key.key`         | `user.name`        | Nested key access               |
| `key.0.key`       | `users.0.name`     | Numeric key (array index)       |
| `key\.with\.dots` | `config\.db\.host` | Escaped dots in key names       |
| `$` or `$.path`   | `$.user.name`      | Optional root prefix (stripped) |

```typescript
const data = Inline.fromJson('{"users": [{"name": "Alice"}, {"name": "Bob"}]}');
data.get('users.0.name'); // 'Alice'
data.get('users.1.name'); // 'Bob'
```

### Advanced PathQuery

| Syntax          | Example             | Description                               |
| --------------- | ------------------- | ----------------------------------------- |
| `[0]`           | `users[0]`          | Bracket index access                      |
| `*` or `[*]`    | `users.*`           | Wildcard — expand all children            |
| `..key`         | `..name`            | Recursive descent — find key at any depth |
| `..['a','b']`   | `..['name','age']`  | Multi-key recursive descent               |
| `[0,1,2]`       | `users[0,1,2]`      | Multi-index selection                     |
| `['a','b']`     | `['name','age']`    | Multi-key selection                       |
| `[0:5]`         | `items[0:5]`        | Slice — indices 0 through 4               |
| `[::2]`         | `items[::2]`        | Slice with step                           |
| `[::-1]`        | `items[::-1]`       | Reverse slice                             |
| `[?expr]`       | `users[?age>18]`    | Filter predicate expression               |
| `.{fields}`     | `.{name, age}`      | Projection — select fields                |
| `.{alias: src}` | `.{fullName: name}` | Aliased projection                        |

### Filter expressions

```typescript
const data = Inline.fromJson(`[
    {"name": "Alice", "age": 25, "role": "admin"},
    {"name": "Bob",   "age": 17, "role": "user"},
    {"name": "Carol", "age": 30, "role": "admin"}
]`);

// Comparison: ==, !=, >, <, >=, <=
data.get('[?age>18]'); // Alice and Carol

// Logical: && and ||
data.get('[?age>18 && role=="admin"]'); // Alice and Carol
data.get('[?(role=="admin" || age<18) && !name=="Carol"]'); // Alice and Bob

// Built-in functions: starts_with, contains, values
data.get('[?starts_with(@.name, "A")]'); // Alice
data.get('[?contains(@.name, "ob")]'); // Bob

// Arithmetic: +, -, *, /
const orders = Inline.fromJson('[{"price": 10, "qty": 5}, {"price": 3, "qty": 2}]');
orders.get('[?@.price * @.qty > 20]'); // first order only
```

`&&` binds tighter than `||`, parentheses group conditions, and `!` negates a condition, a group or a function call. Fields can be written as `age` or `@.age`. A malformed filter, such as `[?foo bar > 1]`, an unclosed string or unbalanced parentheses, throws `InvalidFormatException` instead of matching nothing.

## Supported formats

<details>
<summary><strong>JSON</strong></summary>

```typescript
const accessor = Inline.fromJson('{"users": [{"name": "Alice"}, {"name": "Bob"}]}');
accessor.get('users.0.name'); // 'Alice'
```

</details>

<details>
<summary><strong>YAML</strong></summary>

```typescript
const yaml = `database:
  host: localhost
  port: 5432
  credentials:
    user: admin`;

const accessor = Inline.fromYaml(yaml);
accessor.get('database.credentials.user'); // 'admin'
```

</details>

<details>
<summary><strong>TOML</strong></summary>

```typescript
const toml = `[database]
host = "localhost"
port = 5432

[[servers]]
name = "alpha"

[[servers]]
name = "beta"`;

const accessor = Inline.fromToml(toml);
accessor.get('database.host'); // 'localhost'
accessor.get('servers.1.name'); // 'beta'
```

Supports tables, arrays of tables, dotted keys, inline arrays and tables, and the scalar types (integer, float, boolean, string). Duplicate keys and redefined tables are rejected; datetimes are preserved as strings.

</details>

<details>
<summary><strong>XML</strong></summary>

```typescript
const accessor = Inline.fromXml('<config><database><host>localhost</host></database></config>');
accessor.get('database.host'); // 'localhost'
```

Both packages give the same shape, the one PHP's SimpleXML gives as JSON. Entities and CDATA are decoded to plain text, repeated elements become a list, and attributes sit under `@attributes`, so `<db driver="pg"><host>h</host></db>` gives `db.@attributes.driver` as `pg`. An element that has text and attributes gives its text only.

</details>

<details>
<summary><strong>INI</strong></summary>

```typescript
const accessor = Inline.fromIni('[database]\nhost=localhost\nport=5432');
accessor.get('database.host'); // 'localhost'
```

Repeated `key[]` lines build a list and `key[name]` lines build a map, so `hosts[]=a` and `hosts[]=b` give `hosts` as `['a', 'b']`. An unquoted value ends at `;`, so `port=5432 ; default` gives `5432`. A quoted value stays a string and keeps its `;`, and an empty value is an empty string.

</details>

<details>
<summary><strong>ENV (dotenv)</strong></summary>

```typescript
const accessor = Inline.fromEnv('APP_NAME=MyApp\nAPP_DEBUG=true\nDB_HOST=localhost');
accessor.get('DB_HOST'); // 'localhost'
```

A leading `export` is dropped from the key. Quoted values end at their closing quote, so `MSG="a # b" # note` gives `a # b`. In an unquoted value, a `#` that follows whitespace starts a comment, so `PORT=8080 # web` gives `8080`, while `COLOR=#fff` and `TAG=a#b` keep their `#`.

</details>

<details>
<summary><strong>NDJSON</strong></summary>

Each line is parsed as an independent JSON object and indexed from `0` by its position in the input. Blank lines and trailing newlines are skipped. Security validation is applied to each line individually.

```typescript
const accessor = Inline.fromNdjson('{"id":1,"name":"Alice"}\n{"id":2,"name":"Bob"}');
accessor.get('0.name'); // 'Alice'
accessor.get('1.name'); // 'Bob'
```

</details>

<details>
<summary><strong>CSV / TSV</strong></summary>

The first row is the header; each subsequent row becomes a record indexed from `0` by position, keyed by the header columns. All values are strings — CSV has no type system, so `007` stays `"007"`. Quoted fields may contain the delimiter, escaped quotes (`""`), and embedded newlines. Duplicate header columns, rows whose field count differs from the header, and unterminated quotes are rejected. Header columns are validated against forbidden keys.

```typescript
const accessor = Inline.fromCsv('name,age,city\nAlice,30,Porto\nBob,25,Lisbon');
accessor.get('0.name'); // 'Alice'
accessor.get('1.city'); // 'Lisbon'

const tsv = Inline.fromTsv('name\tage\nAlice\t30');
tsv.get('0.age'); // '30'
```

</details>

<details>
<summary><strong>Array / Object</strong></summary>

```typescript
const accessor = Inline.fromArray({ users: [{ name: 'Alice' }, { name: 'Bob' }] });
accessor.get('users.0.name'); // 'Alice'

const objAccessor = Inline.fromObject({ name: 'Alice', age: 30 });
objAccessor.get('name'); // 'Alice'
```

</details>

<details>
<summary><strong>Any (custom format via integration)</strong></summary>

```typescript
import { Inline } from '@safeaccess/inline';
import type { ParseIntegrationInterface } from '@safeaccess/inline';

// Requires implementing ParseIntegrationInterface
const accessor = Inline.withParserIntegration(new MyCsvIntegration()).fromAny(csvString);
accessor.get('0.column_name');
```

</details>

<details>
<summary><strong>Dynamic (by TypeFormat enum)</strong></summary>

```typescript
import { Inline, TypeFormat } from '@safeaccess/inline';

const accessor = Inline.from(TypeFormat.Json, '{"key": "value"}');
accessor.get('key'); // 'value'
```

</details>

## Reading & writing

```typescript
const accessor = Inline.fromJson('{"a": {"b": 1, "c": 2}}');

// Read
accessor.get('a.b'); // 1
accessor.get('a.missing', 'default'); // 'default'
accessor.getOrFail('a.b'); // 1 (throws PathNotFoundException if missing)
accessor.has('a.b'); // true
accessor.all(); // { a: { b: 1, c: 2 } }
accessor.count(); // 1 (root keys)
accessor.count('a'); // 2 (keys under 'a')
accessor.keys(); // ['a']
accessor.keys('a'); // ['b', 'c']
accessor.getMany({
    'a.b': null,
    'a.x': 'fallback',
}); // { 'a.b': 1, 'a.x': 'fallback' }
accessor.getRaw(); // original JSON string

// Write (immutable - every write returns a new instance)
const updated = accessor.set('a.d', 3).remove('a.c').merge('a', { e: 4 }).mergeAll({ f: 5 });
updated.all(); // { a: { b: 1, d: 3, e: 4 }, f: 5 }

// Readonly mode - block all writes
const readonly = accessor.readonly();
readonly.get('a.b'); // 1 (reads work)
readonly.set('a.b', 99); // throws ReadonlyViolationException
```

## Schema validation

Beyond security, validate the **shape** of the data. A schema maps dot-notation paths to pipe-separated rules: a base type (`string`, `int`, `float`, `number`, `bool`, `array`, `object`, `null`, `any`) followed by optional constraints. A trailing `?` marks the path optional. Validation runs against the already-parsed value.

| Constraint           | Applies to              | Meaning                                        |
| -------------------- | ----------------------- | ---------------------------------------------- |
| `min:N`              | number                  | value `>= N`                                   |
| `min:N`              | string / array          | length / size `>= N`                           |
| `max:N`              | number / string / array | value or length / size `<= N`                  |
| `enum:a,b,c`         | string / number         | value must be one of the listed options        |
| `pattern:REGEX`      | string                  | must match the (unanchored) regular expression |
| `email` `url` `uuid` | string                  | common string formats                          |
| `each:(RULE)`        | array                   | every element must satisfy `RULE` (may nest)   |

`validate()` returns a `SchemaResult` you can inspect; `assert()` throws `SchemaValidationException` on failure and returns the accessor for chaining. A path may contain `*` wildcards to apply a rule to every match. A malformed rule throws `AccessorException`.

```typescript
const accessor = Inline.fromJson(
    '{"db":{"host":"localhost","port":5432},"users":[{"email":"a@b.com"}]}',
);

// Inspect without throwing
const result = accessor.validate({
    'db.host': 'string|min:1',
    'db.port': 'int|min:1|max:65535',
    'db.ssl': 'bool?', // optional
    'users.*.email': 'string|email', // every user's email
});
result.valid; // true
result.errors; // SchemaError[] when invalid
result.errorsByPath(); // { path: [messages] } grouped per field

// Assert and chain (throws SchemaValidationException on failure)
const host = accessor.assert({ 'db.host': 'string' }).get('db.host');
```

## Configure

### Builder pattern

```typescript
import { Inline, SecurityGuard, SecurityParser } from '@safeaccess/inline';

const accessor = Inline.withSecurityGuard(new SecurityGuard(512, ['secret']))
    .withSecurityParser(new SecurityParser({ maxDepth: 5 }))
    .withStrictMode(true)
    .fromJson(untrustedInput);
```

### Builder methods

| Method                               | Description                                      |
| ------------------------------------ | ------------------------------------------------ |
| `withSecurityGuard(guard)`           | Custom forbidden-key rules and depth limits      |
| `withSecurityParser(parser)`         | Custom payload size and structural limits        |
| `withPathCache(cache)`               | Path segment cache for repeated lookups          |
| `withParserIntegration(integration)` | Custom format parser for `fromAny()`             |
| `withStrictMode(false)`              | Disable security validation (trusted input only) |

## Error handling

All exceptions extend `AccessorException`:

```typescript
import {
    Inline,
    AccessorException,
    InvalidFormatException,
    SecurityException,
    PathNotFoundException,
    ReadonlyViolationException,
} from '@safeaccess/inline';

try {
    const accessor = Inline.fromJson(untrustedInput);
    const value = accessor.getOrFail('config.key');
} catch (e) {
    if (e instanceof InvalidFormatException) {
        /* malformed JSON, XML, INI, or NDJSON */
    }
    if (e instanceof SecurityException) {
        /* forbidden key, payload too large, depth exceeded */
    }
    if (e instanceof PathNotFoundException) {
        /* path does not exist */
    }
    if (e instanceof ReadonlyViolationException) {
        /* write on readonly accessor */
    }
    if (e instanceof AccessorException) {
        /* catch-all for any library error */
    }
}
```

### Exception hierarchy

| Exception                    | Extends                  | When                                      |
| ---------------------------- | ------------------------ | ----------------------------------------- |
| `AccessorException`          | `Error`                  | Root — catch-all                          |
| `SecurityException`          | `AccessorException`      | Forbidden key, payload, structural limits |
| `InvalidFormatException`     | `AccessorException`      | Malformed JSON, XML, INI, NDJSON          |
| `YamlParseException`         | `InvalidFormatException` | Unsafe or malformed YAML                  |
| `TomlParseException`         | `InvalidFormatException` | Malformed TOML, duplicate keys, tables    |
| `CsvParseException`          | `InvalidFormatException` | Malformed CSV/TSV, duplicate columns      |
| `SchemaValidationException`  | `AccessorException`      | `assert()` when data fails the schema     |
| `PathNotFoundException`      | `AccessorException`      | `getOrFail()` on missing path             |
| `ReadonlyViolationException` | `AccessorException`      | Write on readonly accessor                |
| `UnsupportedTypeException`   | `AccessorException`      | Unknown accessor class in `make()`        |
| `ParserException`            | `AccessorException`      | Internal parser errors                    |

## Advanced usage

### Strict mode

```typescript
// Disable all security validation for trusted input
const accessor = Inline.withStrictMode(false).fromJson(trustedPayload);
```

> **Warning:** Disabling strict mode skips **all** validation. Only use with application-controlled input.

### Path cache

```typescript
// Implement PathCacheInterface for repeated lookups
const cacheMap = new Map();
const cache: PathCacheInterface = {
    get: (path) => cacheMap.get(path) ?? null,
    set: (path, segments) => {
        cacheMap.set(path, segments);
    },
    has: (path) => cacheMap.has(path),
    clear: () => {
        cacheMap.clear();
        return cache;
    },
};

const accessor = Inline.withPathCache(cache).fromJson(data);
accessor.get('deeply.nested.path'); // parses path
accessor.get('deeply.nested.path'); // cache hit
```

### Custom format integration

```typescript
// Implement ParseIntegrationInterface for custom formats
const csvIntegration: ParseIntegrationInterface = {
    assertFormat: (raw: unknown) => typeof raw === 'string' && raw.includes(','),
    parse: (raw: unknown) => {
        // Parse CSV to object
        return parsed;
    },
};

const accessor = Inline.withParserIntegration(csvIntegration).fromAny(csvString);
```

## API reference

### `Inline` facade

#### Static factory methods

| Method                        | Input                                    | Returns              |
| ----------------------------- | ---------------------------------------- | -------------------- |
| `fromArray(data)`             | `Record<string, unknown>` or `unknown[]` | `ArrayAccessor`      |
| `fromObject(data)`            | `object`                                 | `ObjectAccessor`     |
| `fromJson(data)`              | JSON `string`                            | `JsonAccessor`       |
| `fromXml(data)`               | XML `string`                             | `XmlAccessor`        |
| `fromYaml(data)`              | YAML `string`                            | `YamlAccessor`       |
| `fromToml(data)`              | TOML `string`                            | `TomlAccessor`       |
| `fromIni(data)`               | INI `string`                             | `IniAccessor`        |
| `fromEnv(data)`               | dotenv `string`                          | `EnvAccessor`        |
| `fromNdjson(data)`            | NDJSON `string`                          | `NdjsonAccessor`     |
| `fromCsv(data)`               | CSV `string`                             | `CsvAccessor`        |
| `fromTsv(data)`               | TSV `string`                             | `TsvAccessor`        |
| `fromAny(data, integration?)` | `unknown`                                | `AnyAccessor`        |
| `from(typeFormat, data)`      | `TypeFormat` enum                        | `AccessorsInterface` |
| `make(AccessorClass, data)`   | Accessor constructor                     | `AbstractAccessor`   |

#### Accessor read methods

| Method                      | Returns                                 |
| --------------------------- | --------------------------------------- |
| `get(path, default?)`       | Value at path, or default               |
| `getOrFail(path)`           | Value or throws `PathNotFoundException` |
| `getAt(segments, default?)` | Value at key segments                   |
| `has(path)`                 | `boolean`                               |
| `hasAt(segments)`           | `boolean`                               |
| `getMany(paths)`            | `Record<string, unknown>`               |
| `all()`                     | `Record<string, unknown>`               |
| `toJson(pretty?)`           | `string`                                |
| `count(path?)`              | `number`                                |
| `keys(path?)`               | `string[]`                              |
| `getRaw()`                  | `unknown`                               |

#### Accessor write methods (immutable)

| Method                   | Description            |
| ------------------------ | ---------------------- |
| `set(path, value)`       | Set at path            |
| `setAt(segments, value)` | Set at key segments    |
| `remove(path)`           | Remove at path         |
| `removeAt(segments)`     | Remove at key segments |
| `merge(path, value)`     | Deep-merge at path     |
| `mergeAll(value)`        | Deep-merge at root     |

#### Modifier methods

| Method            | Description                |
| ----------------- | -------------------------- |
| `readonly(flag?)` | Block all writes           |
| `strict(flag?)`   | Toggle security validation |

#### TypeFormat enum

`Array` · `Object` · `Json` · `Xml` · `Yaml` · `Ini` · `Env` · `Ndjson` · `Any`

## Exports

The package uses named exports only (no default exports). All public types are available from the main entry point:

```typescript
import {
    Inline,
    TypeFormat,
    SecurityGuard,
    SecurityParser,
    // Accessors
    AbstractAccessor,
    ArrayAccessor,
    ObjectAccessor,
    JsonAccessor,
    XmlAccessor,
    YamlAccessor,
    TomlAccessor,
    IniAccessor,
    EnvAccessor,
    NdjsonAccessor,
    CsvAccessor,
    TsvAccessor,
    AnyAccessor,
    // Schema validation
    SchemaResult,
    // Exceptions
    AccessorException,
    SecurityException,
    InvalidFormatException,
    YamlParseException,
    TomlParseException,
    CsvParseException,
    SchemaValidationException,
    ParserException,
    PathNotFoundException,
    ReadonlyViolationException,
    UnsupportedTypeException,
} from '@safeaccess/inline';

// Contracts (type-only imports)
import type {
    AccessorsInterface,
    ReadableAccessorsInterface,
    WritableAccessorsInterface,
    FactoryAccessorsInterface,
    SecurityGuardInterface,
    SecurityParserInterface,
    PathCacheInterface,
    ParseIntegrationInterface,
} from '@safeaccess/inline';
```

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for development setup, commit conventions, and pull request guidelines.

## License

[MIT](LICENSE) © Felipe Sauer
