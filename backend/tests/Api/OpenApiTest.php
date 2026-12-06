<?php

declare(strict_types=1);

namespace App\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/**
 * The OpenAPI document (ADR-011) lists every answer of the auth endpoints that a client has to
 * handle (ADR-031).
 */
final class OpenApiTest extends WebTestCase
{
    /**
     * @param list<string> $statuses
     */
    #[DataProvider('operations')]
    public function testAnOperationDocumentsItsAnswers(string $path, string $method, array $statuses): void
    {
        $responses = self::at(self::document(), 'paths', $path, $method, 'responses');
        self::assertIsArray($responses);

        self::assertSame($statuses, array_map('strval', array_keys($responses)));
    }

    /**
     * @return iterable<string, array{string, string, list<string>}>
     */
    public static function operations(): iterable
    {
        yield 'register' => ['/api/register', 'post', ['201', '400', '403', '415', '422', '429']];
        yield 'login' => ['/api/login', 'post', ['200', '400', '401', '403', '415', '429']];
        yield 'logout' => ['/api/logout', 'post', ['204', '403']];
        yield 'me' => ['/api/me', 'get', ['200', '401']];
    }

    public function testTheBodiesHaveSchemas(): void
    {
        $schemas = self::at(self::document(), 'components', 'schemas');

        self::assertSame(['username'], self::at($schemas, 'UserResponse', 'required'));
        self::assertSame(['username', 'password'], self::at($schemas, 'RegisterRequest', 'required'));
        self::assertSame(['type', 'title', 'status'], self::at($schemas, 'Problem', 'required'));
    }

    public function testAFailedLoginIsAProblem(): void
    {
        $content = self::at(self::document(), 'paths', '/api/login', 'post', 'responses', '401', 'content');
        self::assertIsArray($content);

        self::assertSame(['application/problem+json'], array_keys($content));
    }

    /** The value under the keys, failing the test where one is missing. */
    private static function at(mixed $data, string ...$keys): mixed
    {
        foreach ($keys as $key) {
            self::assertIsArray($data);
            self::assertArrayHasKey($key, $data);
            $data = $data[$key];
        }

        return $data;
    }

    private static function document(): mixed
    {
        $client = self::createClient();
        $client->request('GET', '/api/doc.json');
        self::assertResponseIsSuccessful();
        $content = $client->getResponse()->getContent();
        self::assertIsString($content);
        $document = json_decode($content, true, flags: \JSON_THROW_ON_ERROR);
        self::assertIsArray($document);

        /* @var array<string, mixed> $document */
        return $document;
    }
}
