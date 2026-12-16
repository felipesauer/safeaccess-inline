<?php

declare(strict_types=1);

namespace SafeAccess\Inline\Accessors\Formats;

use SafeAccess\Inline\Accessors\AbstractAccessor;
use SafeAccess\Inline\Exceptions\InvalidFormatException;

/**
 * Accessor for ENV (dotenv) formatted strings.
 *
 * Parses KEY=VALUE lines, skipping comments (#) and blank lines.
 * Strips surrounding quotes from values.
 *
 * @api
 *
 * @example
 * $accessor = Inline::fromEnv("DB_HOST=localhost\nDEBUG=true");
 * $accessor->get('DB_HOST'); // 'localhost'
 */
final class EnvAccessor extends AbstractAccessor
{
    /**
     * Hydrate from an ENV-formatted string.
     *
     * @param mixed $data ENV string input.
     *
     * @return static Populated accessor instance.
     *
     * @throws \SafeAccess\Inline\Exceptions\InvalidFormatException When input is not a string.
     * @throws \SafeAccess\Inline\Exceptions\SecurityException      When security constraints are violated.
     *
     * @example
     * $accessor = (new EnvAccessor($parser))->from("APP_ENV=production\nPORT=3000");
     */
    public function from(mixed $data): static
    {
        if (!is_string($data)) {
            throw new InvalidFormatException(
                'EnvAccessor expects an ENV string, got ' . gettype($data)
            );
        }

        return $this->raw($data);
    }

    /** {@inheritDoc} */
    protected function parse(mixed $raw): array
    {
        assert(is_string($raw));
        $result = [];
        $lines = explode("\n", $raw);

        foreach ($lines as $line) {
            $line = trim($line);

            // Skip blank lines and comments
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }

            $eqPos = strpos($line, '=');
            if ($eqPos === false) {
                continue;
            }

            $key = (string) preg_replace('/^export\s+/', '', trim(substr($line, 0, $eqPos)));

            $result[$key] = $this->parseValue(trim(substr($line, $eqPos + 1)));
        }

        return $result;
    }

    /**
     * Read one value: unquote a quoted value, or drop an inline comment.
     *
     * A quoted value ends at its closing quote, so `"a # b" # note` gives `a # b`.
     * An unquoted value ends before a `#` that follows whitespace, so
     * `1 # note` gives `1` while `#fff` and `a#b` are kept.
     *
     * @param string $value Trimmed text after the first `=`.
     *
     * @return string Parsed value.
     */
    private function parseValue(string $value): string
    {
        $quote = $value[0] ?? '';
        if ($quote === '"' || $quote === "'") {
            $end = strpos($value, $quote, 1);
            if ($end !== false) {
                return substr($value, 1, $end - 1);
            }
        }

        return (string) preg_replace('/\s+#.*/', '', $value);
    }
}
