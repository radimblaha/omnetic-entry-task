<?php

declare(strict_types=1);

namespace App\Dto;

use App\Entity\Todo;
use App\TodoKey\TodoKeyFormat;
use OpenApi\Attributes as OA;

/**
 * A todo as the API returns it (ADR-031): the key instead of any internal ID, `completed` from
 * `completedAt`, and times in UTC.
 */
// Every field is always sent, `null` included; the documentation would list the nullable ones as
// optional without this.
#[OA\Schema(required: ['key', 'title', 'description', 'completed', 'completedAt', 'createdAt'])]
final readonly class TodoResponse
{
    private const TIME_FORMAT = 'Y-m-d\TH:i:s\Z';

    public function __construct(
        #[OA\Property(example: 'ZEN00001')]
        public string $key,
        public string $title,
        public ?string $description,
        public bool $completed,
        #[OA\Property(format: 'date-time')]
        public ?string $completedAt,
        #[OA\Property(format: 'date-time')]
        public string $createdAt,
    ) {
    }

    public static function fromTodo(Todo $todo, TodoKeyFormat $keys): self
    {
        $completedAt = $todo->getCompletedAt();

        return new self(
            $keys->format($todo->getNumber()),
            $todo->getTitle(),
            $todo->getDescription(),
            null !== $completedAt,
            null === $completedAt ? null : self::utc($completedAt),
            self::utc($todo->getCreatedAt()),
        );
    }

    private static function utc(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format(self::TIME_FORMAT);
    }
}
