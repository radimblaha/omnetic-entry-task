<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\Todo;
use App\Entity\User;
use App\TodoKey\TodoKeyFormat;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * The only place todos are read. Both methods keep to the given user's todos that are not deleted
 * (ADR-024, ADR-032), so no endpoint can show another user's todo or a deleted one by forgetting
 * a condition.
 *
 * @extends ServiceEntityRepository<Todo>
 */
final class TodoRepository extends ServiceEntityRepository
{
    public function __construct(
        ManagerRegistry $registry,
        private readonly TodoKeyFormat $keys,
    ) {
        parent::__construct($registry, Todo::class);
    }

    /**
     * @return list<Todo>
     */
    public function findAllVisible(User $user): array
    {
        /* @var list<Todo> */
        return $this->findBy(['user' => $user, 'deletedAt' => null]);
    }

    /**
     * The user's todo with this key, or `null`: also for a key in any but its canonical form
     * (ADR-031), so `ZEN6` and `zen00006` find nothing.
     */
    public function findVisible(User $user, string $key): ?Todo
    {
        $number = $this->keys->parse($key);
        if (null === $number) {
            return null;
        }

        return $this->findOneBy(['user' => $user, 'number' => $number, 'deletedAt' => null]);
    }
}
