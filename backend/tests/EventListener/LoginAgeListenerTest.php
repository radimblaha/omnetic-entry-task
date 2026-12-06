<?php

declare(strict_types=1);

namespace App\Tests\EventListener;

use App\EventListener\LoginAgeListener;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Clock\MockClock;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Session\Session;
use Symfony\Component\HttpFoundation\Session\Storage\MockArraySessionStorage;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\HttpKernelInterface;

/**
 * The cases `LoginAgeTest` cannot reach through the API: sessions the listener did not write.
 */
final class LoginAgeListenerTest extends TestCase
{
    public function testALoginWithoutItsTimeIsEnded(): void
    {
        // For example a session from before the 30-day check existed: it would never end.
        $session = $this->sessionWith(['_security_main' => 'a serialized token']);

        $this->handle($session);

        self::assertFalse($session->has('_security_main'));
    }

    public function testALoginWithAnUnreadableTimeIsEnded(): void
    {
        $session = $this->sessionWith(['_security_main' => 'a serialized token', LoginAgeListener::SESSION_KEY => 'yesterday']);

        $this->handle($session);

        self::assertFalse($session->has('_security_main'));
    }

    public function testASessionWithoutALoginIsKept(): void
    {
        $session = $this->sessionWith(['something' => 'else']);

        $this->handle($session);

        self::assertSame('else', $session->get('something'));
    }

    /**
     * @param array<string, mixed> $attributes
     */
    private function sessionWith(array $attributes): Session
    {
        $session = new Session(new MockArraySessionStorage());
        foreach ($attributes as $name => $value) {
            $session->set($name, $value);
        }

        return $session;
    }

    private function handle(Session $session): void
    {
        $request = new Request();
        $request->setSession($session);
        $request->cookies->set($session->getName(), $session->getId());

        $kernel = $this->createStub(HttpKernelInterface::class);
        $listener = new LoginAgeListener(new MockClock());
        $listener->onRequest(new RequestEvent($kernel, $request, HttpKernelInterface::MAIN_REQUEST));
    }
}
