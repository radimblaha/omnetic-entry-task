<?php

declare(strict_types=1);

namespace App\Todo;

use App\Entity\Todo;
use App\Entity\User;
use App\TodoKey\TodoKeyFormat;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Clock\ClockInterface;

/**
 * Creates a todo with the next number from the user's counter (ADR-009, ADR-013, ADR-032).
 */
final readonly class TodoCreator
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private TodoKeyFormat $keys,
        private ClockInterface $clock,
    ) {
    }

    /**
     * @throws KeyLimitReachedHttpException when every number the key format can show is used
     */
    public function create(User $user, string $title, ?string $description): Todo
    {
        $userId = $user->getId()?->toRfc4122() ?? throw new \LogicException('The user is not stored yet.');

        // One statement both takes the next number and locks the user's counter row until the
        // transaction ends, so two requests at once get different numbers. A failed insert rolls
        // the number back with it. The `<` condition stops at the last number a key can show.
        $todo = $this->entityManager->wrapInTransaction(function (EntityManagerInterface $entityManager) use ($userId, $user, $title, $description): ?Todo {
            $number = $entityManager->getConnection()->fetchOne(
                'UPDATE todo_counters SET last_number = last_number + 1 WHERE user_id = :user AND last_number < :max RETURNING last_number',
                ['user' => $userId, 'max' => $this->keys->maxNumber()],
            );
            if (false === $number) {
                // Returned, not thrown: an exception here would close the EntityManager.
                return null;
            }
            if (!\is_int($number)) {
                throw new \UnexpectedValueException('The todo counter returned no whole number.');
            }

            $todo = new Todo($user, $number, $title, $description, $this->clock->now());
            $entityManager->persist($todo);

            return $todo;
        });

        if (null === $todo) {
            $counterExists = false !== $this->entityManager->getConnection()->fetchOne(
                'SELECT 1 FROM todo_counters WHERE user_id = :user',
                ['user' => $userId],
            );
            if (!$counterExists) {
                throw new \LogicException('The user has no todo counter.');
            }

            throw new KeyLimitReachedHttpException($this->keys->format($this->keys->maxNumber()));
        }

        return $todo;
    }
}
