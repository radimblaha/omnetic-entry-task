<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Security\Csrf\CsrfToken;
use Symfony\Component\Security\Csrf\CsrfTokenManagerInterface;

/**
 * CSRF protection for every state-changing API request, login and logout included (ADR-028):
 * Symfony's stateless check of the `Sec-Fetch-Site`, `Origin` and `Referer` headers, plus a
 * rejected `Origin: null`. A request without any of these headers is rejected by Symfony.
 *
 * It runs before the firewall (priority 8), because `json_login` checks the password there,
 * before any controller, so `#[IsCsrfTokenValid]` on a controller would come too late for login.
 */
#[AsEventListener(event: KernelEvents::REQUEST, priority: 16)]
final class SameOriginListener
{
    /** Listed in `framework.csrf_protection.stateless_token_ids`. */
    public const TOKEN_ID = 'api';

    public function __construct(
        private readonly CsrfTokenManagerInterface $csrfTokenManager,
    ) {
    }

    public function __invoke(RequestEvent $event): void
    {
        $request = $event->getRequest();
        if (!$event->isMainRequest() || $request->isMethodSafe() || !str_starts_with($request->getPathInfo(), '/api/')) {
            return;
        }

        // Symfony treats `Origin: null` as a missing header and falls back to `Referer`. A browser
        // sends `null` only in special cases such as sandboxed iframes and cross-origin redirects,
        // so it is no evidence that the request came from us (ADR-028).
        if ('null' === $request->headers->get('Origin')) {
            throw new AccessDeniedHttpException('The request does not come from this application.');
        }

        // For a stateless token ID the manager gives the cookie name as the token's value, and
        // that value tells it there is no double-submit token: only the headers are checked.
        $cookieName = $this->csrfTokenManager->getToken(self::TOKEN_ID)->getValue();
        if (!$this->csrfTokenManager->isTokenValid(new CsrfToken(self::TOKEN_ID, $cookieName))) {
            throw new AccessDeniedHttpException('The request does not come from this application.');
        }

        // The manager also leaves the method it used in a request attribute named after the cookie,
        // and Symfony's response listener stores it in the session, so that a session that used
        // double-submit cannot fall back to the headers. We never use double-submit, so it adds
        // nothing here; and stored after logout, it would turn the emptied session into a new one.
        $request->attributes->remove($cookieName);
    }
}
