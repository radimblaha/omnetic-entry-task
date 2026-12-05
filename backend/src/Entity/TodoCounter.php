<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

/**
 * The per-user counter that todo numbers come from (ADR-009, ADR-032).
 *
 * The entity exists so that migrations know the table. The application never loads it: the
 * counter is changed only with one SQL statement (`UPDATE … RETURNING`), so a stale value held
 * in memory can never be written back.
 */
#[ORM\Entity]
#[ORM\Table(name: 'todo_counters')]
class TodoCounter
{
    #[ORM\Id]
    #[ORM\OneToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'user_id', nullable: false, onDelete: 'CASCADE')]
    private User $user;

    /** The number of the user's newest todo; 0 before the first one. */
    #[ORM\Column]
    private int $lastNumber = 0;

    public function __construct(User $user)
    {
        $this->user = $user;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getLastNumber(): int
    {
        return $this->lastNumber;
    }
}
