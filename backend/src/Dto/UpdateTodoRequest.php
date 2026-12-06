<?php

declare(strict_types=1);

namespace App\Dto;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * The body of `PATCH /api/todos/{key}` (ADR-031): only the fields it has change.
 *
 * The properties have no defaults, so a field the body leaves out stays uninitialized: `has()`
 * tells it apart from one sent as `null`. The validator reads an uninitialized property as `null`,
 * which the rules let through. The title cannot be removed, so it is a `string`: `"title": null`
 * fails as the wrong type. The rules and messages are those of CreateTodoRequest.
 */
final class UpdateTodoRequest
{
    #[Assert\Sequentially([
        new Assert\NotBlank(message: 'The field is mandatory', allowNull: true),
        new Assert\Regex(pattern: '/^[^\r\n]*$/D', message: 'Use a single line.'),
        new Assert\Length(max: 255, maxMessage: 'Use at most 255 characters.'),
    ])]
    public string $title {
        set => mb_trim($value);
    }

    /** `null`, empty or only spaces removes the description. */
    #[Assert\Length(max: 5000, maxMessage: 'Use at most 5,000 characters.')]
    public ?string $description {
        set {
            $value = null === $value ? null : mb_trim($value);
            $this->description = '' === $value ? null : $value;
        }
    }

    public bool $completed;

    /** Whether the body has the field, `null` included. */
    public function has(string $field): bool
    {
        return new \ReflectionProperty($this, $field)->isInitialized($this);
    }
}
