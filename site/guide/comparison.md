# Comparison

How Safe Access Inline differs from the usual ways of reading nested data.

| Feature                    | Safe Access Inline                      | `lodash.get`    | Laravel `data_get` | JMESPath            |
| -------------------------- | --------------------------------------- | --------------- | ------------------ | ------------------- |
| Languages                  | PHP and TypeScript                      | JavaScript      | PHP                | many                |
| Security checks            | built in, on by default                 | none            | none               | none                |
| Forbidden-key blocking     | yes                                     | no              | no                 | no                  |
| Payload size limits        | yes                                     | no              | no                 | no                  |
| Immutable writes           | yes                                     | no              | no                 | not applicable      |
| Read-only mode             | yes                                     | no              | no                 | not applicable      |
| Input formats              | 9 text formats, plus arrays and objects | objects only    | arrays only        | objects only        |
| Custom formats             | yes                                     | no              | no                 | no                  |
| Wildcards, filters, slices | yes                                     | no              | wildcards only     | yes                 |
| Schema validation          | yes                                     | no              | no                 | no                  |
| Production dependencies    | none                                    | lodash          | Laravel            | a JMESPath library  |
| Same results in PHP and JS | yes, tested                             | JavaScript only | PHP only           | depends on the port |

## When something else fits better

- **Trusted, internal data.** `??`, `?.`, `lodash.get` or `data_get` are simpler when the data never came from outside.
- **A standard query language.** If you need queries that other tools also understand, JMESPath or JSONPath implementations follow a published specification. PathQuery is its own syntax.
