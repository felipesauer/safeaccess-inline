/**
 * Whether a container holds a key as data.
 *
 * Lists only hold their indices, so `length` and other array properties are not
 * data keys, matching PHP arrays. Objects hold their own properties only.
 *
 * @internal
 *
 * @param container - Object or array to inspect.
 * @param key - Key to look up.
 * @returns True when the key is one of the container's data keys.
 */
export function hasKey(container: object, key: string): boolean {
    if (Array.isArray(container)) {
        return isListIndex(key) && Number(key) < container.length;
    }

    return Object.prototype.hasOwnProperty.call(container, key);
}

/**
 * Whether a key is a canonical list index ("0", "1", ..., never "01" or "-1").
 *
 * @internal
 *
 * @param key - Key to test.
 * @returns True for a canonical non-negative integer.
 */
export function isListIndex(key: string): boolean {
    return /^(0|[1-9][0-9]*)$/.test(key);
}
