<?php

declare(strict_types=1);

namespace App\Dto;

use OpenApi\Attributes as OA;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * The body of `POST /api/todos`. The messages are the copy the frontend shows for the same rules,
 * word for word; each field gets one, the first rule it breaks. `Length` counts Unicode code
 * points, as the frontend does.
 *
 * A NUL character is refused: PostgreSQL would store the text only up to it, so the stored todo
 * would differ from the answer. The app's fields never send one, so the frontend has no copy for it.
 */
#[OA\Schema(required: ['title'])]
final class CreateTodoRequest
{
    // The `''` default lets a missing title fail `NotBlank`. `/D` keeps `$` from matching before a
    // final line feed.
    #[Assert\Sequentially([
        new Assert\NotBlank(message: 'The field is mandatory'),
        new Assert\Regex(pattern: '/^[^\r\n]*$/D', message: 'Use a single line.'),
        new Assert\Regex(pattern: '/\x00/', message: 'Remove the NUL character (U+0000).', match: false),
        new Assert\Length(max: 255, maxMessage: 'Use at most 255 characters.'),
    ])]
    #[OA\Property(description: 'Trimmed. One line of at most 255 characters.', maxLength: 255, minLength: 1, example: 'Buy milk')]
    public string $title = '' {
        set => mb_trim($value);
    }

    #[Assert\Sequentially([
        new Assert\Regex(pattern: '/\x00/', message: 'Remove the NUL character (U+0000).', match: false),
        new Assert\Length(max: 5000, maxMessage: 'Use at most 5,000 characters.'),
    ])]
    #[OA\Property(description: 'Trimmed; empty is stored as `null`. At most 5,000 characters.', maxLength: 5000, example: 'Two litres, skimmed')]
    public ?string $description = null {
        set {
            $value = null === $value ? null : mb_trim($value);
            $this->description = '' === $value ? null : $value;
        }
    }
}
