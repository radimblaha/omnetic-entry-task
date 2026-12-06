<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\User;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Clock\Test\ClockSensitiveTrait;

/**
 * One todo by its key: read, change, delete (ADR-024, ADR-031, ADR-032).
 */
final class TodoItemTest extends ApiTestCase
{
    use ClockSensitiveTrait;

    private User $anette;

    protected function setUp(): void
    {
        parent::setUp();
        $this->anette = $this->addUser('anette.black');
        $eddie = $this->addUser('eddie.brown');
        $this->addTodo($this->anette, 1, 'Buy milk', 'Two litres');
        $this->addTodo($this->anette, 2, 'Deleted', deleted: true);
        $this->addTodo($eddie, 3, 'Eddie’s');
        $this->login('anette.black');
    }

    public function testATodoIsRead(): void
    {
        $this->client->request('GET', '/api/todos/ZEN00001');

        self::assertResponseIsSuccessful();
        self::assertSame([
            'key' => 'ZEN00001',
            'title' => 'Buy milk',
            'description' => 'Two litres',
            'completed' => false,
            'completedAt' => null,
            'createdAt' => '2026-12-06T08:15:00Z',
        ], $this->json());
    }

    /**
     * Another user's todo, a deleted one, a key in any but its canonical form and one never given
     * out all get the same 404, so the answer tells nothing about other users' todos.
     */
    #[DataProvider('missingTodos')]
    public function testATodoThatIsNotTheUsersIsNotFound(string $method, string $key): void
    {
        $this->client->request('GET', '/api/todos/ZEN99998');
        $neverGivenOut = $this->client->getResponse()->getContent();
        $before = $this->allTodos();

        $this->request($method, '/api/todos/'.$key);

        self::assertResponseStatusCodeSame(404);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        self::assertSame($neverGivenOut, $this->client->getResponse()->getContent());
        // Nothing changed, also not another user's todo or the deleted one.
        self::assertSame($before, $this->allTodos());
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function missingTodos(): iterable
    {
        $keys = [
            'another user’s todo' => 'ZEN00003',
            'a deleted todo' => 'ZEN00002',
            'too few digits' => 'ZEN1',
            'lower case' => 'zen00001',
            'too many digits' => 'ZEN000001',
            'zero' => 'ZEN00000',
            'never given out' => 'ZEN99999',
        ];
        foreach (['GET', 'PATCH', 'DELETE'] as $method) {
            foreach ($keys as $case => $key) {
                yield "$method, $case" => [$method, $key];
            }
        }
    }

    /** No session is a 401 before the key is even looked at, also for a key that is not one. */
    #[DataProvider('anyKey')]
    public function testWithoutASessionItIsUnauthorized(string $method, string $key): void
    {
        $this->client->request('POST', '/api/logout', server: $this->fromTheApp());

        $this->request($method, '/api/todos/'.$key);

        self::assertResponseStatusCodeSame(401);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function anyKey(): iterable
    {
        foreach (['GET', 'PATCH', 'DELETE'] as $method) {
            yield "$method, a todo" => [$method, 'ZEN00001'];
            yield "$method, not a key" => [$method, 'ZEN1'];
        }
    }

    public function testAnEmptyChangeChangesNothing(): void
    {
        $this->patchJson('/api/todos/ZEN00001', []);

        self::assertResponseIsSuccessful();
        self::assertSame('Buy milk', $this->json()['title']);
        self::assertSame('Two litres', $this->json()['description']);
        self::assertSame('2026-12-06 08:15:00+00', $this->updatedAt());
    }

    /** Fields left out stay as they are; the change is stored, and `updatedAt` moves. */
    public function testTheTitleIsChangedAlone(): void
    {
        self::mockTime('2026-12-07 10:00:00');

        $this->patchJson('/api/todos/ZEN00001', ['title' => '  Buy oat milk ', 'unknown' => 'ignored']);

        self::assertResponseIsSuccessful();
        self::assertSame('Buy oat milk', $this->json()['title']);
        self::assertSame('Two litres', $this->json()['description']);
        self::assertSame('2026-12-07 10:00:00+00', $this->updatedAt());
        $this->client->request('GET', '/api/todos/ZEN00001');
        self::assertSame('Buy oat milk', $this->json()['title']);
    }

    #[DataProvider('emptyDescriptions')]
    public function testTheDescriptionIsRemoved(mixed $description): void
    {
        $this->patchJson('/api/todos/ZEN00001', ['description' => $description]);

        self::assertResponseIsSuccessful();
        self::assertNull($this->json()['description']);
        self::assertSame('Buy milk', $this->json()['title']);
    }

    /**
     * @return iterable<string, array{?string}>
     */
    public static function emptyDescriptions(): iterable
    {
        yield 'null' => [null];
        yield 'empty' => [''];
        yield 'spaces' => ['   '];
    }

    public function testCompletingKeepsTheFirstTimeAndReopeningClearsIt(): void
    {
        $clock = self::mockTime('2026-12-07 10:00:00');
        $this->patchJson('/api/todos/ZEN00001', ['completed' => true]);
        self::assertResponseIsSuccessful();
        self::assertTrue($this->json()['completed']);
        self::assertSame('2026-12-07T10:00:00Z', $this->json()['completedAt']);

        // A second "completed" (another tab, a retry) keeps the time it was first completed.
        $clock->sleep(60);
        $this->patchJson('/api/todos/ZEN00001', ['completed' => true]);
        self::assertSame('2026-12-07T10:00:00Z', $this->json()['completedAt']);

        $this->patchJson('/api/todos/ZEN00001', ['completed' => false]);
        self::assertFalse($this->json()['completed']);
        self::assertNull($this->json()['completedAt']);
    }

    /**
     * The rules of creating, and `null` for a title, which cannot be removed.
     *
     * @param array<mixed>|string $body
     */
    #[DataProvider('invalidChanges')]
    public function testAnInvalidChangeIsRejectedAndNothingChanges(array|string $body, string $pointer, string $message): void
    {
        $this->patchJson('/api/todos/ZEN00001', $body);

        self::assertResponseStatusCodeSame(422);
        self::assertSame([['detail' => $message, 'pointer' => $pointer]], $this->json()['errors']);
        $this->client->request('GET', '/api/todos/ZEN00001');
        self::assertSame(['Buy milk', 'Two litres', false], [$this->json()['title'], $this->json()['description'], $this->json()['completed']]);
    }

    /**
     * @return iterable<string, array{array<mixed>|string, string, string}>
     */
    public static function invalidChanges(): iterable
    {
        yield 'title null' => ['{"title": null}', '#/title', 'This value should be of type string.'];
        yield 'empty title' => [['title' => ''], '#/title', 'The field is mandatory'];
        yield 'title of spaces' => [['title' => '  '], '#/title', 'The field is mandatory'];
        yield 'title with a line feed' => [['title' => "a\nb"], '#/title', 'Use a single line.'];
        yield 'title of 256 characters' => [['title' => str_repeat('a', 256)], '#/title', 'Use at most 255 characters.'];
        yield 'description of 5,001 characters' => [['description' => str_repeat('a', 5001)], '#/description', 'Use at most 5,000 characters.'];
        yield 'completed not a boolean' => ['{"completed": "yes"}', '#/completed', 'This value should be of type bool.'];
        yield 'title with a NUL' => [['title' => "a\0b"], '#/title', 'Remove the NUL character (U+0000).'];
        yield 'description with a NUL' => [['description' => "x\0y"], '#/description', 'Remove the NUL character (U+0000).'];
    }

    public function testInvalidJsonIsABadRequest(): void
    {
        $this->patchJson('/api/todos/ZEN00001', '{"title": ');

        self::assertResponseStatusCodeSame(400);
    }

    public function testADeletedTodoIsGoneButItsRowStays(): void
    {
        $this->deleteFromTheApp('/api/todos/ZEN00001');

        self::assertResponseStatusCodeSame(204);
        self::assertSame('', $this->client->getResponse()->getContent());
        $this->client->request('GET', '/api/todos/ZEN00001');
        self::assertResponseStatusCodeSame(404);
        $this->client->request('GET', '/api/todos');
        self::assertSame([], $this->json());
        // Soft delete (ADR-024): the row keeps the number, so it is never given out again.
        self::assertNotNull($this->connection()->fetchOne('SELECT deleted_at FROM todos WHERE number = 1'));
    }

    private function request(string $method, string $path): void
    {
        match ($method) {
            'PATCH' => $this->patchJson($path, ['title' => 'Changed']),
            'DELETE' => $this->deleteFromTheApp($path),
            default => $this->client->request($method, $path),
        };
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function allTodos(): array
    {
        return $this->connection()->fetchAllAssociative('SELECT number, title, description, completed_at, deleted_at, updated_at FROM todos ORDER BY number');
    }

    private function updatedAt(): mixed
    {
        return $this->connection()->fetchOne('SELECT updated_at FROM todos WHERE number = 1 AND user_id = ?', [$this->anette->getId()?->toRfc4122()]);
    }
}
