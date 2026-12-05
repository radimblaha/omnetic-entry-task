<?php

declare(strict_types=1);

namespace App\TodoKey;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Turns todo numbers into keys and back, with the configured prefix and digits
 * (ADR-012, ADR-013, ADR-014, ADR-031).
 */
final class TodoKeyFormat
{
    public const int MIN_DIGITS = 1;

    /** The largest key with 9 digits still fits a 32-bit INT column (ADR-013). */
    public const int MAX_DIGITS = 9;

    private const string PREFIX_PATTERN = '/^[A-Z]{1,10}$/';

    public function __construct(
        #[Autowire('%todo_key.prefix%')]
        private readonly string $prefix,
        #[Autowire('%todo_key.digits%')]
        private readonly int $digits,
    ) {
        self::validate($prefix, $digits);
    }

    /**
     * Checks the settings; called when the container is built and by the constructor.
     *
     * @throws InvalidTodoKeyConfiguration
     */
    public static function validate(mixed $prefix, mixed $digits): void
    {
        if (!\is_string($prefix) || 1 !== preg_match(self::PREFIX_PATTERN, $prefix)) {
            throw new InvalidTodoKeyConfiguration(\sprintf('todo_key.prefix must be 1 to 10 upper-case letters A-Z, got %s.', json_encode($prefix)));
        }

        if (!\is_int($digits) || $digits < self::MIN_DIGITS || $digits > self::MAX_DIGITS) {
            throw new InvalidTodoKeyConfiguration(\sprintf('todo_key.digits must be a whole number from %d to %d, got %s.', self::MIN_DIGITS, self::MAX_DIGITS, json_encode($digits)));
        }
    }

    /**
     * The highest number a key can show: 99999 with 5 digits.
     */
    public function maxNumber(): int
    {
        return 10 ** $this->digits - 1;
    }

    /**
     * The number of digits a number needs: 100000 needs 6.
     */
    public static function digitsFor(int $number): int
    {
        return \strlen((string) $number);
    }

    /**
     * Formats a number as a key: 6 becomes ZEN00006.
     */
    public function format(int $number): string
    {
        if ($number < 1 || $number > $this->maxNumber()) {
            throw new \OutOfRangeException(\sprintf('Todo number %d does not fit the key format (1 to %d).', $number, $this->maxNumber()));
        }

        return $this->prefix.str_pad((string) $number, $this->digits, '0', \STR_PAD_LEFT);
    }

    /**
     * The number in a key, or `null` when the key is not in its one canonical form: exactly the
     * prefix and exactly the configured number of digits, case-sensitive (ADR-031). All zeros
     * is not a key either: numbers start at 1, so `parse()` accepts exactly what `format()` gives.
     */
    public function parse(string $key): ?int
    {
        $pattern = \sprintf('/^%s(\d{%d})$/D', preg_quote($this->prefix, '/'), $this->digits);
        if (1 !== preg_match($pattern, $key, $matches)) {
            return null;
        }

        $number = (int) $matches[1];

        return $number >= 1 ? $number : null;
    }
}
