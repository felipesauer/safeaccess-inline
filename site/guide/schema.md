# Schema validation

The security checks protect you from hostile input. A schema checks that the data has the shape your code expects: which paths exist, what type they are and what values they may hold.

## Writing a schema

A schema maps paths to rules. A rule starts with a type and adds constraints after `|`. A trailing `?` makes the path optional.

```ts
{
    'db.host':       'string|min:1',
    'db.port':       'int|min:1|max:65535',
    'db.ssl':        'bool?',
    'status':        'string|enum:active,inactive,pending',
    'code':          'string|pattern:^[A-Z]{3}$',
    'users.*.email': 'string|email',
    'scores':        'array|min:1|each:(int|min:0)',
}
```

**Types:** `string`, `int`, `float`, `number`, `bool`, `array`, `object`, `null`, `any`.

The check runs on the parsed value. CSV, TSV, ENV and XML return strings, so a field checked as `int` fails for those formats even when it looks like a number.

**Constraints**, applied once the type matches:

| Constraint      | Applies to            | Passes when                                                        |
| --------------- | --------------------- | ------------------------------------------------------------------ |
| `min:N`         | number                | the value is at least `N`                                          |
| `min:N`         | string, array         | the length or size is at least `N`                                 |
| `max:N`         | number, string, array | the value, length or size is at most `N`                           |
| `enum:a,b,c`    | string, number        | the value is one of the options                                    |
| `pattern:REGEX` | string                | the regular expression matches (not anchored unless you anchor it) |
| `email`         | string                | it looks like an e-mail address                                    |
| `url`           | string                | it is an `http` or `https` URL                                     |
| `uuid`          | string                | it is a UUID                                                       |
| `each:(RULE)`   | array                 | every element satisfies `RULE`, which may nest                     |

**Wildcards.** A `*` in the path applies the rule to every match: `'users.*.email'` checks the e-mail of every user. An absent or empty collection matches nothing and passes, so require it separately, for example with `'users' => 'array|min:1'`.

## Checking without throwing

`validate()` never throws for bad data. It returns a result you can inspect:

::: code-group

```php [PHP]
$result = $accessor->validate([
    'db.host' => 'string|min:1',
    'db.port' => 'int|min:1|max:65535',
    'db.ssl'  => 'bool?',
]);

$result->isValid();      // true or false
$result->errors();       // list of SchemaError
$result->errorsByPath(); // ['db.port' => ['Path "db.port" ...'], ...]
```

```ts [TypeScript]
const result = accessor.validate({
    'db.host': 'string|min:1',
    'db.port': 'int|min:1|max:65535',
    'db.ssl': 'bool?',
});

result.valid; // true or false
result.errors; // SchemaError[]
result.errorsByPath(); // { 'db.port': ['Path "db.port" ...'], ... }
```

:::

Each `SchemaError` has:

| Field      | Holds                                                                       |
| ---------- | --------------------------------------------------------------------------- |
| `path`     | the failing path, with wildcard matches expanded, such as `users.*.email.1` |
| `expected` | the rule                                                                    |
| `actual`   | the type or value found, or `missing`                                       |
| `message`  | a readable sentence, such as `Path "db.port" expected string, got int.`     |

`errorsByPath()` groups the messages by path, which is handy for form errors and API responses.

## Asserting

`assert()` throws a `SchemaValidationException` when the data fails, and returns the accessor when it passes, so you can chain:

::: code-group

```php [PHP]
$host = $accessor->assert(['db.host' => 'string'])->get('db.host');
```

```ts [TypeScript]
const host = accessor.assert({ 'db.host': 'string' }).get('db.host');
```

:::

## Mistakes in the schema

A malformed rule, such as an unknown constraint, a bad `min` argument, an empty `enum` or an invalid regular expression, throws an `AccessorException` from both `validate()` and `assert()`. That is a bug in your schema, not bad data, so it is not reported as a validation error.
