<?php

declare(strict_types=1);

namespace App\Tests\Api;

/**
 * The list has the user's own todos that are not deleted (ADR-024, ADR-032).
 */
final class TodoListTest extends ApiTestCase
{
    public function testTheListHasOnlyTheUsersLiveTodos(): void
    {
        $anette = $this->addUser('anette.black');
        $eddie = $this->addUser('eddie.brown');
        $this->addTodo($anette, 2, 'Second');
        $this->addTodo($anette, 1, 'First', 'With a description');
        $this->addTodo($anette, 3, 'Deleted', deleted: true);
        $this->addTodo($eddie, 4, 'Eddie’s');
        $this->login('anette.black');

        $this->client->request('GET', '/api/todos');

        self::assertResponseIsSuccessful();
        $todos = $this->json();
        // The API promises no order; the frontend sorts (ADR-025, ADR-031).
        usort($todos, static fn (mixed $a, mixed $b): int => self::key($a) <=> self::key($b));
        self::assertSame([
            ['key' => 'ZEN00001', 'title' => 'First', 'description' => 'With a description', 'completed' => false, 'completedAt' => null, 'createdAt' => '2026-12-06T08:15:00Z'],
            ['key' => 'ZEN00002', 'title' => 'Second', 'description' => null, 'completed' => false, 'completedAt' => null, 'createdAt' => '2026-12-06T08:15:00Z'],
        ], $todos);
    }

    public function testAnEmptyListIsAnEmptyArray(): void
    {
        $this->addUser('anette.black');
        $this->login('anette.black');

        $this->client->request('GET', '/api/todos');

        self::assertResponseIsSuccessful();
        self::assertSame('[]', $this->client->getResponse()->getContent());
    }

    public function testWithoutASessionItIsUnauthorized(): void
    {
        $this->client->request('GET', '/api/todos');

        self::assertResponseStatusCodeSame(401);
    }

    private static function key(mixed $todo): string
    {
        self::assertIsArray($todo);
        self::assertIsString($todo['key']);

        return $todo['key'];
    }
}
