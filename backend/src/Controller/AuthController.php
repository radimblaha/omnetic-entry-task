<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\User;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * Login and the logged-in user (ADR-030, ADR-031). The password check is `json_login` on the
 * firewall; these actions run only after it has succeeded.
 */
final class AuthController
{
    /** Runs after `json_login` has authenticated the user (ADR-030). */
    #[Route('/api/login', name: 'api_login', methods: ['POST'])]
    public function login(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse(['username' => $user->getUsername()]);
    }

    /** Handled by the firewall's logout; the route only has to exist. */
    #[Route('/api/logout', name: 'api_logout', methods: ['POST'])]
    public function logout(): never
    {
        throw new \LogicException('The firewall handles logout.');
    }

    #[Route('/api/me', name: 'api_me', methods: ['GET'])]
    #[IsGranted('IS_AUTHENTICATED')]
    public function me(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse(['username' => $user->getUsername()]);
    }
}
