# Configuration

The static factories use safe defaults. To change them, start with a `with*()` method, chain the others, and finish with a factory:

::: code-group

```php [PHP]
use SafeAccess\Inline\Inline;
use SafeAccess\Inline\Security\SecurityGuard;
use SafeAccess\Inline\Security\SecurityParser;

$accessor = Inline::withSecurityGuard(new SecurityGuard(extraForbiddenKeys: ['secret']))
    ->withSecurityParser(new SecurityParser(maxDepth: 5))
    ->fromJson($untrustedInput);
```

```ts [TypeScript]
import { Inline, SecurityGuard, SecurityParser } from '@safeaccess/inline';

const accessor = Inline.withSecurityGuard(new SecurityGuard(512, ['secret']))
    .withSecurityParser(new SecurityParser({ maxDepth: 5 }))
    .fromJson(untrustedInput);
```

:::

| Method                               | Sets                                                                   |
| ------------------------------------ | ---------------------------------------------------------------------- |
| `withSecurityGuard(guard)`           | the forbidden keys, see [Security](./security#your-own-forbidden-keys) |
| `withSecurityParser(parser)`         | payload size and structural limits, see [Limits](./security#limits)    |
| `withPathCache(cache)`               | a cache for parsed paths                                               |
| `withParserIntegration(integration)` | the parser used by `fromAny()`                                         |
| `withStrictMode(false)`              | turns the security checks off, for trusted input only                  |

An accessor you already have can be switched with `strict(false)` or `strict(true)`. Like the writes, these return a new accessor.

## Path cache

When the same paths are read many times, a cache skips parsing them again. Implement `PathCacheInterface`, which has four methods: `get`, `set`, `has` and `clear`.

::: code-group

```php [PHP]
use SafeAccess\Inline\Contracts\PathCacheInterface;

final class ArrayPathCache implements PathCacheInterface
{
    private array $items = [];

    public function get(string $path): ?array { return $this->items[$path] ?? null; }
    public function set(string $path, array $segments): void { $this->items[$path] = $segments; }
    public function has(string $path): bool { return isset($this->items[$path]); }
    public function clear(): static { $this->items = []; return $this; }
}

$accessor = Inline::withPathCache(new ArrayPathCache())->fromJson($data);
$accessor->get('deeply.nested.path'); // parses the path
$accessor->get('deeply.nested.path'); // served from the cache
```

```ts [TypeScript]
import { Inline, type PathCacheInterface } from '@safeaccess/inline';

const items = new Map();
const cache: PathCacheInterface = {
    get: (path) => items.get(path) ?? null,
    set: (path, segments) => {
        items.set(path, segments);
    },
    has: (path) => items.has(path),
    clear() {
        items.clear();
        return this;
    },
};

const accessor = Inline.withPathCache(cache).fromJson(data);
```

:::

## Custom formats

`fromAny()` reads any format you can parse yourself. Implement `ParseIntegrationInterface`:

- `assertFormat(raw)` returns whether the input is in your format. When it returns false, `fromAny()` throws an `InvalidFormatException`.
- `parse(raw)` turns the input into an array (PHP) or a plain object (TypeScript).

The security checks run on what `parse()` returns, exactly as for the built-in formats.

::: code-group

```php [PHP]
use SafeAccess\Inline\Contracts\ParseIntegrationInterface;

final class QueryStringIntegration implements ParseIntegrationInterface
{
    public function assertFormat(mixed $raw): bool
    {
        return is_string($raw);
    }

    public function parse(mixed $raw): array
    {
        parse_str($raw, $result);
        return $result;
    }
}

$accessor = Inline::withParserIntegration(new QueryStringIntegration())->fromAny('a=1&b=2');
$accessor->get('b'); // '2'
```

```ts [TypeScript]
import { Inline, type ParseIntegrationInterface } from '@safeaccess/inline';

const queryString: ParseIntegrationInterface = {
    assertFormat: (raw) => typeof raw === 'string',
    parse: (raw) => Object.fromEntries(new URLSearchParams(raw as string)),
};

const accessor = Inline.withParserIntegration(queryString).fromAny('a=1&b=2');
accessor.get('b'); // '2'
```

:::

You can also pass the integration straight to `fromAny(data, integration)`.
