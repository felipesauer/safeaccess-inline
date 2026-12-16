# PathQuery

Every read method takes a path. Simple paths use dot notation, and PathQuery adds a query language on top: wildcards, recursive descent, slices, multi-selection, projections and filters. Nothing like it exists natively in PHP or JavaScript.

The examples on this page use this data:

```json
[
    { "name": "Alice", "age": 25, "role": "admin", "tags": ["a", "b"] },
    { "name": "Bob", "age": 17, "role": "user", "tags": ["c"] },
    { "name": "Carol", "age": 30, "role": "admin" }
]
```

## Dot notation

| Syntax            | Example            | Result                                      |
| ----------------- | ------------------ | ------------------------------------------- |
| `key.key`         | `user.name`        | nested key                                  |
| `key.0`           | `0.name`           | `'Alice'`, a list index                     |
| `key\.with\.dots` | `config\.db\.host` | a key that contains dots                    |
| `$` or `$.path`   | `$[0].name`        | `'Alice'`, the optional `$` root is ignored |

A missing path returns the default you pass to `get()`, or `null`.

## Selecting several values

These return a list.

| Syntax        | Example             | Result                         |
| ------------- | ------------------- | ------------------------------ |
| `[0]`         | `[1].name`          | `'Bob'`                        |
| `*` or `[*]`  | `*.name`            | `['Alice', 'Bob', 'Carol']`    |
| `..key`       | `..name`            | every `name` at any depth      |
| `..['a','b']` | `..['name','age']`  | every `name`, then every `age` |
| `[0,2]`       | `[0,2].name`        | `['Alice', 'Carol']`           |
| `['a','b']`   | `[0]['name','age']` | `['Alice', 25]`                |
| `[0:2]`       | `[0:2]`             | items 0 and 1                  |
| `[::2]`       | `[::2]`             | every second item              |
| `[::-1]`      | `[::-1]`            | the list reversed              |

Slices follow the `[start:end:step]` convention, with `end` excluded.

## Projections

A projection picks fields from an object and can rename them:

| Syntax          | Example           | Result                                                    |
| --------------- | ----------------- | --------------------------------------------------------- |
| `.{a, b}`       | `[0].{name, age}` | `{ name: 'Alice', age: 25 }`                              |
| `.{alias: src}` | `[0].{who: name}` | `{ who: 'Alice' }`                                        |
| after `*`       | `*.{name}`        | `[{ name: 'Alice' }, { name: 'Bob' }, { name: 'Carol' }]` |

## Filters

`[?expression]` keeps the items for which the expression is true. A path can continue after the filter.

::: code-group

```php [PHP]
$data->get('[?age>18].name');                       // ['Alice', 'Carol']
$data->get("[?age>18 && role=='admin'].name");      // ['Alice', 'Carol']
$data->get("[?name!='Bob'].name");                  // ['Alice', 'Carol']
```

```ts [TypeScript]
data.get('[?age>18].name'); // ['Alice', 'Carol']
data.get('[?age>18 && role=="admin"].name'); // ['Alice', 'Carol']
data.get('[?name!="Bob"].name'); // ['Alice', 'Carol']
```

:::

Strings can use single or double quotes.

### Operators

| Kind       | Operators                        |
| ---------- | -------------------------------- |
| Comparison | `==`, `!=`, `>`, `<`, `>=`, `<=` |
| Logical    | `&&`, `\|\|`, `!`, `( )`         |
| Arithmetic | `+`, `-`, `*`, `/`               |

`&&` binds tighter than `||`, so `a || b && c` reads as `a || (b && c)`. Use parentheses to group conditions another way, and `!` to negate one:

::: code-group

```php [PHP]
$data->get('[?name=="Bob" || role=="admin" && age>26].name');           // ['Bob', 'Carol']
$data->get('[?(role=="admin" || age<18) && !name=="Carol"].name');      // ['Alice', 'Bob']
$data->get('[?@.age > 20].name');                                       // ['Alice', 'Carol']
```

```ts [TypeScript]
data.get('[?name=="Bob" || role=="admin" && age>26].name'); // ['Bob', 'Carol']
data.get('[?(role=="admin" || age<18) && !name=="Carol"].name'); // ['Alice', 'Bob']
data.get('[?@.age > 20].name'); // ['Alice', 'Carol']
```

:::

A field can be written as `age` or `@.age`. A filter that can't be parsed, such as `[?foo bar > 1]`, throws an `InvalidFormatException`.

### Functions

| Function                | True when                                                | Example                       |
| ----------------------- | -------------------------------------------------------- | ----------------------------- |
| `starts_with(@.f, 'x')` | the string field starts with `x`                         | `[?starts_with(@.name, 'A')]` |
| `contains(@.f, 'x')`    | the string field contains `x`, or the list field has `x` | `[?contains(@.tags, 'c')]`    |
| `values(@.f)`           | returns the length of the list field, for comparisons    | `[?values(@.tags) > 1]`       |

`@` is the item being tested, so `@.name` is its `name` field.

### Arithmetic

Arithmetic works on fields of the item:

::: code-group

```php [PHP]
$orders = Inline::fromJson('[{"price": 10, "qty": 5}, {"price": 3, "qty": 2}]');
$orders->get('[?@.price * @.qty > 20]'); // the first order only
```

```ts [TypeScript]
const orders = Inline.fromJson('[{"price": 10, "qty": 5}, {"price": 3, "qty": 2}]');
orders.get('[?@.price * @.qty > 20]'); // the first order only
```

:::

## Paths as segments

The `*At()` methods take the path already split into keys, so a key can contain any character, dots included, without escaping:

::: code-group

```php [PHP]
$accessor->getAt(['config.db.host']);
$accessor->setAt(['config.db.host'], 'localhost');
```

```ts [TypeScript]
accessor.getAt(['config.db.host']);
accessor.setAt(['config.db.host'], 'localhost');
```

:::

Use them when keys come from user input, so a dot or bracket in the key cannot change the query.
