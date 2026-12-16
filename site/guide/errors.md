# Errors

Every exception the library throws extends `AccessorException`, so one `catch` covers all of them. Catch the more specific ones first when you want to react differently.

| Exception                    | Extends                                          | Thrown when                                                                    |
| ---------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------ |
| `AccessorException`          | `RuntimeException` in PHP, `Error` in TypeScript | the root, also thrown for a malformed schema rule                              |
| `SecurityException`          | `AccessorException`                              | a forbidden key, a payload that is too large, a limit exceeded, an XML DOCTYPE |
| `InvalidFormatException`     | `AccessorException`                              | malformed input, such as invalid JSON                                          |
| `YamlParseException`         | `InvalidFormatException`                         | unsupported or malformed YAML                                                  |
| `TomlParseException`         | `InvalidFormatException`                         | malformed TOML, duplicate keys or redefined tables                             |
| `CsvParseException`          | `InvalidFormatException`                         | malformed CSV or TSV, duplicate columns or ragged rows                         |
| `SchemaValidationException`  | `AccessorException`                              | `assert()` on data that fails the schema                                       |
| `PathNotFoundException`      | `AccessorException`                              | `getOrFail()` on a missing path                                                |
| `ReadonlyViolationException` | `AccessorException`                              | a write on a read-only accessor                                                |
| `UnsupportedTypeException`   | `AccessorException`                              | `make()` with a class that is not an accessor                                  |
| `ParserException`            | `AccessorException`                              | reserved for parser-level errors in custom integrations                        |

::: code-group

```php [PHP]
use SafeAccess\Inline\Inline;
use SafeAccess\Inline\Exceptions\AccessorException;
use SafeAccess\Inline\Exceptions\InvalidFormatException;
use SafeAccess\Inline\Exceptions\PathNotFoundException;
use SafeAccess\Inline\Exceptions\SecurityException;

try {
    $value = Inline::fromJson($untrustedInput)->getOrFail('config.key');
} catch (SecurityException $e) {
    // hostile or oversized input
} catch (InvalidFormatException $e) {
    // the input is not valid JSON
} catch (PathNotFoundException $e) {
    // the input is fine, the key is missing
} catch (AccessorException $e) {
    // anything else from the library
}
```

```ts [TypeScript]
import {
    Inline,
    AccessorException,
    InvalidFormatException,
    PathNotFoundException,
    SecurityException,
} from '@safeaccess/inline';

try {
    const value = Inline.fromJson(untrustedInput).getOrFail('config.key');
} catch (e) {
    if (e instanceof SecurityException) {
        // hostile or oversized input
    } else if (e instanceof InvalidFormatException) {
        // the input is not valid JSON
    } else if (e instanceof PathNotFoundException) {
        // the input is fine, the key is missing
    } else if (e instanceof AccessorException) {
        // anything else from the library
    } else {
        throw e;
    }
}
```

:::

In PHP the exceptions live in `SafeAccess\Inline\Exceptions`. In TypeScript they are exported from the package root.
