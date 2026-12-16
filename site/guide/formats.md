# Supported formats

Each format has its own factory on the `Inline` facade. Every factory parses the input and runs the [security checks](./security) before it returns an accessor, and every accessor has the same read and write methods.

| Factory              | Input                                                                       | Values come back as                         |
| -------------------- | --------------------------------------------------------------------------- | ------------------------------------------- |
| `fromJson()`         | JSON string                                                                 | JSON types                                  |
| `fromYaml()`         | YAML string                                                                 | YAML scalars, maps and lists                |
| `fromToml()`         | TOML string                                                                 | integers, floats, booleans, strings         |
| `fromXml()`          | XML string, or a `SimpleXMLElement` in PHP                                  | strings                                     |
| `fromIni()`          | INI string                                                                  | numbers and booleans detected, else strings |
| `fromEnv()`          | dotenv string                                                               | strings                                     |
| `fromNdjson()`       | newline-delimited JSON                                                      | one record per line, indexed from `0`       |
| `fromCsv()`          | CSV with a header row                                                       | one record per row, all values strings      |
| `fromTsv()`          | TSV with a header row                                                       | one record per row, all values strings      |
| `fromArray()`        | PHP array, or a plain object or array in TypeScript                         | as given                                    |
| `fromObject()`       | object                                                                      | as given                                    |
| `fromAny()`          | anything a [parser integration](./configuration#custom-formats) understands | as the integration returns                  |
| `from(format, data)` | any of the above, picked by `TypeFormat`                                    |                                             |

## JSON

::: code-group

```php [PHP]
$accessor = Inline::fromJson('{"users": [{"name": "Alice"}, {"name": "Bob"}]}');
$accessor->get('users.0.name'); // 'Alice'
```

```ts [TypeScript]
const accessor = Inline.fromJson('{"users": [{"name": "Alice"}, {"name": "Bob"}]}');
accessor.get('users.0.name'); // 'Alice'
```

:::

## YAML

A built-in parser that supports maps, lists and scalars. Anchors (`&`), aliases (`*`), merge keys (`<<`) and tags (`!` and `!!`) are rejected with a `YamlParseException`, because they are the usual vehicle for "billion laughs" style attacks.

::: code-group

```php [PHP]
$accessor = Inline::fromYaml(<<<YAML
database:
  host: localhost
  port: 5432
YAML);

$accessor->get('database.port'); // 5432
```

```ts [TypeScript]
const accessor = Inline.fromYaml(`database:
  host: localhost
  port: 5432`);

accessor.get('database.port'); // 5432
```

:::

## TOML

Supports tables, arrays of tables, dotted keys, inline arrays and tables, and integer, float, boolean and string values. Datetimes are kept as strings. Duplicate keys and redefined tables are rejected with a `TomlParseException`.

::: code-group

```php [PHP]
$accessor = Inline::fromToml(<<<TOML
[database]
host = "localhost"

[[servers]]
name = "alpha"

[[servers]]
name = "beta"
TOML);

$accessor->get('servers.1.name'); // 'beta'
```

```ts [TypeScript]
const accessor = Inline.fromToml(`[database]
host = "localhost"

[[servers]]
name = "alpha"

[[servers]]
name = "beta"`);

accessor.get('servers.1.name'); // 'beta'
```

:::

## XML

The root element is unwrapped, element text comes back as strings, and repeated sibling elements become a list. Any `<!DOCTYPE` is rejected with a `SecurityException`, which rules out XXE attacks.

::: code-group

```php [PHP]
$accessor = Inline::fromXml('<config><database><port>5432</port></database></config>');
$accessor->get('database.port'); // '5432'

// A SimpleXMLElement works too
$accessor = Inline::fromXml(simplexml_load_string($xml));
```

```ts [TypeScript]
const accessor = Inline.fromXml('<config><database><port>5432</port></database></config>');
accessor.get('database.port'); // '5432'

Inline.fromXml('<r><i>1</i><i>2</i></r>').get('i'); // ['1', '2']
```

:::

Entities such as `&amp;` and `&#169;` are decoded, and CDATA sections come back as plain text. Attributes sit under an `@attributes` key, the same in both runtimes:

::: code-group

```php [PHP]
Inline::fromXml('<r><item id="1"/><item id="2"/></r>')->get('item.0.@attributes.id'); // '1'
```

```ts [TypeScript]
Inline.fromXml('<r><item id="1"/><item id="2"/></r>').get('item.0.@attributes.id'); // '1'
```

:::

When an element has both text and attributes, only the text is kept.

## INI

Sections become nested keys. Keys outside any section stay at the root. Numeric and boolean values are converted. Lines starting with `;` or `#` are comments, and so is anything after ` ;` on a value line. Repeating `key[]=` builds a list.

::: code-group

```php [PHP]
$accessor = Inline::fromIni("debug=true\n[database]\nhost=localhost\nport=5432");
$accessor->get('database.port'); // 5432
$accessor->get('debug');         // true

Inline::fromIni("[app]\nhosts[]=a\nhosts[]=b")->get('app.hosts'); // ['a', 'b']
```

```ts [TypeScript]
const accessor = Inline.fromIni('debug=true\n[database]\nhost=localhost\nport=5432');
accessor.get('database.port'); // 5432
accessor.get('debug'); // true

Inline.fromIni('[app]\nhosts[]=a\nhosts[]=b').get('app.hosts'); // ['a', 'b']
```

:::

## ENV (dotenv)

One `KEY=value` per line. Lines starting with `#` are comments, and so is anything after ` #` in a value that has no quotes. An `export ` prefix is ignored, and surrounding quotes are removed. Every value is a string, because dotenv has no types.

::: code-group

```php [PHP]
$accessor = Inline::fromEnv("export APP_NAME=\"My App\"\nAPP_DEBUG=true # local only");
$accessor->get('APP_NAME');  // 'My App'
$accessor->get('APP_DEBUG'); // 'true'
```

```ts [TypeScript]
const accessor = Inline.fromEnv('export APP_NAME="My App"\nAPP_DEBUG=true # local only');
accessor.get('APP_NAME'); // 'My App'
accessor.get('APP_DEBUG'); // 'true'
```

:::

## NDJSON

Each line is parsed as its own JSON document and indexed from `0` by position. Blank lines are skipped, and the security checks run on every line.

::: code-group

```php [PHP]
$accessor = Inline::fromNdjson("{\"id\":1,\"name\":\"Alice\"}\n{\"id\":2,\"name\":\"Bob\"}");
$accessor->get('1.name'); // 'Bob'
```

```ts [TypeScript]
const accessor = Inline.fromNdjson('{"id":1,"name":"Alice"}\n{"id":2,"name":"Bob"}');
accessor.get('1.name'); // 'Bob'
```

:::

## CSV and TSV

The first row is the header. Every other row becomes a record indexed from `0` and keyed by the header columns.

- All values are strings, so `007` stays `'007'`.
- Quoted fields may contain the delimiter, escaped quotes (`""`) and line breaks.
- Duplicate header columns, rows with a different number of fields and unterminated quotes are rejected with a `CsvParseException`.
- Header columns go through the forbidden-key check like any other key.

::: code-group

```php [PHP]
$accessor = Inline::fromCsv("name,age\n\"Smith, J\",007\nBob,25");
$accessor->get('0.name'); // 'Smith, J'
$accessor->get('0.age');  // '007'

Inline::fromTsv("name\tage\nAlice\t30")->get('0.age'); // '30'
```

```ts [TypeScript]
const accessor = Inline.fromCsv('name,age\n"Smith, J",007\nBob,25');
accessor.get('0.name'); // 'Smith, J'
accessor.get('0.age'); // '007'

Inline.fromTsv('name\tage\nAlice\t30').get('0.age'); // '30'
```

:::

## Arrays and objects

For data you already have in memory, such as a decoded request body. The security checks still run.

::: code-group

```php [PHP]
Inline::fromArray(['users' => [['name' => 'Alice']]])->get('users.0.name'); // 'Alice'
Inline::fromObject((object) ['name' => 'Alice'])->get('name');             // 'Alice'
```

```ts [TypeScript]
Inline.fromArray({ users: [{ name: 'Alice' }] }).get('users.0.name'); // 'Alice'
Inline.fromObject({ name: 'Alice' }).get('name'); // 'Alice'
```

:::

## Picking the format at runtime

`from()` takes a `TypeFormat` case and the data. The cases are `Array`, `Object`, `Json`, `Xml`, `Yaml`, `Toml`, `Ini`, `Env`, `Ndjson`, `Csv`, `Tsv` and `Any`.

::: code-group

```php [PHP]
use SafeAccess\Inline\Enums\TypeFormat;

Inline::from(TypeFormat::Yaml, 'key: value')->get('key'); // 'value'
```

```ts [TypeScript]
import { Inline, TypeFormat } from '@safeaccess/inline';

Inline.from(TypeFormat.Yaml, 'key: value').get('key'); // 'value'
```

:::

For a format that is not built in, see [Custom formats](./configuration#custom-formats).
