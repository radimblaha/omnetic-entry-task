<?php

declare(strict_types=1);

namespace App\EventListener;

use Psr\Clock\ClockInterface;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Security\Http\Event\LoginSuccessEvent;

/**
 * A login lasts 30 days from the moment the user logs in or registers (ADR-018). The cookie and
 * the stored session last as long, but NIST says cookie expiry "SHALL NOT be relied upon to
 * enforce session timeouts" (SP 800-63B rev. 4, section 5.1.1, quoted in ADR-018), so the login
 * time is kept in the session and checked here.
 *
 * The check runs just before the firewall (priority 8), which reads the user from the session:
 * an ended session is invalidated first, so the request goes on without a user and a protected
 * endpoint answers 401.
 */
final readonly class LoginAgeListener
{
    public const SESSION_KEY = 'zentask_logged_in_at';

    /** Where the firewall `main` keeps the logged-in user (`ContextListener`). */
    private const TOKEN_KEY = '_security_main';

    /** 30 days, the same as `cookie_lifetime` in framework.yaml. */
    public const MAX_AGE = 2_592_000;

    public function __construct(
        private ClockInterface $clock,
    ) {
    }

    #[AsEventListener]
    public function onLoginSuccess(LoginSuccessEvent $event): void
    {
        // A new login always starts the 30 days again, also as the same user.
        $event->getRequest()->getSession()->set(self::SESSION_KEY, $this->clock->now()->getTimestamp());
    }

    #[AsEventListener(event: KernelEvents::REQUEST, priority: 9)]
    public function onRequest(RequestEvent $event): void
    {
        $request = $event->getRequest();
        // Only a request that brought a session cookie: reading the session would start one.
        if (!$event->isMainRequest() || !$request->hasPreviousSession()) {
            return;
        }

        $session = $request->getSession();
        if (!$session->has(self::TOKEN_KEY)) {
            return;
        }

        // A login without a readable time, for example from before this check existed, is ended
        // too: it would otherwise never end.
        $loggedInAt = $session->get(self::SESSION_KEY);
        if (!\is_int($loggedInAt) || $this->clock->now()->getTimestamp() - $loggedInAt >= self::MAX_AGE) {
            $session->invalidate();
        }
    }
}
