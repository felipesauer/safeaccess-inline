import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitepress';
import { withMermaid } from 'vitepress-plugin-mermaid';

const repo = 'https://github.com/felipesauer/safeaccess-inline';

export default withMermaid(
    defineConfig({
        title: 'Safe Access Inline',
        description:
            'Read and query untrusted JSON, YAML, TOML, XML, INI, ENV, NDJSON and CSV safely in PHP and TypeScript: dot notation, filters, projections, schema validation and immutable writes, with security checks on by default.',
        base: '/safeaccess-inline/',
        lang: 'en-US',
        cleanUrls: true,
        sitemap: { hostname: 'https://felipesauer.github.io/safeaccess-inline/' },
        lastUpdated: true,
        head: [
            ['link', { rel: 'icon', type: 'image/svg+xml', href: '/safeaccess-inline/logo.svg' }],
        ],
        vite: {
            resolve: {
                alias: {
                    // The playground runs the library from source, so the site always
                    // shows the behaviour of the commit it was built from.
                    '@safeaccess/inline': fileURLToPath(
                        new URL('../../packages/js/src/index.ts', import.meta.url),
                    ),
                },
            },
        },
        themeConfig: {
            logo: '/logo.svg',
            nav: [
                { text: 'Guide', link: '/guide/getting-started' },
                { text: 'PathQuery', link: '/guide/path-query' },
                { text: 'API', link: '/api/reference' },
                { text: 'Playground', link: '/playground' },
                {
                    text: 'Packages',
                    items: [
                        {
                            text: 'npm: @safeaccess/inline',
                            link: 'https://www.npmjs.com/package/@safeaccess/inline',
                        },
                        {
                            text: 'Packagist: safeaccess/inline',
                            link: 'https://packagist.org/packages/safeaccess/inline',
                        },
                    ],
                },
            ],
            sidebar: [
                {
                    text: 'Guide',
                    items: [
                        { text: 'Getting started', link: '/guide/getting-started' },
                        { text: 'Supported formats', link: '/guide/formats' },
                        { text: 'PathQuery', link: '/guide/path-query' },
                        { text: 'Reading and writing', link: '/guide/reading-and-writing' },
                        { text: 'Schema validation', link: '/guide/schema' },
                        { text: 'Security', link: '/guide/security' },
                        { text: 'Configuration', link: '/guide/configuration' },
                        { text: 'Errors', link: '/guide/errors' },
                    ],
                },
                {
                    text: 'Reference',
                    items: [
                        { text: 'API reference', link: '/api/reference' },
                        { text: 'Comparison', link: '/guide/comparison' },
                        { text: 'Playground', link: '/playground' },
                    ],
                },
            ],
            socialLinks: [{ icon: 'github', link: repo }],
            editLink: {
                pattern: `${repo}/edit/main/site/:path`,
                text: 'Edit this page on GitHub',
            },
            search: { provider: 'local' },
            footer: {
                message: 'Released under the MIT License.',
                copyright: 'Copyright © Felipe Sauer',
            },
        },
    }),
);
