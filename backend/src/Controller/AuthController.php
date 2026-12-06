<?php

declare(strict_types=1);

namespace App\Controller;

use App\Dto\RegisterRequest;
use App\Dto\UserResponse;
use App\Entity\TodoCounter;
use App\Entity\User;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Clock\ClockInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\HttpKernel\Attribute\RateLimit;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\PasswordHasher\Hasher\PasswordHasherFactoryInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Symfony\Component\Validator\ConstraintViolation;
use Symfony\Component\Validator\ConstraintViolationList;
use Symfony\Component\Validator\Exception\ValidationFailedException;

/**
 * Registration, login and the logged-in user (ADR-021, ADR-030, ADR-031). The password check at
 * login is `json_login` on the firewall; the login action runs only after it has succeeded.
 */
final class AuthController
{
    private const USERNAME_TAKEN = 'This username is already taken.';

    /**
     * Creates the account and logs it in. `#[MapRequestPayload]` answers an invalid body with 422
     * and the field errors (ADR-031) before this runs.
     *
     * `#[RateLimit]` counts the attempt per client IP (its default key: the IP, or its /64 network
     * for IPv6, and the path) before the body is read, so an invalid attempt counts as well. Over
     * the limit, it is a 429 with `Retry-After` (ADR-019).
     */
    #[Route('/api/register', name: 'api_register', methods: ['POST'])]
    #[RateLimit('registration')]
    public function register(
        #[MapRequestPayload(validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] RegisterRequest $request,
        PasswordHasherFactoryInterface $hashers,
        EntityManagerInterface $entityManager,
        Security $security,
        ClockInterface $clock,
    ): JsonResponse {
        // `User` takes the hash in its constructor, so the hasher is asked for directly instead of
        // through `UserPasswordHasherInterface`, which wants a user first.
        $hash = $hashers->getPasswordHasher(User::class)->hash($request->password);
        $user = new User($request->username, $hash, $clock->now());

        // The counter the todo numbers come from (ADR-032), in the same transaction as the user.
        $entityManager->persist($user);
        $entityManager->persist(new TodoCounter($user));
        try {
            $entityManager->flush();
        } catch (UniqueConstraintViolationException) {
            // Two registrations with the same name at once: both passed `UniqueEntity`, the
            // database's unique index stops the second.
            throw self::usernameTaken($request);
        }

        // Renews the session ID, as a login does (ADR-030).
        $security->login($user);

        return new JsonResponse(UserResponse::fromUser($user), Response::HTTP_CREATED);
    }

    /** Runs after `json_login` has authenticated the user (ADR-030). */
    #[Route('/api/login', name: 'api_login', methods: ['POST'])]
    public function login(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse(UserResponse::fromUser($user));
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
        return new JsonResponse(UserResponse::fromUser($user));
    }

    /**
     * The same 422 that `UniqueEntity` gives, so the client gets one answer for both cases.
     * ProblemDetailsListener turns the violations into the field errors.
     */
    private static function usernameTaken(RegisterRequest $request): UnprocessableEntityHttpException
    {
        $violation = new ConstraintViolation(self::USERNAME_TAKEN, null, [], $request, 'username', $request->username);

        return new UnprocessableEntityHttpException(
            previous: new ValidationFailedException($request, new ConstraintViolationList([$violation])),
        );
    }
}
