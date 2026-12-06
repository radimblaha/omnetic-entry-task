<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\UnsupportedMediaTypeHttpException;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * The API accepts only JSON (ADR-028, ADR-031): a `POST`, `PUT` or `PATCH` to `/api/` whose
 * `Content-Type` is not JSON gets a 415. Logout has no body, so it needs no `Content-Type`.
 *
 * It runs after the router (priority 32), which sets the route, and before the firewall
 * (priority 8): `json_login` skips a request that is not JSON, so without this a form body would
 * reach the login controller unauthenticated.
 */
#[AsEventListener(event: KernelEvents::REQUEST, priority: 15)]
final class JsonRequestListener
{
    private const METHODS_WITH_A_BODY = ['POST', 'PUT', 'PATCH'];

    public function __invoke(RequestEvent $event): void
    {
        $request = $event->getRequest();
        if (!$event->isMainRequest()
            || !\in_array($request->getMethod(), self::METHODS_WITH_A_BODY, true)
            || !str_starts_with($request->getPathInfo(), '/api/')
            || 'api_logout' === $request->attributes->get('_route')
        ) {
            return;
        }

        // `getContentTypeFormat()` ignores parameters such as `charset`.
        if ('json' !== $request->getContentTypeFormat()) {
            throw new UnsupportedMediaTypeHttpException('The request body must be JSON (Content-Type: application/json).');
        }
    }
}
