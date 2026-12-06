<?php

declare(strict_types=1);

namespace App\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Clock\Test\ClockSensitiveTrait;

/**
 * Creating a todo (ADR-009, ADR-031, ADR-032): the field rules, the keys the counter hands out, and
 * the 409 once every key is used.
 */
final class TodoCreateTest extends ApiTestCase
{
    use ClockSensitiveTrait;

    protected function setUp(): void
    {
        parent::setUp();
        $this->addUser('anette.black');
        $this->login('anette.black');
    }

    public function testATodoIsCreated(): void
    {
        self::mockTime('2026-12-06 08:15:00');

        $this->postJson('/api/todos', ['title' => 'Buy milk', 'description' => "Two litres\nskimmed"]);

        self::assertResponseStatusCodeSame(201);
        self::assertResponseHeaderSame('Location', '/api/todos/ZEN00001');
        self::assertSame([
            'key' => 'ZEN00001',
            'title' => 'Buy milk',
            'description' => "Two litres\nskimmed",
            'completed' => false,
            'completedAt' => null,
            'createdAt' => '2026-12-06T08:15:00Z',
        ], $this->json());
    }

    public function testKeysFollowEachOtherPerUser(): void
    {
        self::assertSame('ZEN00001', $this->create());
        self::assertSame('ZEN00002', $this->create());

        // Every user has their own numbers (ADR-032).
        $this->addUser('eddie.brown');
        $this->login('eddie.brown');
        self::assertSame('ZEN00001', $this->create());
    }

    public function testTheKeyOfADeletedTodoIsNotGivenOutAgain(): void
    {
        $this->create();
        $this->create();
        $this->connection()->executeStatement('UPDATE todos SET deleted_at = now() WHERE number = 2');

        // The counter only moves forward, so ZEN00002 stays used (ADR-024).
        self::assertSame('ZEN00003', $this->create());
    }

    /**
     * Each field gets one message: the first rule it breaks.
     *
     * @param array<mixed>|string $body
     */
    #[DataProvider('invalidFields')]
    public function testAnInvalidFieldIsRejected(array|string $body, string $pointer, string $message): void
    {
        $this->postJson('/api/todos', $body);

        self::assertResponseStatusCodeSame(422);
        self::assertSame([['detail' => $message, 'pointer' => $pointer]], $this->json()['errors']);
        self::assertSame(0, $this->todoRows());
    }

    /**
     * @return iterable<string, array{array<mixed>|string, string, string}>
     */
    public static function invalidFields(): iterable
    {
        yield 'no title' => [['description' => 'Only this'], '#/title', 'The field is mandatory'];
        yield 'empty title' => [['title' => ''], '#/title', 'The field is mandatory'];
        yield 'title of spaces' => [['title' => '   '], '#/title', 'The field is mandatory'];
        yield 'title with a line feed' => [['title' => "a\nb"], '#/title', 'Use a single line.'];
        yield 'title with a carriage return' => [['title' => "a\rb"], '#/title', 'Use a single line.'];
        yield 'title of 256 characters' => [['title' => str_repeat('a', 256)], '#/title', 'Use at most 255 characters.'];
        yield 'title not a string' => ['{"title": 1}', '#/title', 'This value should be of type string.'];
        yield 'description of 5,001 characters' => [['title' => 'A task', 'description' => str_repeat('a', 5001)], '#/description', 'Use at most 5,000 characters.'];
        // PostgreSQL would store the text only up to the NUL, so the answer would not match it.
        yield 'title with a NUL' => [['title' => "a\0b"], '#/title', 'Remove the NUL character (U+0000).'];
        yield 'description with a NUL' => [['title' => 'A task', 'description' => "x\0y"], '#/description', 'Remove the NUL character (U+0000).'];
    }

    /**
     * The limits are in Unicode code points, as the frontend counts them, and the edges pass.
     *
     * @param array<mixed> $body
     */
    #[DataProvider('validFields')]
    public function testAValidFieldIsStoredAsTheResponseShows(array $body, string $title, ?string $description): void
    {
        $this->postJson('/api/todos', $body);

        self::assertResponseStatusCodeSame(201);
        $todo = $this->json();
        self::assertSame($title, $todo['title']);
        self::assertSame($description, $todo['description']);
    }

    /**
     * @return iterable<string, array{array<mixed>, string, ?string}>
     */
    public static function validFields(): iterable
    {
        yield 'title trimmed' => [['title' => "  Buy milk \t"], 'Buy milk', null];
        yield 'title of 255 characters' => [['title' => str_repeat('a', 255)], str_repeat('a', 255), null];
        yield 'title of 255 emoji' => [['title' => str_repeat('🥛', 255)], str_repeat('🥛', 255), null];
        yield 'description of 5,000 characters' => [['title' => 'A', 'description' => str_repeat('a', 5000)], 'A', str_repeat('a', 5000)];
        yield 'description trimmed' => [['title' => 'A', 'description' => "\n Two litres \n"], 'A', 'Two litres'];
        yield 'description of spaces' => [['title' => 'A', 'description' => '   '], 'A', null];
        yield 'description null' => [['title' => 'A', 'description' => null], 'A', null];
    }

    public function testInvalidJsonIsABadRequest(): void
    {
        $this->postJson('/api/todos', '{"title": ');

        self::assertResponseStatusCodeSame(400);
    }

    public function testAFormBodyIsAnUnsupportedMediaType(): void
    {
        $this->client->request('POST', '/api/todos', ['title' => 'A task'], server: $this->fromTheApp());

        self::assertResponseStatusCodeSame(415);
    }

    public function testWithoutASessionItIsUnauthorized(): void
    {
        $this->client->request('POST', '/api/logout', server: $this->fromTheApp());

        $this->postJson('/api/todos', ['title' => 'A task']);

        self::assertResponseStatusCodeSame(401);
        self::assertSame(0, $this->todoRows());
    }

    public function testWhenEveryKeyIsUsedItIsAConflict(): void
    {
        $this->connection()->executeStatement('UPDATE todo_counters SET last_number = 99999');

        $this->postJson('/api/todos', ['title' => 'A task']);

        self::assertResponseStatusCodeSame(409);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        self::assertSame('No more tasks can be created: all task numbers up to ZEN99999 are used.', $this->json()['detail']);
        self::assertSame(99999, $this->connection()->fetchOne('SELECT last_number FROM todo_counters'));
        self::assertSame(0, $this->todoRows());
    }

    /** A user without a counter is a bug (registration creates one), not the key limit. */
    public function testAUserWithoutACounterIsAnErrorNotAConflict(): void
    {
        $this->connection()->executeStatement('DELETE FROM todo_counters');

        $this->postJson('/api/todos', ['title' => 'A task']);

        self::assertResponseStatusCodeSame(500);
        self::assertSame(0, $this->todoRows());
    }

    /** Creates a todo and returns its key. */
    private function create(): string
    {
        $this->postJson('/api/todos', ['title' => 'A task']);
        self::assertResponseStatusCodeSame(201);
        $key = $this->json()['key'];
        self::assertIsString($key);

        return $key;
    }

    private function todoRows(): int
    {
        $rows = $this->connection()->fetchOne('SELECT count(*) FROM todos');
        self::assertIsInt($rows);

        return $rows;
    }
}
