<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * Turns every error into a Problem Details response (RFC 9457, ADR-031).
 *
 * Runs after Symfony's ErrorListener has logged the exception (priority 0)
 * and before it would render its own error page (priority -128).
 */
#[AsEventListener(event: KernelEvents::EXCEPTION, priority: -64)]
final class ProblemDetailsListener
{
    public function __construct(
        #[Autowire('%kernel.debug%')]
        private readonly bool $debug,
    ) {
    }

    public function __invoke(ExceptionEvent $event): void
    {
        $exception = $event->getThrowable();

        $status = Response::HTTP_INTERNAL_SERVER_ERROR;
        $headers = [];
        if ($exception instanceof HttpExceptionInterface) {
            $status = $exception->getStatusCode();
            $headers = $exception->getHeaders();
        }

        // A problem without a type of its own uses "about:blank", and its
        // title is the HTTP status phrase (RFC 9457, section 4.2.1).
        $problem = [
            'type' => 'about:blank',
            'title' => Response::$statusTexts[$status] ?? 'Unknown Error',
            'status' => $status,
        ];

        // The exception message can reveal internals, so only in debug mode.
        if ($this->debug && '' !== $exception->getMessage()) {
            $problem['detail'] = $exception->getMessage();
        }

        $headers['Content-Type'] = 'application/problem+json';

        $response = new JsonResponse(null, $status, $headers);
        // A message with invalid UTF-8 (debug mode only) would otherwise make the
        // encoding throw, and the error would not come back as a problem.
        $response->setEncodingOptions($response->getEncodingOptions() | \JSON_INVALID_UTF8_SUBSTITUTE);
        $response->setData($problem);
        $event->setResponse($response);
    }
}
