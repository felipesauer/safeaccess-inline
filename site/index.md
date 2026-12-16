---
layout: home

hero:
    name: Safe Access Inline
    text: Query untrusted data safely
    tagline: Read JSON, YAML, TOML, XML, INI, ENV, NDJSON and CSV from outside your application with security checks on by default. PHP and TypeScript with the same API and zero production dependencies.
    image:
        src: /logo.svg
        alt: Safe Access Inline
    actions:
        - theme: brand
          text: Get started
          link: /guide/getting-started
        - theme: alt
          text: Try it in the browser
          link: /playground
        - theme: alt
          text: View on GitHub
          link: https://github.com/felipesauer/safeaccess-inline

features:
    - title: Secure by default
      details: Forbidden keys, payload size, depth and key-count limits are checked on every load. XML DOCTYPE and YAML anchors are rejected before they can do harm.
      link: /guide/security
    - title: A real query language
      details: PathQuery adds wildcards, recursive descent, slices, multi-index selection, projections and filters with comparisons, functions and arithmetic.
      link: /guide/path-query
    - title: Ten input formats
      details: JSON, YAML, TOML, XML, INI, ENV, NDJSON, CSV, TSV and plain arrays or objects, plus your own formats through a parser integration.
      link: /guide/formats
    - title: Immutable writes
      details: set(), remove() and merge() return a new accessor and never change the original. A readonly accessor refuses every write.
      link: /guide/reading-and-writing
    - title: Schema validation
      details: Check the shape of the data with rules such as int|min:1|max:65535, string|email and each:(...), with wildcard paths and per-field errors.
      link: /guide/schema
    - title: One API, two languages
      details: The PHP and TypeScript packages share every method name and give the same output for the same input, checked by a shared parity suite.
---
