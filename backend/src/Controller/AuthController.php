<?php

declare(strict_types=1);

namespace App\Controller;

use App\Dto\RegisterRequest;
use App\Dto\UserResponse;
use App\Entity\TodoCounter;
use App\Entity\User;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Nelmio\ApiDocBundle\Attribute\Model;
use OpenApi\Attributes as OA;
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
#[OA\Tag(name: 'Auth')]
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
    #[OA\Post(
        summary: 'Create an account and log in',
        description: 'Starts a session (cookie) as the new user. Limited to 10 attempts per hour per client IP.',
        responses: [
            new OA\Response(response: 201, description: 'The account is created and logged in.', content: new Model(type: UserResponse::class)),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(response: 403, ref: '#/components/responses/Forbidden'),
            new OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType'),
            new OA\Response(response: 422, ref: '#/components/responses/ValidationFailed'),
            new OA\Response(response: 429, ref: '#/components/responses/TooManyRequests'),
        ],
    )]
    public function register(
        #[MapRequestPayload(acceptFormat: 'json', validationFailedStatusCode: Response::HTTP_UNPROCESSABLE_ENTITY)] RegisterRequest $request,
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
    #[OA\Post(
        summary: 'Log in',
        description: 'Starts a session (cookie). A wrong username and a wrong password get the same 401. The username is compared as sent: trim it first. Send the password normalized to NFC.',
        requestBody: new OA\RequestBody(required: true, content: new OA\JsonContent(
            required: ['username', 'password'],
            properties: [
                new OA\Property(property: 'username', type: 'string', example: 'anette.black'),
                new OA\Property(property: 'password', type: 'string', format: 'password'),
            ],
            type: 'object',
        )),
        responses: [
            new OA\Response(response: 200, description: 'Logged in.', content: new Model(type: UserResponse::class)),
            new OA\Response(response: 400, ref: '#/components/responses/BadRequest'),
            new OA\Response(
                response: 401,
                description: 'Wrong username or password.',
                content: new OA\MediaType(mediaType: 'application/problem+json', schema: new OA\Schema(ref: '#/components/schemas/Problem')),
            ),
            new OA\Response(response: 403, ref: '#/components/responses/Forbidden'),
            new OA\Response(response: 415, ref: '#/components/responses/UnsupportedMediaType'),
            new OA\Response(response: 429, ref: '#/components/responses/TooManyRequests'),
        ],
    )]
    public function login(#[CurrentUser] User $user): JsonResponse
    {
        return new JsonResponse(UserResponse::fromUser($user));
    }

    /** Handled by the firewall's logout; the route only has to exist. */
    #[Route('/api/logout', name: 'api_logout', methods: ['POST'])]
    #[OA\Post(
        summary: 'Log out',
        description: 'Deletes the session and its cookie. Answers 204 also without a session.',
        responses: [
            new OA\Response(response: 204, description: 'Logged out.'),
            new OA\Response(response: 403, ref: '#/components/responses/Forbidden'),
        ],
    )]
    public function logout(): never
    {
        throw new \LogicException('The firewall handles logout.');
    }

    #[Route('/api/me', name: 'api_me', methods: ['GET'])]
    #[OA\Get(
        summary: 'The logged-in user',
        security: [['session' => []]],
        responses: [
            new OA\Response(response: 200, description: 'The logged-in user.', content: new Model(type: UserResponse::class)),
            new OA\Response(response: 401, ref: '#/components/responses/Unauthorized'),
        ],
    )]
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
