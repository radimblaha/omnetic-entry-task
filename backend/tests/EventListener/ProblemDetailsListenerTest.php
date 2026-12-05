<?php

declare(strict_types=1);

namespace App\Tests\EventListener;

use App\EventListener\ProblemDetailsListener;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\HttpKernelInterface;

/**
 * The listener on its own, for the branches the functional tests cannot reach:
 * the test environment runs in debug mode, and no route throws a plain exception.
 */
final class ProblemDetailsListenerTest extends TestCase
{
    public function testAnUnexpectedExceptionIsAnInternalServerError(): void
    {
        $problem = $this->handle(new ProblemDetailsListener(debug: true), new \RuntimeException('Boom'));

        self::assertSame(500, $problem['status']);
        self::assertSame('Internal Server Error', $problem['title']);
        self::assertSame('Boom', $problem['detail']);
    }

    public function testTheMessageIsLeftOutWithoutDebug(): void
    {
        $problem = $this->handle(new ProblemDetailsListener(debug: false), new \RuntimeException('SQLSTATE secret'));

        self::assertSame(['type' => 'about:blank', 'title' => 'Internal Server Error', 'status' => 500], $problem);
    }

    public function testAnHttpExceptionKeepsItsStatusAndHeaders(): void
    {
        $event = $this->event(new TooManyRequestsHttpException(30));

        (new ProblemDetailsListener(debug: false))($event);

        $response = $event->getResponse();
        self::assertNotNull($response);
        self::assertSame(429, $response->getStatusCode());
        self::assertSame('30', $response->headers->get('Retry-After'));
        self::assertSame('application/problem+json', $response->headers->get('Content-Type'));
    }

    public function testAMessageWithInvalidUtf8IsStillAProblem(): void
    {
        $problem = $this->handle(new ProblemDetailsListener(debug: true), new \RuntimeException("Bad byte \xB1"));

        self::assertSame(500, $problem['status']);
        self::assertSame("Bad byte \u{FFFD}", $problem['detail']);
    }

    /**
     * @return array<mixed>
     */
    private function handle(ProblemDetailsListener $listener, \Throwable $exception): array
    {
        $event = $this->event($exception);
        $listener($event);

        $content = $event->getResponse()?->getContent();
        self::assertIsString($content);
        $problem = json_decode($content, true, flags: \JSON_THROW_ON_ERROR);
        self::assertIsArray($problem);

        return $problem;
    }

    private function event(\Throwable $exception): ExceptionEvent
    {
        return new ExceptionEvent(
            $this->createStub(HttpKernelInterface::class),
            Request::create('/api/anything'),
            HttpKernelInterface::MAIN_REQUEST,
            $exception,
        );
    }
}
