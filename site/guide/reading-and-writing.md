# Reading and writing

Every accessor has the same methods, whatever format it was loaded from. The examples use:

```json
{ "a": { "b": 1, "c": 2 } }
```

## Reading

::: code-group

```php [PHP]
$accessor = Inline::fromJson('{"a": {"b": 1, "c": 2}}');

$accessor->get('a.b');                   // 1
$accessor->get('a.missing', 'default');  // 'default'
$accessor->getOrFail('a.b');             // 1, throws PathNotFoundException when missing
$accessor->has('a.b');                   // true
$accessor->all();                        // ['a' => ['b' => 1, 'c' => 2]]
$accessor->count();                      // 1, keys at the root
$accessor->count('a');                   // 2, keys under 'a'
$accessor->keys('a');                    // ['b', 'c']
$accessor->getMany(['a.b' => null, 'a.x' => 'fallback']); // ['a.b' => 1, 'a.x' => 'fallback']
$accessor->getRaw();                     // the original JSON string
$accessor->toJson();                     // '{"a":{"b":1,"c":2}}'
$accessor->toJson(true);                 // the same, indented with 4 spaces
```

```ts [TypeScript]
const accessor = Inline.fromJson('{"a": {"b": 1, "c": 2}}');

accessor.get('a.b'); // 1
accessor.get('a.missing', 'default'); // 'default'
accessor.getOrFail('a.b'); // 1, throws PathNotFoundException when missing
accessor.has('a.b'); // true
accessor.all(); // { a: { b: 1, c: 2 } }
accessor.count(); // 1, keys at the root
accessor.count('a'); // 2, keys under 'a'
accessor.keys('a'); // ['b', 'c']
accessor.getMany({ 'a.b': null, 'a.x': 'fallback' }); // { 'a.b': 1, 'a.x': 'fallback' }
accessor.getRaw(); // the original JSON string
accessor.toJson(); // '{"a":{"b":1,"c":2}}'
accessor.toJson(true); // the same, indented with 4 spaces
```

:::

`getMany()` takes a map of path to default value and returns a map of path to result.

`toJson()` writes the data as JSON whatever format it was loaded from, so a YAML or XML accessor can be sent as JSON. Both runtimes give the same text: slashes and non-ASCII characters are written as they are, and empty data gives `{}`. In PHP it throws a `JsonException` when the data holds a value JSON can't represent.

## Writing

`set()`, `remove()`, `merge()` and `mergeAll()` return a new accessor. The one you called them on never changes, so it is safe to share.

::: code-group

```php [PHP]
$updated = $accessor
    ->set('a.d', 3)
    ->remove('a.c')
    ->merge('a', ['e' => 4])
    ->mergeAll(['f' => 5]);

$updated->all();   // ['a' => ['b' => 1, 'd' => 3, 'e' => 4], 'f' => 5]
$accessor->all();  // ['a' => ['b' => 1, 'c' => 2]], unchanged
```

```ts [TypeScript]
const updated = accessor.set('a.d', 3).remove('a.c').merge('a', { e: 4 }).mergeAll({ f: 5 });

updated.all(); // { a: { b: 1, d: 3, e: 4 }, f: 5 }
accessor.all(); // { a: { b: 1, c: 2 } }, unchanged
```

:::

| Method                   | Does                                   |
| ------------------------ | -------------------------------------- |
| `set(path, value)`       | sets the value, creating parents       |
| `remove(path)`           | removes the key                        |
| `merge(path, value)`     | deep-merges `value` into the path      |
| `mergeAll(value)`        | deep-merges `value` into the root      |
| `setAt(segments, value)` | `set()` with the path already split    |
| `removeAt(segments)`     | `remove()` with the path already split |

Writes go through the same forbidden-key check as loading, so `set('__proto__.x', 1)` throws a `SecurityException`.

## Read-only accessors

`readonly()` returns an accessor that refuses every write with a `ReadonlyViolationException`. Reads work as usual.

::: code-group

```php [PHP]
$readonly = $accessor->readonly();
$readonly->get('a.b');      // 1
$readonly->set('a.b', 99);  // throws ReadonlyViolationException
```

```ts [TypeScript]
const readonly = accessor.readonly();
readonly.get('a.b'); // 1
readonly.set('a.b', 99); // throws ReadonlyViolationException
```

:::

Pass `false` to get a writable accessor back: `readonly(false)`.
