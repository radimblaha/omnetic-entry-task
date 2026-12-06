<?php

declare(strict_types=1);

namespace App\Dto;

use App\Entity\User;
use OpenApi\Attributes as OA;
use Symfony\Bridge\Doctrine\Validator\Constraints\UniqueEntity;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * The body of `POST /api/register`, with the rules from ADR-021. The messages are the copy the
 * frontend shows for the same rules, word for word.
 *
 * Each property's rules run in `Sequentially`, so a field gets one message: the first rule it
 * breaks (empty, then length, then characters). `Length` counts Unicode code points, its default
 * `countUnit`, so an emoji is one character, as in the frontend.
 *
 * The `''` defaults let the validator read a field the body left out, which then fails `NotBlank`;
 * `UniqueEntity` reads the properties by reflection and needs them initialized as well.
 */
#[UniqueEntity(
    fields: ['username'],
    message: 'This username is already taken.',
    entityClass: User::class,
    errorPath: 'username',
)]
// `required` by hand: the documentation would read the `''` defaults as optional fields.
#[OA\Schema(required: ['username', 'password'])]
final class RegisterRequest
{
    #[Assert\Sequentially([
        new Assert\NotBlank(message: 'The field is mandatory'),
        new Assert\Length(min: 3, max: 32, minMessage: 'Use 3 to 32 characters.', maxMessage: 'Use 3 to 32 characters.'),
        new Assert\Regex(
            pattern: '/^[a-z0-9](?:[a-z0-9._-]{1,30})[a-z0-9]$/',
            message: 'Use only lowercase letters a–z, digits and . _ -, starting and ending with a letter or digit.',
        ),
    ])]
    #[OA\Property(
        description: 'Trimmed. 3 to 32 characters: lowercase letters a–z, digits and . _ -, starting and ending with a letter or digit. Must not be taken.',
        maxLength: 32,
        minLength: 3,
        pattern: '^[a-z0-9](?:[a-z0-9._-]{1,30})[a-z0-9]$',
        example: 'anette.black',
    )]
    public string $username = '' {
        set => trim($value);
    }

    // Normalized to NFC, never trimmed (ADR-021). `NotBlank` lets spaces through: it fails only an
    // empty string.
    #[OA\Property(
        description: '15 to 128 Unicode code points, normalized to NFC, never trimmed.',
        format: 'password',
        maxLength: 128,
        minLength: 15,
    )]
    #[Assert\Sequentially([
        new Assert\NotBlank(message: 'The field is mandatory'),
        new Assert\Length(min: 15, max: 128, minMessage: 'Use at least 15 characters.', maxMessage: 'Use at most 128 characters.'),
    ])]
    public string $password = '' {
        set {
            // Fails only for invalid UTF-8, which a decoded JSON string never is.
            $normalized = \Normalizer::normalize($value, \Normalizer::FORM_C);
            $this->password = \is_string($normalized) ? $normalized : $value;
        }
    }
}
