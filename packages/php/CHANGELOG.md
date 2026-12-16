# Changelog

All notable changes to the `safeaccess/inline` PHP package are documented in this file.

## [0.3.0](https://github.com/felipesauer/safeaccess-inline/compare/v0.2.2...v0.3.0) (2026-12-16)


### ⚠ BREAKING CHANGES

* **js:** decode XML entities and CDATA and keep attributes like PHP ([#164](https://github.com/felipesauer/safeaccess-inline/issues/164))

### Features

* add toJson() to serialize any accessor as JSON ([#165](https://github.com/felipesauer/safeaccess-inline/issues/165)) ([737b3f0](https://github.com/felipesauer/safeaccess-inline/commit/737b3f084e9d786430ee9e89c98efac5ba67b85e))


### Bug Fixes

* honour && precedence, parentheses and ! in filter expressions ([#161](https://github.com/felipesauer/safeaccess-inline/issues/161)) ([c9b1aa7](https://github.com/felipesauer/safeaccess-inline/commit/c9b1aa79dbcf34570e8675adaa16a9be031e539f))
* **js:** build lists and maps from INI key[] lines and drop ; comments ([#163](https://github.com/felipesauer/safeaccess-inline/issues/163)) ([2e69668](https://github.com/felipesauer/safeaccess-inline/commit/2e69668d46c94ed3a54e55df2f1a38724c81538c))
* **js:** decode XML entities and CDATA and keep attributes like PHP ([#164](https://github.com/felipesauer/safeaccess-inline/issues/164)) ([3292ca2](https://github.com/felipesauer/safeaccess-inline/commit/3292ca214808b2481e061a0f0c354ff09d9e8777))
* **js:** keep lists as lists when setting, removing or merging by index ([#160](https://github.com/felipesauer/safeaccess-inline/issues/160)) ([8f9208e](https://github.com/felipesauer/safeaccess-inline/commit/8f9208ea4ceff1ab2c0b0f3cf7e86fdf30ae5c73))
* read export lines and inline comments in dotenv input ([#162](https://github.com/felipesauer/safeaccess-inline/issues/162)) ([a6c56c7](https://github.com/felipesauer/safeaccess-inline/commit/a6c56c7a3e693177a498b8b3210ecce86b9446a7))

## [0.2.2](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.2.1...php-v0.2.2) (2026-08-27)


### Bug Fixes

* stop publishing tests and tooling config in the packages ([#123](https://github.com/felipesauer/safeaccess-inline/issues/123)) ([b5a0313](https://github.com/felipesauer/safeaccess-inline/commit/b5a0313ce261a522308164bf6284be68c81e50ab))

## [0.2.1](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.2.0...php-v0.2.1) (2026-07-08)


### Documentation

* add 0.2.0 highlights to package READMEs ([819cc78](https://github.com/felipesauer/safeaccess-inline/commit/819cc785643f9e1a9cf7e2c4bb56f473c87bb87c))

## [0.2.0](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.13...php-v0.2.0) (2026-07-08)


### Features

* add CSV and TSV format support to both packages ([be4f2ff](https://github.com/felipesauer/safeaccess-inline/commit/be4f2ff8a7eb935749fa2c3dbcd656fcc4550c18))
* add optional schema validation to both packages ([216babc](https://github.com/felipesauer/safeaccess-inline/commit/216babc9c59e9aad8a7acb346f4510a7bb63d831))
* add TOML format support to both packages ([9d30c4d](https://github.com/felipesauer/safeaccess-inline/commit/9d30c4ddb83f165d40da89aca4c5e5d39700152c))
* extend schema validation with constraints ([69a0eba](https://github.com/felipesauer/safeaccess-inline/commit/69a0ebaa967c260770ac22b8ecf1ca268c3e9dff))
* group schema failures by path with errorsByPath ([35a2d02](https://github.com/felipesauer/safeaccess-inline/commit/35a2d02112c2b718385df747d4d9f1bff020e21b))
* support wildcard paths in schema validation ([bf633f0](https://github.com/felipesauer/safeaccess-inline/commit/bf633f0489b71afc07c50dcd7e0c846f4ee5a15e))
* validate array items with the each constraint ([f205c6e](https://github.com/felipesauer/safeaccess-inline/commit/f205c6ef83ea7d7a523e886895c58c86ad524718))

## [0.1.13](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.12...php-v0.1.13) (2026-07-07)


### Miscellaneous Chores

* **php:** bump friendsofphp/php-cs-fixer from 3.95.4 to 3.95.8 in /packages/php in the dev-dependencies group across 1 directory ([#72](https://github.com/felipesauer/safeaccess-inline/issues/72)) ([92da307](https://github.com/felipesauer/safeaccess-inline/commit/92da3074980aa3503beee2c2a3b808bcf963cb72))
* **php:** bump the dev-dependencies group across 1 directory with 2 updates ([#82](https://github.com/felipesauer/safeaccess-inline/issues/82)) ([c21f815](https://github.com/felipesauer/safeaccess-inline/commit/c21f81589b44eef833b635b259a0310145118329))

## [0.1.12](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.11...php-v0.1.12) (2026-06-08)


### Bug Fixes

* align filter coercion and YAML flow-map parsing across PHP and JS ([#69](https://github.com/felipesauer/safeaccess-inline/issues/69)) ([9aebe64](https://github.com/felipesauer/safeaccess-inline/commit/9aebe645bd5e61adad3852d103def2406ec5365c))

## [0.1.11](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.10...php-v0.1.11) (2026-06-08)


### Miscellaneous Chores

* **php:** bump the dev-dependencies group in /packages/php with 2 updates ([#67](https://github.com/felipesauer/safeaccess-inline/issues/67)) ([2f551f4](https://github.com/felipesauer/safeaccess-inline/commit/2f551f4a5ef006257fd0023797b9fdefcc687721))

## [0.1.10](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.9...php-v0.1.10) (2026-06-03)


### Miscellaneous Chores

* **php:** bump the dev-dependencies group in /packages/php with 2 updates ([#63](https://github.com/felipesauer/safeaccess-inline/issues/63)) ([0259793](https://github.com/felipesauer/safeaccess-inline/commit/0259793a71b268e8cc31bd45848e5d78a63a3c10))

## [0.1.9](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.8...php-v0.1.9) (2026-05-19)


### Miscellaneous Chores

* **php:** bump the dev-dependencies group in /packages/php with 2 updates ([#58](https://github.com/felipesauer/safeaccess-inline/issues/58)) ([30e8aad](https://github.com/felipesauer/safeaccess-inline/commit/30e8aad6e5b19b8486a0a31316a701453ddc297a))

## [0.1.8](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.7...php-v0.1.8) (2026-05-04)


### Miscellaneous Chores

* **php:** bump phpstan/phpstan from 2.1.51 to 2.1.54 in /packages/php in the dev-dependencies group ([#50](https://github.com/felipesauer/safeaccess-inline/issues/50)) ([0dbcd37](https://github.com/felipesauer/safeaccess-inline/commit/0dbcd37f9c5cce5c1fc6285c7816dd49d04ea936))

## [0.1.7](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.6...php-v0.1.7) (2026-04-28)


### Miscellaneous Chores

* **php:** bump phpstan/phpstan from 2.1.50 to 2.1.51 in /packages/php in the dev-dependencies group ([#47](https://github.com/felipesauer/safeaccess-inline/issues/47)) ([09a591e](https://github.com/felipesauer/safeaccess-inline/commit/09a591e332fd2d700048c7c9fc907f7ab2e1dea0))

## [0.1.6](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.5...php-v0.1.6) (2026-04-21)


### Miscellaneous Chores

* **php:** bump phpstan/phpstan from 2.1.47 to 2.1.50 in /packages/php in the dev-dependencies group ([#43](https://github.com/felipesauer/safeaccess-inline/issues/43)) ([a9ac53d](https://github.com/felipesauer/safeaccess-inline/commit/a9ac53dbe33709a7cf6395b3d5fc7dc0d01da7fb))

## [0.1.5](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.4...php-v0.1.5) (2026-04-13)


### Bug Fixes

* reject hyphenated YAML anchors and aliases ([#38](https://github.com/felipesauer/safeaccess-inline/issues/38)) ([9c77879](https://github.com/felipesauer/safeaccess-inline/commit/9c778790cf95742a57dae82721dd791ff623d75d))


### Miscellaneous Chores

* **php:** bump the dev-dependencies group in /packages/php with 2 updates ([#35](https://github.com/felipesauer/safeaccess-inline/issues/35)) ([996939b](https://github.com/felipesauer/safeaccess-inline/commit/996939b49d29f14a99e0188a6872537c079becbf))

## [0.1.4](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.3...php-v0.1.4) (2026-04-12)


### Bug Fixes

* **docs:** update README files for TypeScript and PHP packages ([15b5451](https://github.com/felipesauer/safeaccess-inline/commit/15b5451ec9f23ea27aa8d5c59d9ad76e0c584f3e))

## [0.1.3](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.2...php-v0.1.3) (2026-04-09)


### Bug Fixes

* **js:** expose readonly extraForbiddenKeys on SecurityGuard for PHP parity ([2b428f6](https://github.com/felipesauer/safeaccess-inline/commit/2b428f6a1fef3607cb968ff18b52d8281158cc92))
* **php:** correct array&lt;string,mixed&gt; type annotations and NdjsonAccessor integer key coercion ([7849f89](https://github.com/felipesauer/safeaccess-inline/commit/7849f89365bd5970738105ed3be9d2b58a15cd93))

## [0.1.2](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.1...php-v0.1.2) (2026-04-08)

### Bug Fixes

- **php:** fix logo image URL and add fromAny format section in README ([8bc377f](https://github.com/felipesauer/safeaccess-inline/commit/8bc377f9344882ad31e9c22366c06d306997a0cf))

### Internal Changes

- **php:** enforce `abstract from()` on `AbstractAccessor` — all concrete accessors now required to implement `from(mixed $data): static` (extending AbstractAccessor without `from()` is a compile-time error)
- **php:** `SecurityGuard::sanitize()` delegates to new private `sanitizeRecursive()` to support integer-keyed sub-arrays inside string-keyed payloads (e.g. `{"items": [{...}]}`) without PHPStan errors

## [0.1.1](https://github.com/felipesauer/safeaccess-inline/compare/php-v0.1.0...php-v0.1.1) (2026-04-07)

### Miscellaneous Chores

- rebrand from safe-access to safeaccess ([#20](https://github.com/felipesauer/safeaccess-inline/issues/20)) ([fa14257](https://github.com/felipesauer/safeaccess-inline/commit/fa14257fb3099802695c7fc93385d35095a085db))

## 0.1.0 (2026-04-07)

### Features

- **php:** bootstrap initial release tracking ([8990f1e](https://github.com/felipesauer/safeaccess-inline/commit/8990f1ef30efc2fba2f178721a6b20818ce5b9d5))

## [0.1.0] - 2026-04-06

### Features

- Initial release.
- `Inline` facade: static factory methods `fromArray`, `fromObject`, `fromJson`, `fromXml`, `fromYaml`, `fromIni`, `fromEnv`, `fromNdjson`, `fromAny`, `from`, `make`.
- Builder pattern: `withSecurityGuard`, `withSecurityParser`, `withPathCache`, `withParserIntegration`, `withStrictMode`.
- Dot-notation read API: `get`, `getOrFail`, `getAt`, `has`, `hasAt`, `getMany`, `all`, `count`, `keys`, `getRaw`.
- Dot-notation write API: `set`, `setAt`, `remove`, `removeAt`, `merge`, `mergeAll`; honours `readonly()` mode.
- `TypeFormat` enum with 9 cases: `Array`, `Object`, `Json`, `Xml`, `Yaml`, `Ini`, `Env`, `Ndjson`, `Any`.
- `SecurityGuard` with configurable depth limit, forbidden-key list (magic methods, superglobals, stream wrappers, prototype-pollution vectors), and `sanitize()` helper.
- `SecurityParser` with configurable payload-size, key-count, structural-depth, and resolve-depth limits.
- Custom-parser extension point via `ParseIntegrationInterface` (`fromAny`, `AnyAccessor`).
- Path-result caching via `PathCacheInterface`.
- 8 typed exception classes: `AccessorException`, `InvalidFormatException`, `ParserException`, `PathNotFoundException`, `ReadonlyViolationException`, `SecurityException`, `UnsupportedTypeException`, `YamlParseException`.
