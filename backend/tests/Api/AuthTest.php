<?php

declare(strict_types=1);

namespace App\Tests\Api;

use Symfony\Component\BrowserKit\Cookie;

/**
 * Login, logout and the logged-in user (ADR-019, ADR-030, ADR-031), as checked before phase 2
 * (docs/analysis/05-login-session-and-csrf.md).
 */
final class AuthTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->addUser('anette.black');
        $this->addUser('eddie.brown');
    }

    public function testLoginReturnsTheUserAndStartsASession(): void
    {
        $this->login('anette.black');

        self::assertResponseIsSuccessful();
        self::assertSame(['username' => 'anette.black'], $this->json());
        self::assertNotNull($this->sessionId());

        $this->client->request('GET', '/api/me');
        self::assertResponseIsSuccessful();
        self::assertSame(['username' => 'anette.black'], $this->json());
    }

    public function testMeWithoutASessionIsUnauthorized(): void
    {
        $this->client->request('GET', '/api/me');

        self::assertResponseStatusCodeSame(401);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
    }

    public function testAWrongPasswordAndAnUnknownUserGetTheSameAnswer(): void
    {
        $this->login('anette.black', 'wrong password');
        self::assertResponseStatusCodeSame(401);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        $wrongPassword = $this->client->getResponse()->getContent();

        $this->login('nobody.here');
        self::assertResponseStatusCodeSame(401);
        self::assertSame($wrongPassword, $this->client->getResponse()->getContent());
    }

    public function testLoginRenewsASessionIdTheClientBroughtAlong(): void
    {
        // Session fixation: an ID chosen before login must not become the logged-in session.
        $this->client->getCookieJar()->set(new Cookie('MOCKSESSID', 'chosen-by-someone-else'));

        $this->login('anette.black');

        self::assertResponseIsSuccessful();
        self::assertNotSame('chosen-by-someone-else', $this->sessionId());
    }

    public function testLoginAsAnotherUserRenewsTheSessionId(): void
    {
        $this->login('anette.black');
        $first = $this->sessionId();

        $this->login('eddie.brown');

        self::assertResponseIsSuccessful();
        self::assertNotSame($first, $this->sessionId());
    }

    public function testLogoutEndsTheSession(): void
    {
        $this->login('anette.black');

        $this->client->request('POST', '/api/logout', server: $this->fromTheApp());
        self::assertResponseStatusCodeSame(204);
        // The cookie is deleted; no new, empty session takes its place. This once failed: Symfony
        // stored the CSRF check's method in the session emptied by logout, which saved it as a new
        // session with a 30-day cookie. SameOriginListener now prevents that
        // (docs/analysis/05-login-session-and-csrf.md, "Logout and the CSRF strategy").
        self::assertNull($this->sessionId());

        $this->client->request('GET', '/api/me');
        self::assertResponseStatusCodeSame(401);
    }

    public function testTheSixthFailedLoginInAMinuteIsTooManyRequests(): void
    {
        for ($attempt = 1; $attempt <= 5; ++$attempt) {
            $this->login('anette.black', 'wrong password');
            self::assertResponseStatusCodeSame(401);
        }

        $this->login('anette.black', 'wrong password');
        self::assertResponseStatusCodeSame(429);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        self::assertSame(429, $this->json()['status']);
        // At least a minute, also when the window is about to end (see LoginFailureHandler).
        self::assertGreaterThanOrEqual(60, (int) $this->client->getResponse()->headers->get('Retry-After'));

        // The right password does not get through either until the minute is over.
        $this->login('anette.black');
        self::assertResponseStatusCodeSame(429);
    }
}
