<?php

declare(strict_types=1);

namespace App\Dto;

use App\Entity\User;

/** The user as the API returns it: from registration, login and `GET /api/me`. */
final readonly class UserResponse
{
    public function __construct(
        public string $username,
    ) {
    }

    public static function fromUser(User $user): self
    {
        return new self($user->getUsername());
    }
}
