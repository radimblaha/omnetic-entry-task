<?php

declare(strict_types=1);

namespace App\Tests\TodoKey;

use App\TodoKey\InvalidTodoKeyConfiguration;
use App\TodoKey\TodoKeyFormat;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class TodoKeyFormatTest extends TestCase
{
    public function testFormatsANumberWithThePrefixAndPadding(): void
    {
        $format = new TodoKeyFormat('ZEN', 5);

        self::assertSame('ZEN00001', $format->format(1));
        self::assertSame('ZEN00006', $format->format(6));
        self::assertSame('ZEN99999', $format->format(99999));
    }

    public function testTheLargestNumberDependsOnTheDigits(): void
    {
        self::assertSame(99999, (new TodoKeyFormat('ZEN', 5))->maxNumber());
        self::assertSame(9, (new TodoKeyFormat('ZEN', 1))->maxNumber());
        self::assertSame(999999999, (new TodoKeyFormat('ZEN', 9))->maxNumber());
    }

    public function testANumberThatDoesNotFitCannotBeFormatted(): void
    {
        $this->expectException(\OutOfRangeException::class);

        (new TodoKeyFormat('ZEN', 5))->format(100000);
    }

    public function testParsesACanonicalKey(): void
    {
        $format = new TodoKeyFormat('ZEN', 5);

        self::assertSame(6, $format->parse('ZEN00006'));
        self::assertSame(99999, $format->parse('ZEN99999'));
    }

    #[DataProvider('nonCanonicalKeys')]
    public function testRejectsAKeyInAnyOtherForm(string $key): void
    {
        self::assertNull((new TodoKeyFormat('ZEN', 5))->parse($key));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function nonCanonicalKeys(): iterable
    {
        yield 'too few digits' => ['ZEN6'];
        yield 'too many digits' => ['ZEN000006'];
        yield 'lower case' => ['zen00006'];
        yield 'another prefix' => ['ABC00006'];
        yield 'trailing newline' => ["ZEN00006\n"];
        yield 'not a number' => ['ZEN0000A'];
        yield 'zero' => ['ZEN00000'];
        yield 'empty' => [''];
    }

    #[DataProvider('invalidSettings')]
    public function testRejectsInvalidSettings(mixed $prefix, mixed $digits): void
    {
        $this->expectException(InvalidTodoKeyConfiguration::class);

        TodoKeyFormat::validate($prefix, $digits);
    }

    /**
     * @return iterable<string, array{mixed, mixed}>
     */
    public static function invalidSettings(): iterable
    {
        yield 'no digits' => ['ZEN', 0];
        yield 'more digits than fit the column' => ['ZEN', 10];
        yield 'digits as text' => ['ZEN', '5'];
        yield 'empty prefix' => ['', 5];
        yield 'lower-case prefix' => ['zen', 5];
        yield 'prefix with a digit' => ['ZEN1', 5];
        yield 'prefix too long' => ['ABCDEFGHIJK', 5];
        yield 'prefix not text' => [5, 5];
    }

    public function testTheDigitsANumberNeeds(): void
    {
        self::assertSame(5, TodoKeyFormat::digitsFor(99999));
        self::assertSame(6, TodoKeyFormat::digitsFor(100000));
    }
}
