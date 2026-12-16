# Contributing

Contributions are welcome. This document describes how to set up, develop, and submit changes.

## Prerequisites

- PHP 8.2+
- [Composer](https://getcomposer.org/)
- Node.js 22+
- npm 10+ (bundled with Node 22)

## Quick Start

```bash
git clone https://github.com/felipesauer/safeaccess-inline.git
cd safeaccess-inline
```

## PHP Development

Development happens in `packages/php/composer.json`. The `composer.json` at the repository root is what Packagist installs from:
when you change `name`, `require`, `suggest` or the autoload paths there, change the root file the same way
(`php .github/scripts/check-root-composer.php` fails when they differ). The archive that `composer require` downloads holds only
`composer.json`, `LICENSE`, `README.md` and `packages/php/` sources, selected by the `export-ignore` lines in `.gitattributes`.

```bash
cd packages/php
composer install
```

Run the full test suite with [Pest](https://pestphp.com/):

```bash
composer test
```

## JavaScript / TypeScript Development

Install all workspace dependencies from the repo root:

```bash
npm install
```

Work in the `packages/js` workspace:

```bash
cd packages/js
```

Available scripts:

| Script                  | Purpose                                     |
| ----------------------- | ------------------------------------------- |
| `npm run build`         | Compile TypeScript                          |
| `npm test`              | Run tests                                   |
| `npm run test:coverage` | Run tests with a coverage report            |
| `npm run test:mutation` | Run Stryker mutation testing                |
| `npm run test:parity`   | Run the PHP/TypeScript cross-parity vectors |
| `npm run typecheck`     | Type-check without emit                     |
| `npm run lint`          | Run ESLint                                  |

PHP has the matching set, run from `packages/php`:

| Script                   | Purpose                                     |
| ------------------------ | ------------------------------------------- |
| `composer test`          | Run tests with strict 100% coverage         |
| `composer test:coverage` | Same, forcing pcov on                       |
| `composer test:mutation` | Run Infection mutation testing              |
| `composer test:parity`   | Run the PHP/TypeScript cross-parity vectors |
| `composer analyse`       | Run PHPStan                                 |
| `composer format`        | Apply php-cs-fixer                          |

## Documentation site

The site at <https://felipesauer.github.io/safeaccess-inline/> is built with
VitePress from `site/` and deployed by `.github/workflows/docs.yml` on every
push to `main` that touches it. Run these from the repository root:

| Script                 | Purpose                                             |
| ---------------------- | --------------------------------------------------- |
| `npm run docs:dev`     | Serve the site locally with hot reload              |
| `npm run docs:build`   | Build the site, plus `llms.txt` and `llms-full.txt` |
| `npm run docs:preview` | Serve the last build                                |

The playground page runs the library from `packages/js/src`, so it always
shows the behaviour of the current commit. When you add a page, list it in the
sidebar in `site/.vitepress/config.mts` and in `site/scripts/llms.mjs`; the
build fails if a page is missing from the latter.

## A note on TypeScript 7

`typescript@7` is the compiler rewritten in Go. The npm package is now a
wrapper around a native binary: `tsc` behaves as before, but the default
entrypoint exports only `{ version, versionMajorMinor }` — the programmatic
API moved to `typescript/unstable/*`.

Nothing in `src/` uses that API, so builds and tests are unaffected. Tooling
that reads it is not: Stryker's sandbox calls `ts.parseConfigFileTextToJson`
and crashes. That is why `packages/js/stryker.config.json` sets

```json
"tsconfigFile": "tsconfig.stryker-none.json"
```

to a path that does not exist — it makes Stryker skip the tsconfig rewrite it
only needs for `extends` / `references` pointing outside the sandbox, which
this project does not use. **Remove that line once Stryker supports
TypeScript 7.**

## Commit Messages

This repo enforces [Conventional Commits](https://www.conventionalcommits.org/) with commitlint. Every commit must include a scope from the allowed list:

```
<type>(<scope>): <description>
```

Allowed scopes: `js`, `php`, `docs`, `ci`, `deps`

Examples:

```
feat(php): implement safe_access() function
fix(js): handle null root object
docs: update quickstart commands
ci: add matrix build for PHP 8.3
deps: bump eslint to v10
```

The local `commit-msg` hook checks each commit, but merges are squash-only: the **pull request title**
is what lands on `main`. A CI check runs commitlint on the title, so it must follow the same format. PRs opened by
Dependabot and release-please are skipped.

## Pull Request Workflow

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/my-feature`
3. Make your changes
4. Ensure all tests pass
5. Open a Pull Request against `main`

## Security

For security issues, please follow our [Security Policy](SECURITY.md).
