# Getting started

Safe Access Inline reads nested data that comes from outside your application, such as API responses, uploaded files, webhooks or third-party config, and checks it for known attacks before your code touches it.

It ships as two packages with the same public API:

| Package                                                                  | Language         | Requirements                                                  |
| ------------------------------------------------------------------------ | ---------------- | ------------------------------------------------------------- |
| [`safeaccess/inline`](https://packagist.org/packages/safeaccess/inline)  | PHP              | PHP 8.2+ with the `json`, `simplexml` and `libxml` extensions |
| [`@safeaccess/inline`](https://www.npmjs.com/package/@safeaccess/inline) | TypeScript (ESM) | Node.js 22+                                                   |

Neither package has production dependencies. In PHP, the optional `ext-yaml` extension makes YAML parsing faster; without it a built-in parser is used.

## Install

::: code-group

```bash [PHP]
composer require safeaccess/inline
```

```bash [npm]
npm install @safeaccess/inline
```

:::

## Your first read

Pick a factory for the format you have, then read with a path:

::: code-group

```php [PHP]
use SafeAccess\Inline\Inline;

$accessor = Inline::fromJson('{"user": {"name": "Alice", "age": 30}}');

$accessor->get('user.name');          // 'Alice'
$accessor->get('user.email', 'N/A');  // 'N/A', the default when the path is missing
$accessor->has('user.age');           // true
$accessor->getOrFail('user.name');    // 'Alice', throws if the path is missing
```

```ts [TypeScript]
import { Inline } from '@safeaccess/inline';

const accessor = Inline.fromJson('{"user": {"name": "Alice", "age": 30}}');

accessor.get('user.name'); // 'Alice'
accessor.get('user.email', 'N/A'); // 'N/A', the default when the path is missing
accessor.has('user.age'); // true
accessor.getOrFail('user.name'); // 'Alice', throws if the path is missing
```

:::

The security checks ran while the JSON was loaded. If it had contained a key like `__proto__`, or had been larger or deeper than the limits, `fromJson()` would have thrown a `SecurityException` instead.

## Your first write

Writes never change the accessor you call them on. They return a new one:

::: code-group

```php [PHP]
$updated = $accessor->set('user.email', 'alice@example.com');

$updated->get('user.email');   // 'alice@example.com'
$accessor->has('user.email');  // false, the original is unchanged
```

```ts [TypeScript]
const updated = accessor.set('user.email', 'alice@example.com');

updated.get('user.email'); // 'alice@example.com'
accessor.has('user.email'); // false, the original is unchanged
```

:::

## When to use it, and when not to

Use it when the data comes from outside your application and you need both safe parsing and convenient access.

When the data is already trusted and internal, PHP's `??` or JavaScript's `?.` are simpler. This library is for the case where you cannot trust the source.

## Next steps

- [Supported formats](./formats): every factory, with what it accepts and returns.
- [PathQuery](./path-query): wildcards, filters, slices and projections.
- [Security](./security): what is blocked and how to tune the limits.
- [Playground](/playground): paste any document and query it in the browser.
