// Writes llms.txt and llms-full.txt (https://llmstxt.org) into the built site,
// next to a plain Markdown copy of every page, so language models can read the
// docs without parsing HTML. Runs after `vitepress build site`.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const siteDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(siteDir, '.vitepress', 'dist');
const siteUrl = 'https://felipesauer.github.io/safeaccess-inline';

// Pages in reading order, grouped as in the sidebar. The playground is
// interactive only, so it is left out.
const sections = [
    [
        'Guide',
        [
            'guide/getting-started.md',
            'guide/formats.md',
            'guide/path-query.md',
            'guide/reading-and-writing.md',
            'guide/schema.md',
            'guide/security.md',
            'guide/configuration.md',
            'guide/errors.md',
        ],
    ],
    ['Reference', ['api/reference.md', 'guide/comparison.md']],
];

const summary =
    'Read and query untrusted data in PHP 8.2+ (safeaccess/inline on Packagist) and TypeScript on Node.js 22+ (@safeaccess/inline on npm), with the same API in both. Parses JSON, YAML, TOML, XML, INI, ENV, NDJSON, CSV and TSV with security checks on by default (forbidden keys, payload size, depth and key-count limits, no XML DOCTYPE, no YAML anchors), then reads with dot notation or PathQuery (wildcards, recursive descent, slices, projections, filters), validates against a schema and writes immutably. Zero production dependencies.';

function stripFrontmatter(markdown) {
    return markdown.replace(/^---\n[\s\S]*?\n---\n/, '').trim();
}

function titleOf(markdown, file) {
    return markdown.match(/^#\s+(.+)$/m)?.[1].trim() ?? file;
}

function firstParagraph(markdown) {
    const body = markdown.replace(/^#\s+.+$/m, '').trim();
    const para = body.split(/\n\s*\n/).find((p) => p.trim() && !/^([|:<#-]|```)/.test(p.trim()));
    if (!para) {
        return '';
    }
    const text = para
        .replace(/\s+/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .trim();
    // A paragraph that leads into an example ("... and finish with a factory:")
    // reads badly on its own, so keep only the sentences before that lead-in.
    const lastStop = text.lastIndexOf('. ');
    return text.endsWith(':') && lastStop > 0 ? text.slice(0, lastStop + 1) : text;
}

// Make site-relative links absolute so they work outside the site.
function absolutize(markdown, file) {
    return markdown.replace(/\]\((?!https?:|#)([^)]+)\)/g, (_, target) => {
        const [path, hash = ''] = target.split('#');
        const resolved = path.startsWith('/') ? path.slice(1) : join(dirname(file), path);
        const clean = resolved.replace(/\.md$/, '').replace(/^\.\//, '');
        return `](${siteUrl}/${clean}${hash ? `#${hash}` : ''})`;
    });
}

async function listMarkdown(dir) {
    const out = [];
    for (const entry of await readdir(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.name === 'public' || entry.name === 'scripts')
            continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) out.push(...(await listMarkdown(full)));
        else if (entry.name.endsWith('.md')) out.push(relative(siteDir, full));
    }
    return out;
}

const listed = new Set(sections.flatMap(([, files]) => files));
const unlisted = (await listMarkdown(siteDir)).filter(
    (f) => !listed.has(f) && f !== 'index.md' && f !== 'playground.md',
);
if (unlisted.length > 0) {
    throw new Error(`llms.mjs: add these pages to a section: ${unlisted.join(', ')}`);
}

const index = [`# Safe Access Inline`, '', `> ${summary}`, ''];
const full = [`# Safe Access Inline`, '', `> ${summary}`, ''];

for (const [section, files] of sections) {
    index.push(`## ${section}`, '');
    for (const file of files) {
        const markdown = stripFrontmatter(await readFile(join(siteDir, file), 'utf8'));
        const body = absolutize(markdown, file);
        const url = `${siteUrl}/${file}`;

        index.push(`- [${titleOf(markdown, file)}](${url}): ${firstParagraph(body)}`);
        full.push(body.replace(/^#\s+(.+)$/m, `# $1\n\nSource: ${url}`), '');

        await mkdir(dirname(join(distDir, file)), { recursive: true });
        await writeFile(join(distDir, file), `${body}\n`);
    }
    index.push('');
}

index.push(
    '## Optional',
    '',
    '- [Repository](https://github.com/felipesauer/safeaccess-inline): source, issues and changelog',
    '- [Playground](https://felipesauer.github.io/safeaccess-inline/playground): paste a document and query it in the browser',
    '',
);

await writeFile(join(distDir, 'llms.txt'), index.join('\n'));
await writeFile(join(distDir, 'llms-full.txt'), `${full.join('\n').trim()}\n`);
console.log(`llms.txt and llms-full.txt written with ${listed.size} pages.`);
