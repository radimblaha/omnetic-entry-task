<?php

declare(strict_types=1);

namespace App\Security;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Core\Exception\TooManyLoginAttemptsAuthenticationException;
use Symfony\Component\Security\Http\Authentication\AuthenticationFailureHandlerInterface;

/**
 * A failed login as Problem Details (ADR-031): one generic 401 whether the username or the
 * password was wrong (ADR-019), and 429 with `Retry-After` when the attempt limit is reached.
 */
final class LoginFailureHandler implements AuthenticationFailureHandlerInterface
{
    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): Response
    {
        $tooMany = $exception instanceof TooManyLoginAttemptsAuthenticationException;
        $status = $tooMany ? Response::HTTP_TOO_MANY_REQUESTS : Response::HTTP_UNAUTHORIZED;
        $headers = ['Content-Type' => 'application/problem+json'];
        if ($tooMany) {
            $headers['Retry-After'] = (string) self::retryAfter($exception);
        }

        return new JsonResponse(
            ['type' => 'about:blank', 'title' => Response::$statusTexts[$status], 'status' => $status],
            $status,
            $headers,
        );
    }

    /**
     * Seconds until the next attempt. The exception only gives whole minutes, rounded up, and 0
     * in the last second of the window (`LoginThrottlingListener::getThreshold()`), so a client
     * waits at least a minute.
     */
    private static function retryAfter(TooManyLoginAttemptsAuthenticationException $exception): int
    {
        $minutes = $exception->getMessageData()['%minutes%'];

        return max(60, \is_int($minutes) ? $minutes * 60 : 0);
    }
}
