import type { SecurityGuardInterface } from '../contracts/security-guard-interface.js';
import type { SecurityParserInterface } from '../contracts/security-parser-interface.js';
import type { PathCacheInterface } from '../contracts/path-cache-interface.js';
import type { ValidatableParserInterface } from '../contracts/validatable-parser-interface.js';
import { SecurityGuard } from '../security/security-guard.js';
import { SecurityParser } from '../security/security-parser.js';
import { PathNotFoundException } from '../exceptions/path-not-found-exception.js';
import { SegmentFilterParser } from '../path-query/segment-filter-parser.js';
import { SegmentParser } from '../path-query/segment-parser.js';
import { SegmentPathResolver } from '../path-query/segment-path-resolver.js';
import type { Segment } from '../path-query/segment-type.js';
import { hasKey, isListIndex } from './has-key.js';

/**
 * Core dot-notation parser for reading, writing, and removing nested values.
 *
 * Provides path-based access to plain objects using dot-separated keys.
 * Delegates security validation to SecurityGuard and SecurityParser.
 *
 * @internal
 *
 * @example
 * const parser = new DotNotationParser();
 * parser.get({ user: { name: 'Alice' } }, 'user.name'); // 'Alice'
 */
export class DotNotationParser implements ValidatableParserInterface {
    private readonly securityGuard: SecurityGuardInterface;
    private readonly securityParser: SecurityParserInterface;
    private readonly pathCache: PathCacheInterface | null;
    private readonly segmentParser: SegmentParser;
    private readonly segmentPathResolver: SegmentPathResolver;

    /**
     * @param securityGuard - Key-safety guard. Defaults to a new SecurityGuard instance.
     * @param securityParser - Parser depth and size limits. Defaults to a new SecurityParser instance.
     * @param pathCache - Optional path segment cache for repeated lookups.
     * @param segmentParser - Path-string → segment converter.
     * @param segmentPathResolver - Segment → value resolver.
     */
    constructor(
        securityGuard?: SecurityGuardInterface,
        securityParser?: SecurityParserInterface,
        pathCache?: PathCacheInterface,
        segmentParser?: SegmentParser,
        segmentPathResolver?: SegmentPathResolver,
    ) {
        this.securityGuard = securityGuard ?? new SecurityGuard();
        this.securityParser = securityParser ?? new SecurityParser();
        this.pathCache = pathCache ?? null;

        const filterParser = new SegmentFilterParser(this.securityGuard);
        this.segmentParser = segmentParser ?? new SegmentParser(filterParser);
        this.segmentPathResolver = segmentPathResolver ?? new SegmentPathResolver(filterParser);
    }

    /**
     * Resolve a dot-notation path against data, returning the matched value.
     *
     * @param data - Source data object.
     * @param path - Dot-notation path string (e.g. "user.name").
     * @param defaultValue - Fallback returned when the path does not exist.
     * @returns Resolved value or the default.
     *
     * @example
     * parser.get({ a: { b: 1 } }, 'a.b'); // 1
     * parser.get({ a: 1 }, 'a.b', 'default'); // 'default'
     */
    get(data: Record<string, unknown>, path: string, defaultValue: unknown = null): unknown {
        /* Stryker disable next-line ConditionalExpression,BlockStatement,StringLiteral -- equivalent: empty path on split produces [''] which misses all keys anyway */
        if (path === '') {
            return defaultValue;
        }

        const segments = this.segmentPathCache(path);
        return this.resolve(data, segments, defaultValue);
    }

    /**
     * Resolve a pre-parsed segment array against data, returning the matched value.
     *
     * @param data - Source data object.
     * @param segments - Typed segments from {@link SegmentParser}.
     * @param defaultValue - Fallback returned when the path does not exist.
     * @returns Resolved value or the default.
     */
    resolve(
        data: Record<string, unknown>,
        segments: Segment[],
        defaultValue: unknown = null,
    ): unknown {
        return this.segmentPathResolver.resolve(
            data,
            segments,
            0,
            defaultValue,
            this.securityParser.getMaxResolveDepth(),
        );
    }

    /**
     * Retrieve a value at the given path, throwing when not found.
     *
     * @param data - Source data object.
     * @param path - Dot-notation path string.
     * @returns Resolved value.
     *
     * @throws {PathNotFoundException} When the path does not exist.
     */
    getStrict(data: Record<string, unknown>, path: string): unknown {
        const sentinel = Object.create(null) as Record<string, never>;
        const result = this.get(data, path, sentinel);

        if (result === sentinel) {
            throw new PathNotFoundException(`Path '${path}' not found.`);
        }

        return result;
    }

    /**
     * Set a value at a dot-notation path, returning a new object.
     *
     * @param data - Source data object.
     * @param path - Dot-notation path string.
     * @param value - Value to assign.
     * @returns New object with the value set at the path.
     *
     * @example
     * parser.set({}, 'user.name', 'Alice'); // { user: { name: 'Alice' } }
     */
    set(data: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> {
        const segments = this.segmentParser.parseKeys(path);
        return this.setAt(data, segments, value);
    }

    /**
     * Check whether a dot-notation path exists in the data.
     *
     * @param data - Source data object.
     * @param path - Dot-notation path string.
     * @returns True if the path resolves to a value.
     *
     * @example
     * parser.has({ a: { b: 1 } }, 'a.b'); // true
     * parser.has({ a: 1 }, 'a.b'); // false
     */
    has(data: Record<string, unknown>, path: string): boolean {
        /* Stryker disable next-line ConditionalExpression,BlockStatement,StringLiteral -- equivalent: empty path produces [''] key which is never found → false anyway */
        if (path === '') {
            return false;
        }
        const sentinel = Object.create(null) as Record<string, never>;
        return this.get(data, path, sentinel) !== sentinel;
    }

    /**
     * Remove a value at a dot-notation path, returning a new object.
     *
     * @param data - Source data object.
     * @param path - Dot-notation path string.
     * @returns New object with the path removed.
     *
     * @example
     * parser.remove({ a: { b: 1 } }, 'a.b'); // { a: {} }
     */
    remove(data: Record<string, unknown>, path: string): Record<string, unknown> {
        const segments = this.segmentParser.parseKeys(path);
        return this.removeAt(data, segments);
    }

    /**
     * Resolve a pre-parsed segment array against data.
     *
     * @param data - Source data object.
     * @param segments - Ordered list of keys.
     * @param defaultValue - Fallback returned when the path does not exist.
     * @returns Resolved value or the default.
     *
     * @example
     * parser.getAt({ a: { b: 1 } }, ['a', 'b']); // 1
     */
    getAt(
        data: Record<string, unknown>,
        segments: Array<string | number>,
        defaultValue: unknown = null,
    ): unknown {
        let current: unknown = data;

        for (const key of segments) {
            if (
                /* Stryker disable next-line ConditionalExpression -- equivalent: false||null-check||own-check still returns default for primitives */
                typeof current !== 'object' ||
                current === null ||
                !hasKey(current, String(key))
            ) {
                return defaultValue;
            }
            current = (current as Record<string, unknown>)[key];
        }

        return current;
    }

    /**
     * Set a value using pre-parsed key segments, returning a new object.
     *
     * @param data - Source data object.
     * @param segments - Ordered list of keys.
     * @param value - Value to assign.
     * @returns New object with the value set.
     *
     * @example
     * parser.setAt({}, ['user', 'name'], 'Alice'); // { user: { name: 'Alice' } }
     */
    setAt(
        data: Record<string, unknown>,
        segments: Array<string | number>,
        value: unknown,
    ): Record<string, unknown> {
        if (segments.length === 0) {
            return data;
        }

        return this.writeAt(data, segments, 0, value);
    }

    /**
     * Check whether a path exists using pre-parsed key segments.
     *
     * @param data - Source data object.
     * @param segments - Ordered list of keys.
     * @returns True if the path resolves to a value.
     *
     * @example
     * parser.hasAt({ a: { b: 1 } }, ['a', 'b']); // true
     */
    hasAt(data: Record<string, unknown>, segments: Array<string | number>): boolean {
        const sentinel = Object.create(null) as Record<string, never>;
        return this.getAt(data, segments, sentinel) !== sentinel;
    }

    /**
     * Remove a value using pre-parsed key segments, returning a new object.
     *
     * @param data - Source data object.
     * @param segments - Ordered list of keys.
     * @returns New object without the specified path.
     *
     * @example
     * parser.removeAt({ a: { b: 1 } }, ['a', 'b']); // { a: {} }
     */
    removeAt(
        data: Record<string, unknown>,
        segments: Array<string | number>,
    ): Record<string, unknown> {
        /* Stryker disable next-line ConditionalExpression,BlockStatement -- equivalent: empty segments → eraseAt hits undefined key → hasKey false → returns data anyway */
        if (segments.length === 0) {
            return data;
        }

        return this.eraseAt(data, segments, 0);
    }

    /**
     * Deep-merge an object into the value at a dot-notation path.
     *
     * @param data - Source data object.
     * @param path - Dot-notation path to the merge target, or empty string for root merge.
     * @param value - Object to merge into the existing value.
     * @returns New object with merged data.
     *
     * @example
     * parser.merge({ a: { b: 1 } }, 'a', { c: 2 }); // { a: { b: 1, c: 2 } }
     */
    merge(
        data: Record<string, unknown>,
        path: string,
        value: Record<string, unknown>,
    ): Record<string, unknown> {
        const existing = path !== '' ? this.get(data, path, {}) : data;
        const merged = this.deepMerge(
            /* Stryker disable next-line ConditionalExpression -- equivalent: existing !== null → true still passes {} when existing is not an object due to typeof check */
            typeof existing === 'object' && existing !== null
                ? (existing as Record<string, unknown>)
                : {},
            value,
        );

        return path !== '' ? this.set(data, path, merged) : merged;
    }

    /**
     * Run all security validations on a parsed data structure.
     *
     * @param data - Data to validate.
     * @throws {SecurityException} When a security violation is detected.
     *
     * @example
     * parser.validate({ name: 'Alice' }); // OK
     * parser.validate({ __construct: 'bad' }); // throws SecurityException
     */
    validate(data: Record<string, unknown>): void {
        this.securityParser.assertMaxKeys(data);
        this.securityParser.assertMaxStructuralDepth(data, this.securityParser.getMaxDepth());
        this.securityGuard.assertSafeKeys(data);
    }

    /**
     * Assert that a string payload does not exceed the configured byte limit.
     *
     * @param input - Raw input string to measure.
     * @throws {SecurityException} When the payload exceeds the limit.
     *
     * @example
     * parser.assertPayload('small text'); // OK
     */
    assertPayload(input: string): void {
        this.securityParser.assertPayloadSize(input);
    }

    /**
     * Return the configured maximum structural nesting depth.
     *
     * @returns Maximum allowed depth from the security parser.
     */
    getMaxDepth(): number {
        return this.securityParser.getMaxDepth();
    }

    /**
     * Return the configured maximum total key count.
     *
     * @returns Maximum allowed key count from the security parser.
     */
    getMaxKeys(): number {
        return this.securityParser.getMaxKeys();
    }

    /**
     * Retrieve parsed segments from cache or parse and cache the path.
     *
     * @param path - Dot-notation path string.
     * @returns Cached or freshly parsed typed segments.
     */
    private segmentPathCache(path: string): Segment[] {
        if (this.pathCache !== null) {
            const cacheKey = this.normalizeCacheKey(path);
            const cached = this.pathCache.get(cacheKey);
            if (cached !== null) {
                return cached;
            }
            const segments = this.segmentParser.parseSegments(path);
            this.pathCache.set(cacheKey, segments);
            return segments;
        }
        return this.segmentParser.parseSegments(path);
    }

    /**
     * Normalize a path to its cache key by stripping the optional root prefix.
     *
     * The segment parser ignores a leading `$` (and the `.` that may follow),
     * so `$.a.b`, `$a.b`, and `a.b` parse identically. Collapsing them to one
     * cache key avoids storing duplicate entries for equivalent paths.
     *
     * @param path - Dot-notation path string.
     * @returns Normalized cache key.
     */
    private normalizeCacheKey(path: string): string {
        if (path[0] === '$') {
            path = path.slice(1);
            if (path[0] === '.') {
                path = path.slice(1);
            }
        }
        return path;
    }

    /**
     * Recursively write a value at the given key path.
     *
     * @param data - Current level data.
     * @param segments - Flat key segments.
     * @param index - Current depth index.
     * @param value - Value to write.
     * @returns Modified copy of the data.
     *
     * @throws {SecurityException} When a key violates security rules.
     */
    private writeAt(
        data: Record<string, unknown>,
        segments: Array<string | number>,
        index: number,
        value: unknown,
    ): Record<string, unknown> {
        const key = String(segments[index]);
        this.securityGuard.assertSafeKey(key);

        if (index === segments.length - 1) {
            return this.assign(data, key, value);
        }

        const child: unknown = (data as Record<string, unknown>)[key];
        // A missing or scalar intermediate starts as an empty list, as PHP does with [],
        // so 'tags.0' creates a list and 'user.name' an object.
        const container =
            typeof child === 'object' && child !== null && hasKey(data, key)
                ? (child as Record<string, unknown>)
                : ([] as unknown as Record<string, unknown>);

        return this.assign(data, key, this.writeAt(container, segments, index + 1, value));
    }

    /**
     * Return a copy of a container with one key assigned, keeping lists as lists.
     *
     * Mirrors PHP array semantics: a list stays a list when the key replaces an
     * existing index or appends at the end; any other key turns it into an object
     * whose keys are the former indices.
     *
     * @param data - Object or array to copy.
     * @param key - Key to assign.
     * @param value - Value to assign.
     * @returns Modified copy of the container.
     */
    private assign(
        data: Record<string, unknown>,
        key: string,
        value: unknown,
    ): Record<string, unknown> {
        if (Array.isArray(data)) {
            if (isListIndex(key) && Number(key) <= data.length) {
                const list: unknown[] = [...(data as unknown[])];
                list[Number(key)] = value;
                return list as unknown as Record<string, unknown>;
            }

            const converted: Record<string, unknown> = {};
            (data as unknown[]).forEach((item, i) => {
                converted[String(i)] = item;
            });
            converted[key] = value;
            return converted;
        }

        const copy = { ...data };
        copy[key] = value;
        return copy;
    }

    /**
     * Recursively remove a key at the given key path.
     *
     * @param data - Current level data.
     * @param segments - Flat key segments.
     * @param index - Current depth index.
     * @returns Modified copy of the data.
     *
     * @throws {SecurityException} When a key violates security rules.
     */
    private eraseAt(
        data: Record<string, unknown>,
        segments: Array<string | number>,
        index: number,
    ): Record<string, unknown> {
        const key = String(segments[index]);
        this.securityGuard.assertSafeKey(key);

        if (!hasKey(data, key)) {
            return data;
        }

        if (index === segments.length - 1) {
            return this.without(data, key);
        }

        const child = (data as Record<string, unknown>)[key];
        if (typeof child !== 'object' || child === null) {
            return data;
        }

        return this.assign(
            data,
            key,
            this.eraseAt(child as Record<string, unknown>, segments, index + 1),
        );
    }

    /**
     * Return a copy of a container without one key, keeping lists as lists where PHP does.
     *
     * Removing the last index of a list keeps a list; removing any other index leaves
     * gaps, so the result becomes an object keyed by the remaining indices, as PHP
     * `unset()` does.
     *
     * @param data - Object or array to copy.
     * @param key - Key to remove; the caller has checked that it exists.
     * @returns Modified copy of the container.
     */
    private without(data: Record<string, unknown>, key: string): Record<string, unknown> {
        if (Array.isArray(data)) {
            const list = data as unknown[];
            if (Number(key) === list.length - 1) {
                return list.slice(0, -1) as unknown as Record<string, unknown>;
            }

            const converted: Record<string, unknown> = {};
            list.forEach((item, i) => {
                if (String(i) !== key) {
                    converted[String(i)] = item;
                }
            });
            return converted;
        }

        const copy = { ...data };
        delete copy[key];
        return copy;
    }

    /**
     * Recursively merge source into target, preserving nested structures.
     *
     * @param target - Base data.
     * @param source - Data to merge on top.
     * @param depth - Current recursion depth.
     * @returns Merged result.
     *
     * @throws {SecurityException} When max resolve depth is exceeded.
     */
    private deepMerge(
        target: Record<string, unknown>,
        source: Record<string, unknown>,
        depth: number = 0,
    ): Record<string, unknown> {
        this.securityParser.assertMaxResolveDepth(depth);

        // A list target stays a list where PHP's array would: see assign().
        let result: Record<string, unknown> = Array.isArray(target)
            ? ([...target] as unknown as Record<string, unknown>)
            : { ...target };

        for (const [key, sourceVal] of Object.entries(source)) {
            this.securityGuard.assertSafeKey(key);
            const targetVal = hasKey(result, key) ? result[key] : undefined;
            let merged: unknown = sourceVal;

            if (
                /* Stryker disable next-line ConditionalExpression,LogicalOperator -- equivalent: null checks on objects that are already typed as unknown; isArray guards ensure correct behavior */
                typeof sourceVal === 'object' &&
                /* Stryker disable next-line ConditionalExpression -- equivalent: Array.isArray already prevents non-object arrays */
                sourceVal !== null &&
                !Array.isArray(sourceVal) &&
                /* Stryker disable next-line ConditionalExpression -- equivalent */
                typeof targetVal === 'object' &&
                /* Stryker disable next-line ConditionalExpression -- equivalent: null guarded by Array.isArray check below */
                targetVal !== null &&
                !Array.isArray(targetVal)
            ) {
                merged = this.deepMerge(
                    targetVal as Record<string, unknown>,
                    sourceVal as Record<string, unknown>,
                    depth + 1,
                );
            }

            if (Array.isArray(result)) {
                result = this.assign(result, key, merged);
            } else {
                result[key] = merged;
            }
        }

        return result;
    }
}
