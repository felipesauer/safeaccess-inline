# API reference

The PHP and TypeScript packages expose the same API. Where the types differ, both are shown.

## The `Inline` facade

### Factories

| Method                        | Input                                    | Returns              |
| ----------------------------- | ---------------------------------------- | -------------------- |
| `fromJson(data)`              | JSON string                              | `JsonAccessor`       |
| `fromYaml(data)`              | YAML string                              | `YamlAccessor`       |
| `fromToml(data)`              | TOML string                              | `TomlAccessor`       |
| `fromXml(data)`               | XML string, or `SimpleXMLElement` in PHP | `XmlAccessor`        |
| `fromIni(data)`               | INI string                               | `IniAccessor`        |
| `fromEnv(data)`               | dotenv string                            | `EnvAccessor`        |
| `fromNdjson(data)`            | NDJSON string                            | `NdjsonAccessor`     |
| `fromCsv(data)`               | CSV string                               | `CsvAccessor`        |
| `fromTsv(data)`               | TSV string                               | `TsvAccessor`        |
| `fromArray(data)`             | array, or plain object in TypeScript     | `ArrayAccessor`      |
| `fromObject(data)`            | object                                   | `ObjectAccessor`     |
| `fromAny(data, integration?)` | anything an integration parses           | `AnyAccessor`        |
| `from(typeFormat, data)`      | a `TypeFormat` case and its input        | `AccessorsInterface` |
| `make(accessorClass, data)`   | an accessor class and its input          | that accessor        |

### Builders

Each returns a configured `Inline` instance with the same factories.

| Method                               | Takes                       |
| ------------------------------------ | --------------------------- |
| `withSecurityGuard(guard)`           | `SecurityGuardInterface`    |
| `withSecurityParser(parser)`         | `SecurityParserInterface`   |
| `withPathCache(cache)`               | `PathCacheInterface`        |
| `withParserIntegration(integration)` | `ParseIntegrationInterface` |
| `withStrictMode(strict)`             | `bool` / `boolean`          |

## Accessor methods

### Reading

| Method                      | Returns                                              |
| --------------------------- | ---------------------------------------------------- |
| `get(path, default?)`       | the value, or `default` (`null` when not given)      |
| `getOrFail(path)`           | the value, or throws `PathNotFoundException`         |
| `getAt(segments, default?)` | like `get()`, with the path already split            |
| `has(path)`                 | whether the path exists                              |
| `hasAt(segments)`           | like `has()`, with the path already split            |
| `getMany(paths)`            | a map of path to value; `paths` maps path to default |
| `all()`                     | all the parsed data                                  |
| `count(path?)`              | the number of keys at the path, or at the root       |
| `keys(path?)`               | the keys at the path, or at the root                 |
| `getRaw()`                  | the original input                                   |
| `toJson(pretty?)`           | the data as a JSON string, indented when `pretty`    |

### Writing

All of them return a new accessor and leave the original unchanged.

| Method                   | Does                                 |
| ------------------------ | ------------------------------------ |
| `set(path, value)`       | sets the value                       |
| `setAt(segments, value)` | sets, with the path already split    |
| `remove(path)`           | removes the key                      |
| `removeAt(segments)`     | removes, with the path already split |
| `merge(path, value)`     | deep-merges at the path              |
| `mergeAll(value)`        | deep-merges at the root              |

### Validation

| Method             | Returns                                                     |
| ------------------ | ----------------------------------------------------------- |
| `validate(schema)` | `SchemaResult`; never throws for bad data                   |
| `assert(schema)`   | the accessor when valid; throws `SchemaValidationException` |

`SchemaResult` has `isValid()`, `errors()` and `errorsByPath()` in PHP, and `valid`, `errors` and `errorsByPath()` in TypeScript. See [Schema validation](/guide/schema).

### Modifiers

| Method            | Returns a new accessor that                         |
| ----------------- | --------------------------------------------------- |
| `readonly(flag?)` | refuses writes (`true` by default)                  |
| `strict(flag?)`   | runs the security checks or not (`true` by default) |

## `TypeFormat`

`Array`, `Object`, `Json`, `Xml`, `Yaml`, `Toml`, `Ini`, `Env`, `Ndjson`, `Csv`, `Tsv`, `Any`. A PHP enum in `SafeAccess\Inline\Enums`; a `const` object in TypeScript.

## Security classes

| Class            | PHP constructor                                                                                        | TypeScript constructor                      |
| ---------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| `SecurityGuard`  | `(int $maxDepth = 512, array $extraForbiddenKeys = [])`                                                | `(maxDepth = 512, extraForbiddenKeys = [])` |
| `SecurityParser` | named arguments: `maxDepth`, `maxPayloadBytes`, `maxKeys`, `maxCountRecursiveDepth`, `maxResolveDepth` | one options object with the same names      |

See [Security](/guide/security) for the defaults.

## Namespaces and imports

::: code-group

```php [PHP]
use SafeAccess\Inline\Inline;
use SafeAccess\Inline\Enums\TypeFormat;
use SafeAccess\Inline\Security\SecurityGuard;
use SafeAccess\Inline\Security\SecurityParser;
use SafeAccess\Inline\Contracts\PathCacheInterface;
use SafeAccess\Inline\Contracts\ParseIntegrationInterface;
use SafeAccess\Inline\Exceptions\AccessorException;
```

```ts [TypeScript]
import {
    Inline,
    TypeFormat,
    SecurityGuard,
    SecurityParser,
    AccessorException,
    type PathCacheInterface,
    type ParseIntegrationInterface,
} from '@safeaccess/inline';
```

:::
