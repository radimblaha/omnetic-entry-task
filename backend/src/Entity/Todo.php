<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\TodoRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * A todo (ADR-023, ADR-024, ADR-032). Its key, such as ZEN00006, is built from `number` when it
 * is shown (ADR-012). The unique index includes deleted todos, so a number is never reused.
 */
#[ORM\Entity(repositoryClass: TodoRepository::class)]
#[ORM\Table(name: 'todos')]
#[ORM\UniqueConstraint(name: 'todos_user_number_unique', columns: ['user_id', 'number'])]
class Todo
{
    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    #[ORM\GeneratedValue(strategy: 'CUSTOM')]
    #[ORM\CustomIdGenerator('doctrine.uuid_generator')]
    private ?Uuid $id = null;

    #[ORM\ManyToOne(targetEntity: User::class)]
    #[ORM\JoinColumn(name: 'user_id', nullable: false, onDelete: 'CASCADE')]
    private User $user;

    #[ORM\Column]
    private int $number;

    #[ORM\Column(length: 255)]
    private string $title;

    /** At most 5,000 characters, checked by the application (ADR-023). */
    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $description;

    /** `null` while the todo is not completed. */
    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $completedAt = null;

    /** `null` unless the todo was deleted (soft delete, ADR-024). */
    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $deletedAt = null;

    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE)]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE)]
    private \DateTimeImmutable $updatedAt;

    public function __construct(User $user, int $number, string $title, ?string $description, \DateTimeImmutable $createdAt)
    {
        $this->user = $user;
        $this->number = $number;
        $this->title = $title;
        $this->description = $description;
        $this->createdAt = $createdAt;
        $this->updatedAt = $createdAt;
    }

    public function rename(string $title, \DateTimeImmutable $now): void
    {
        $this->title = $title;
        $this->updatedAt = $now;
    }

    /** `null` removes the description. */
    public function describe(?string $description, \DateTimeImmutable $now): void
    {
        $this->description = $description;
        $this->updatedAt = $now;
    }

    /** Completing a completed todo keeps the time it was first completed (ADR-031). */
    public function complete(\DateTimeImmutable $now): void
    {
        if (null !== $this->completedAt) {
            return;
        }
        $this->completedAt = $now;
        $this->updatedAt = $now;
    }

    public function reopen(\DateTimeImmutable $now): void
    {
        if (null === $this->completedAt) {
            return;
        }
        $this->completedAt = null;
        $this->updatedAt = $now;
    }

    /** Soft delete (ADR-024): the row and its number stay, so the number is never given out again. */
    public function delete(\DateTimeImmutable $now): void
    {
        $this->deletedAt = $now;
        $this->updatedAt = $now;
    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getNumber(): int
    {
        return $this->number;
    }

    public function getTitle(): string
    {
        return $this->title;
    }

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function getCompletedAt(): ?\DateTimeImmutable
    {
        return $this->completedAt;
    }

    public function getDeletedAt(): ?\DateTimeImmutable
    {
        return $this->deletedAt;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getUpdatedAt(): \DateTimeImmutable
    {
        return $this->updatedAt;
    }
}
