<?php

declare(strict_types=1);

namespace App\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/**
 * The OpenAPI document (ADR-011) lists every answer of the endpoints that a client has to handle
 * (ADR-031), and which of them need the session cookie.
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
        yield 'list todos' => ['/api/todos', 'get', ['200', '401']];
        yield 'create a todo' => ['/api/todos', 'post', ['201', '400', '401', '403', '409', '415', '422']];
        yield 'read a todo' => ['/api/todos/{key}', 'get', ['200', '401', '404']];
        yield 'change a todo' => ['/api/todos/{key}', 'patch', ['200', '400', '401', '403', '404', '415', '422']];
        yield 'delete a todo' => ['/api/todos/{key}', 'delete', ['204', '401', '403', '404']];
    }

    public function testTheSessionCookieIsASecurityScheme(): void
    {
        self::assertSame(
            ['type' => 'apiKey', 'name' => 'PHPSESSID', 'in' => 'cookie'],
            self::at(self::document(), 'components', 'securitySchemes', 'session'),
        );
    }

    /**
     * The operations that need a logged-in user say so; login, logout and registration do not.
     *
     * @param list<string> $statuses
     */
    #[DataProvider('operations')]
    public function testOperationsThatNeedASessionRequireTheCookie(string $path, string $method, array $statuses): void
    {
        $operation = self::at(self::document(), 'paths', $path, $method);
        self::assertIsArray($operation);

        if (\in_array('401', $statuses, true) && '/api/login' !== $path) {
            self::assertSame([['session' => []]], $operation['security'] ?? null);
        } else {
            self::assertArrayNotHasKey('security', $operation);
        }
    }

    public function testTheTodoBodiesHaveSchemas(): void
    {
        $document = self::document();

        self::assertSame(
            ['key', 'title', 'description', 'completed', 'completedAt', 'createdAt'],
            self::at($document, 'components', 'schemas', 'TodoResponse', 'required'),
        );
        self::assertSame(['title'], self::at($document, 'components', 'schemas', 'CreateTodoRequest', 'required'));

        // Every field of a change is optional: only the fields sent change.
        $change = self::at($document, 'paths', '/api/todos/{key}', 'patch', 'requestBody', 'content', 'application/json', 'schema');
        self::assertIsArray($change);
        self::assertArrayNotHasKey('required', $change);
        self::assertSame(['title', 'description', 'completed'], array_keys((array) self::at($change, 'properties')));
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
