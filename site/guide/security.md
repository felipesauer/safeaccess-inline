# Security

Safe Access Inline checks every input when it is loaded, before any of your code can read it. Nothing has to be switched on.

## What happens on load

```mermaid
flowchart LR
    A[Raw input] --> B{Payload size<br/>within limit?}
    B -- no --> X[SecurityException]
    B -- yes --> C[Format parser]
    C -- XML DOCTYPE,<br/>YAML anchors,<br/>TOML duplicates --> Y[Format exception]
    C --> D{Every key allowed,<br/>depth and key count<br/>within limits?}
    D -- no --> X
    D -- yes --> E[Accessor]
```

1. **Payload size.** Strings larger than `maxPayloadBytes` are refused before parsing.
2. **Format parsing.** Each parser refuses the dangerous parts of its format, listed below.
3. **Structure.** Every key is checked against the forbidden list, and the whole structure against the depth and key-count limits.

Writes (`set()`, `merge()` and the others) go through the same key check.

## Forbidden keys

Each package blocks the keys that are dangerous in its own runtime.

**PHP**

| Category            | Examples                                                                       | Why                                        |
| ------------------- | ------------------------------------------------------------------------------ | ------------------------------------------ |
| Magic methods       | `__construct`, `__destruct`, `__wakeup`, `__toString`, `__call`, `__get`, ...  | data keys must not trigger magic behaviour |
| Prototype pollution | `__proto__`, `constructor`, `prototype`                                        | prevents prototype pollution attacks       |
| Superglobals        | `GLOBALS`, `_GET`, `_POST`, `_COOKIE`, `_SERVER`, `_ENV`, `_FILES`, `_SESSION` | no access to superglobals through data     |
| Stream wrappers     | `php://input`, `php://filter`, `phar://`, `data://`, `file://`, ...            | no stream-wrapper injection                |

**TypeScript**

| Category                 | Examples                                                                       | Why                               |
| ------------------------ | ------------------------------------------------------------------------------ | --------------------------------- |
| Prototype pollution      | `__proto__`, `constructor`, `prototype`                                        | no prototype pollution            |
| Legacy prototype methods | `__defineGetter__`, `__defineSetter__`, `__lookupGetter__`, `__lookupSetter__` | no prototype tampering            |
| Property shadowing       | `hasOwnProperty`                                                               | overriding it could bypass checks |
| Node.js globals          | `__dirname`, `__filename`                                                      | no path injection                 |
| Protocols                | `javascript:`, `blob:`, `ws://`, `node:`, `file://`, `http://`, `data:`, ...   | no URI injection or XSS vectors   |

Keys that start with `__` are matched without regard to case, so `__PROTO__` is blocked too. Stream wrappers and protocols are matched by prefix.

## Format protections

| Format | Refused                                                              | Exception            |
| ------ | -------------------------------------------------------------------- | -------------------- |
| XML    | any `<!DOCTYPE`, which rules out XXE                                 | `SecurityException`  |
| YAML   | anchors (`&`), aliases (`*`), merge keys (`<<`) and tags (`!`, `!!`) | `YamlParseException` |
| TOML   | duplicate keys and redefined tables                                  | `TomlParseException` |
| CSV    | duplicate header columns and ragged rows                             | `CsvParseException`  |

## Limits

| Limit                    | Default            | What it bounds                                 |
| ------------------------ | ------------------ | ---------------------------------------------- |
| `maxPayloadBytes`        | 10 MB (10,485,760) | size of a string input                         |
| `maxKeys`                | 10,000             | total keys in the whole structure              |
| `maxDepth`               | 512                | nesting depth                                  |
| `maxResolveDepth`        | 100                | recursion when resolving paths and deep merges |
| `maxCountRecursiveDepth` | 100                | recursion when counting keys                   |

Change them with a custom `SecurityParser`:

::: code-group

```php [PHP]
use SafeAccess\Inline\Security\SecurityParser;

$accessor = Inline::withSecurityParser(new SecurityParser(maxDepth: 10, maxKeys: 500))
    ->fromJson($input);
```

```ts [TypeScript]
import { Inline, SecurityParser } from '@safeaccess/inline';

const accessor = Inline.withSecurityParser(
    new SecurityParser({ maxDepth: 10, maxKeys: 500 }),
).fromJson(input);
```

:::

## Your own forbidden keys

Add keys to the forbidden list with a custom `SecurityGuard`:

::: code-group

```php [PHP]
use SafeAccess\Inline\Security\SecurityGuard;

$guard = new SecurityGuard(extraForbiddenKeys: ['secret', 'internal_token']);
$accessor = Inline::withSecurityGuard($guard)->fromJson($input);
```

```ts [TypeScript]
import { Inline, SecurityGuard } from '@safeaccess/inline';

// The first argument is the maximum depth, 512 by default.
const guard = new SecurityGuard(512, ['secret', 'internal_token']);
const accessor = Inline.withSecurityGuard(guard).fromJson(input);
```

:::

## Turning the checks off

For input your application fully controls, `withStrictMode(false)` skips every check above: forbidden keys, payload size, depth and key count.

::: code-group

```php [PHP]
$accessor = Inline::withStrictMode(false)->fromJson($trustedPayload);
```

```ts [TypeScript]
const accessor = Inline.withStrictMode(false).fromJson(trustedPayload);
```

:::

::: danger
Only do this for data that never passed through a user, a network or a third party. With strict mode off, a `__proto__` key is accepted as data.
:::

The format protections are part of the parsers and stay on.

To report a vulnerability, see the [security policy](https://github.com/felipesauer/safeaccess-inline/blob/main/SECURITY.md).
