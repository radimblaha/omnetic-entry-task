<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\Todo;
use App\Entity\TodoCounter;
use App\Entity\User;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Cache\CacheItemPoolInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\PasswordHasher\Hasher\PasswordHasherFactoryInterface;

/**
 * Tests against the API with the test database: no users before or after each test, and no
 * attempts counted by the rate limiters, which would otherwise carry over between tests.
 *
 * The test environment keeps sessions in Symfony's mock storage (cookie `MOCKSESSID`), not in
 * PostgreSQL; analysis 05 checks the stored sessions against the running stack.
 */
abstract class ApiTestCase extends WebTestCase
{
    protected const PASSWORD = 'correct horse battery';

    protected KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = self::createClient();
        $this->connection()->executeStatement('DELETE FROM users');
        $limiterCache = self::getContainer()->get('cache.rate_limiter');
        self::assertInstanceOf(CacheItemPoolInterface::class, $limiterCache);
        self::assertTrue($limiterCache->clear());
    }

    protected function tearDown(): void
    {
        $this->connection()->executeStatement('DELETE FROM users');
        parent::tearDown();
    }

    /**
     * A JSON request from the app: with the `Origin` a browser sends, without which the CSRF check
     * answers 403 (ADR-028). An array is encoded; a string is sent as it is.
     *
     * @param array<mixed>|string $body
     */
    protected function postJson(string $path, array|string $body): void
    {
        $this->client->request(
            'POST',
            $path,
            server: $this->fromTheApp() + ['CONTENT_TYPE' => 'application/json'],
            content: \is_string($body) ? $body : json_encode($body, \JSON_THROW_ON_ERROR),
        );
    }

    protected function login(string $username, string $password = self::PASSWORD): void
    {
        $this->postJson('/api/login', ['username' => $username, 'password' => $password]);
    }

    /**
     * @return array<string, string>
     */
    protected function fromTheApp(): array
    {
        return ['HTTP_ORIGIN' => 'http://localhost'];
    }

    protected function sessionId(): ?string
    {
        return $this->client->getCookieJar()->get('MOCKSESSID')?->getValue();
    }

    /**
     * @return array<mixed>
     */
    protected function json(): array
    {
        $content = $this->client->getResponse()->getContent();
        self::assertIsString($content);
        $data = json_decode($content, true, flags: \JSON_THROW_ON_ERROR);
        self::assertIsArray($data);

        return $data;
    }

    /** A user with their todo counter, as registration creates them (ADR-032). */
    protected function addUser(string $username, string $password = self::PASSWORD): User
    {
        $hashers = self::getContainer()->get(PasswordHasherFactoryInterface::class);
        self::assertInstanceOf(PasswordHasherFactoryInterface::class, $hashers);
        $entityManager = $this->entityManager();

        $hash = $hashers->getPasswordHasher(User::class)->hash($password);
        $user = new User($username, $hash, new \DateTimeImmutable());
        $entityManager->persist($user);
        $entityManager->persist(new TodoCounter($user));
        $entityManager->flush();

        return $user;
    }

    /**
     * A todo stored directly, without the counter: for tests of reading, not of creating.
     */
    protected function addTodo(User $user, int $number, string $title = 'A task', ?string $description = null, bool $deleted = false): Todo
    {
        $entityManager = $this->entityManager();
        $now = new \DateTimeImmutable('2026-12-06T08:15:00Z');
        $todo = new Todo($user, $number, $title, $description, $now);
        if ($deleted) {
            $todo->delete($now);
        }
        $entityManager->persist($todo);
        $entityManager->flush();

        return $todo;
    }

    /**
     * @param array<mixed>|string $body
     */
    protected function patchJson(string $path, array|string $body): void
    {
        $this->client->request(
            'PATCH',
            $path,
            server: $this->fromTheApp() + ['CONTENT_TYPE' => 'application/json'],
            content: \is_string($body) ? $body : json_encode($body, \JSON_THROW_ON_ERROR),
        );
    }

    protected function deleteFromTheApp(string $path): void
    {
        $this->client->request('DELETE', $path, server: $this->fromTheApp());
    }

    protected function entityManager(): EntityManagerInterface
    {
        $entityManager = self::getContainer()->get(EntityManagerInterface::class);
        self::assertInstanceOf(EntityManagerInterface::class, $entityManager);

        return $entityManager;
    }

    protected function connection(): Connection
    {
        $connection = self::getContainer()->get(Connection::class);
        self::assertInstanceOf(Connection::class, $connection);

        return $connection;
    }
}
