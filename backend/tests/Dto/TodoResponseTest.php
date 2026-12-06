<?php

declare(strict_types=1);

namespace App\Tests\Dto;

use App\Dto\TodoResponse;
use App\Entity\Todo;
use App\Entity\User;
use App\TodoKey\TodoKeyFormat;
use PHPUnit\Framework\TestCase;

/** A todo as the API returns it (ADR-031): its key, no internal IDs, times in UTC. */
final class TodoResponseTest extends TestCase
{
    public function testAnOpenTodo(): void
    {
        $todo = new Todo($this->user(), 6, 'Lunch with Eddie', null, new \DateTimeImmutable('2026-12-06T09:15:00+01:00'));

        self::assertSame([
            'key' => 'ZEN00006',
            'title' => 'Lunch with Eddie',
            'description' => null,
            'completed' => false,
            'completedAt' => null,
            'createdAt' => '2026-12-06T08:15:00Z',
        ], (array) TodoResponse::fromTodo($todo, new TodoKeyFormat('ZEN', 5)));
    }

    public function testACompletedTodo(): void
    {
        $todo = new Todo($this->user(), 1, 'Meeting', "Two\nlines", new \DateTimeImmutable('2026-12-01T08:00:00Z'));
        $todo->complete(new \DateTimeImmutable('2026-12-06T23:30:00-02:00'));

        $response = TodoResponse::fromTodo($todo, new TodoKeyFormat('ZEN', 5));

        self::assertTrue($response->completed);
        self::assertSame('2026-12-07T01:30:00Z', $response->completedAt);
        self::assertSame("Two\nlines", $response->description);
    }

    private function user(): User
    {
        return new User('anette.black', 'hash', new \DateTimeImmutable());
    }
}
