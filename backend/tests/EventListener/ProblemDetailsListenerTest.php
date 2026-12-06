<?php

declare(strict_types=1);

namespace App\Tests\EventListener;

use App\EventListener\ProblemDetailsListener;
use App\Todo\KeyLimitReachedHttpException;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\HttpKernel\HttpKernelInterface;
use Symfony\Component\Validator\ConstraintViolation;
use Symfony\Component\Validator\ConstraintViolationList;
use Symfony\Component\Validator\Exception\ValidationFailedException;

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

    public function testAPublicDetailIsShownWithoutDebug(): void
    {
        // Written for the user, so production shows it as well (the 409 when every key is used).
        $problem = $this->handle(new ProblemDetailsListener(debug: false), new KeyLimitReachedHttpException('ZEN99999'));

        self::assertSame([
            'type' => 'about:blank',
            'title' => 'Conflict',
            'status' => 409,
            'detail' => 'No more tasks can be created: all task numbers up to ZEN99999 are used.',
        ], $problem);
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

    public function testValidationErrorsBecomeFieldErrors(): void
    {
        $problem = $this->handle(new ProblemDetailsListener(debug: false), $this->validationFailed([
            'username' => 'The field is mandatory',
            'password' => 'Use at least 15 characters.',
        ]));

        self::assertSame([
            'type' => 'about:blank',
            'title' => 'Unprocessable Content',
            'status' => 422,
            'errors' => [
                ['detail' => 'The field is mandatory', 'pointer' => '#/username'],
                ['detail' => 'Use at least 15 characters.', 'pointer' => '#/password'],
            ],
        ], $problem);
    }

    public function testANestedPathBecomesANestedPointer(): void
    {
        $problem = $this->handle(new ProblemDetailsListener(debug: false), $this->validationFailed([
            'profile.color' => 'Pick a color.',
            '' => 'The whole body is wrong.',
        ]));

        self::assertSame([
            ['detail' => 'Pick a color.', 'pointer' => '#/profile/color'],
            ['detail' => 'The whole body is wrong.', 'pointer' => '#'],
        ], $problem['errors']);
    }

    public function testA422WithoutViolationsHasNoErrors(): void
    {
        $problem = $this->handle(new ProblemDetailsListener(debug: false), new UnprocessableEntityHttpException());

        self::assertSame(422, $problem['status']);
        self::assertArrayNotHasKey('errors', $problem);
    }

    /**
     * A 422 as `#[MapRequestPayload]` throws it: the violations are in the previous exception.
     *
     * @param array<string, string> $messages property path => message
     */
    private function validationFailed(array $messages): UnprocessableEntityHttpException
    {
        $violations = new ConstraintViolationList();
        foreach ($messages as $path => $message) {
            $violations->add(new ConstraintViolation($message, null, [], null, $path, null));
        }

        return new UnprocessableEntityHttpException('', new ValidationFailedException(null, $violations));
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
