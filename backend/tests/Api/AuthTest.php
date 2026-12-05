<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\User;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Cache\CacheItemPoolInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\BrowserKit\Cookie;
use Symfony\Component\PasswordHasher\Hasher\PasswordHasherFactoryInterface;

/**
 * Login, logout and the logged-in user (ADR-019, ADR-030, ADR-031), as checked before phase 2
 * (docs/analysis/05-login-session-and-csrf.md).
 *
 * The test environment keeps sessions in Symfony's mock storage, not in PostgreSQL; the analysis
 * also checks the stored sessions against the running stack.
 */
final class AuthTest extends WebTestCase
{
    private const PASSWORD = 'correct horse battery';

    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = self::createClient();
        $this->connection()->executeStatement('DELETE FROM users');
        // The attempt limits count per username and IP, and per IP, across tests.
        $limiterCache = self::getContainer()->get('cache.rate_limiter');
        self::assertInstanceOf(CacheItemPoolInterface::class, $limiterCache);
        self::assertTrue($limiterCache->clear());

        $this->addUser('anette.black');
        $this->addUser('eddie.brown');
    }

    protected function tearDown(): void
    {
        $this->connection()->executeStatement('DELETE FROM users');
        parent::tearDown();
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

        // The right password does not get through either until the minute is over.
        $this->login('anette.black');
        self::assertResponseStatusCodeSame(429);
    }

    private function login(string $username, string $password = self::PASSWORD): void
    {
        $this->client->request(
            'POST',
            '/api/login',
            server: $this->fromTheApp() + ['CONTENT_TYPE' => 'application/json'],
            content: json_encode(['username' => $username, 'password' => $password], \JSON_THROW_ON_ERROR),
        );
    }

    /**
     * The `Origin` a browser sends from the app; without it the CSRF check answers 403.
     *
     * @return array<string, string>
     */
    private function fromTheApp(): array
    {
        return ['HTTP_ORIGIN' => 'http://localhost'];
    }

    private function sessionId(): ?string
    {
        return $this->client->getCookieJar()->get('MOCKSESSID')?->getValue();
    }

    /**
     * @return array<mixed>
     */
    private function json(): array
    {
        $content = $this->client->getResponse()->getContent();
        self::assertIsString($content);
        $data = json_decode($content, true, flags: \JSON_THROW_ON_ERROR);
        self::assertIsArray($data);

        return $data;
    }

    private function addUser(string $username): void
    {
        $hashers = self::getContainer()->get(PasswordHasherFactoryInterface::class);
        self::assertInstanceOf(PasswordHasherFactoryInterface::class, $hashers);
        $entityManager = self::getContainer()->get(EntityManagerInterface::class);
        self::assertInstanceOf(EntityManagerInterface::class, $entityManager);

        $hash = $hashers->getPasswordHasher(User::class)->hash(self::PASSWORD);
        $entityManager->persist(new User($username, $hash, new \DateTimeImmutable()));
        $entityManager->flush();
    }

    private function connection(): Connection
    {
        $connection = self::getContainer()->get(Connection::class);
        self::assertInstanceOf(Connection::class, $connection);

        return $connection;
    }
}
