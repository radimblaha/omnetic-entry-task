<?php

declare(strict_types=1);

namespace App\Tests\Repository;

use App\Entity\Todo;
use App\Repository\TodoRepository;
use App\Tests\Api\ApiTestCase;

/**
 * Todos are read only through these two methods, which keep to the user's own todos that are not
 * deleted (ADR-024, ADR-032).
 */
final class TodoRepositoryTest extends ApiTestCase
{
    public function testTheListHasOnlyTheUsersTodosThatAreNotDeleted(): void
    {
        $anette = $this->addUser('anette.black');
        $eddie = $this->addUser('eddie.brown');
        $this->addTodo($anette, 1, 'First');
        $this->addTodo($anette, 2, 'Deleted', deleted: true);
        $this->addTodo($anette, 3, 'Third');
        $this->addTodo($eddie, 1, 'Not hers');

        $titles = array_map(static fn (Todo $todo) => $todo->getTitle(), $this->repository()->findAllVisible($anette));
        sort($titles);

        self::assertSame(['First', 'Third'], $titles);
    }

    public function testATodoIsFoundByItsKey(): void
    {
        $anette = $this->addUser('anette.black');
        $this->addTodo($anette, 6, 'Sixth');

        self::assertSame('Sixth', $this->repository()->findVisible($anette, 'ZEN00006')?->getTitle());
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function keysThatFindNothing(): iterable
    {
        yield 'another user\'s todo' => ['ZEN00002'];
        yield 'a deleted todo' => ['ZEN00003'];
        yield 'no such number' => ['ZEN00009'];
        yield 'without the zeros' => ['ZEN1'];
        yield 'lower case' => ['zen00001'];
        yield 'too many digits' => ['ZEN000001'];
        yield 'all zeros' => ['ZEN00000'];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('keysThatFindNothing')]
    public function testAKeyFindsNothing(string $key): void
    {
        $anette = $this->addUser('anette.black');
        $eddie = $this->addUser('eddie.brown');
        $this->addTodo($anette, 1);
        $this->addTodo($eddie, 2);
        $this->addTodo($anette, 3, deleted: true);

        self::assertNull($this->repository()->findVisible($anette, $key));
    }

    private function repository(): TodoRepository
    {
        $repository = self::getContainer()->get(TodoRepository::class);
        self::assertInstanceOf(TodoRepository::class, $repository);

        return $repository;
    }
}
