<?php

declare(strict_types=1);

namespace App\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\BrowserKit\Cookie;

/**
 * Registration (ADR-021, ADR-032): the rules for a username and a password, the field errors as
 * Problem Details (ADR-031), and the session that starts with the new account.
 */
final class RegisterTest extends ApiTestCase
{
    private const MANDATORY = 'The field is mandatory';
    private const USERNAME_LENGTH = 'Use 3 to 32 characters.';
    private const USERNAME_CHARACTERS = 'Use only lowercase letters a–z, digits and . _ -, starting and ending with a letter or digit.';
    private const USERNAME_TAKEN = 'This username is already taken.';
    private const PASSWORD_TOO_SHORT = 'Use at least 15 characters.';
    private const PASSWORD_TOO_LONG = 'Use at most 128 characters.';

    public function testRegistrationLogsTheUserIn(): void
    {
        $this->register('new.user');

        self::assertResponseStatusCodeSame(201);
        self::assertSame(['username' => 'new.user'], $this->json());

        $this->client->request('GET', '/api/me');
        self::assertResponseIsSuccessful();
        self::assertSame(['username' => 'new.user'], $this->json());
    }

    public function testRegistrationRenewsASessionIdTheClientBroughtAlong(): void
    {
        // Session fixation: an ID chosen before registration must not become the logged-in session.
        $this->client->getCookieJar()->set(new Cookie('MOCKSESSID', 'chosen-by-someone-else'));

        $this->register('new.user');

        self::assertResponseStatusCodeSame(201);
        self::assertNotSame('chosen-by-someone-else', $this->sessionId());
    }

    public function testRegisteringWhileLoggedInSwitchesToTheNewUser(): void
    {
        $this->addUser('anette.black');
        $this->login('anette.black');
        $first = $this->sessionId();

        $this->register('new.user');

        self::assertResponseStatusCodeSame(201);
        self::assertNotSame($first, $this->sessionId());
        $this->client->request('GET', '/api/me');
        self::assertSame(['username' => 'new.user'], $this->json());
    }

    public function testTheUsernameIsTrimmed(): void
    {
        $this->register('  anna.b  ');

        self::assertResponseStatusCodeSame(201);
        self::assertSame(['username' => 'anna.b'], $this->json());
    }

    public function testRegistrationCreatesTheTodoCounter(): void
    {
        // The todo numbers count from this row (ADR-032); a user without it could not add a todo.
        $this->register('new.user');
        self::assertResponseStatusCodeSame(201);

        $rows = $this->connection()->fetchAllAssociative(
            'SELECT c.last_number FROM todo_counters c JOIN users u ON u.id = c.user_id WHERE u.username = ?',
            ['new.user'],
        );
        self::assertSame([['last_number' => 0]], $rows);
    }

    #[DataProvider('invalidUsernames')]
    public function testAnInvalidUsernameIsAFieldError(?string $username, string $message): void
    {
        $body = ['password' => self::PASSWORD];
        if (null !== $username) {
            $body['username'] = $username;
        }

        $this->postJson('/api/register', $body);

        $this->assertFieldErrors(['#/username' => $message]);
    }

    /**
     * @return iterable<string, array{?string, string}>
     */
    public static function invalidUsernames(): iterable
    {
        yield 'missing' => [null, self::MANDATORY];
        yield 'empty' => ['', self::MANDATORY];
        yield 'only spaces' => ['   ', self::MANDATORY];
        yield 'too short' => ['ab', self::USERNAME_LENGTH];
        yield 'too long' => [str_repeat('a', 33), self::USERNAME_LENGTH];
        yield 'an uppercase letter' => ['Anna', self::USERNAME_CHARACTERS];
        yield 'a space inside' => ['anna b', self::USERNAME_CHARACTERS];
        yield 'starts with a dot' => ['.anna', self::USERNAME_CHARACTERS];
        yield 'ends with a dash' => ['anna-', self::USERNAME_CHARACTERS];
        yield 'a letter outside a–z' => ['añna', self::USERNAME_CHARACTERS];
    }

    public function testThirtyTwoCharactersAreEnough(): void
    {
        $this->register(str_repeat('a', 32));

        self::assertResponseStatusCodeSame(201);
    }

    public function testATakenUsernameIsAFieldError(): void
    {
        $this->addUser('anette.black');

        $this->register('anette.black');

        $this->assertFieldErrors(['#/username' => self::USERNAME_TAKEN]);
    }

    #[DataProvider('validPasswords')]
    public function testAValidPasswordIsAccepted(string $password): void
    {
        $this->register('new.user', $password);

        self::assertResponseStatusCodeSame(201);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function validPasswords(): iterable
    {
        // The length counts Unicode code points: an emoji is one character (ADR-021).
        yield '15 emoji' => [str_repeat('😀', 15)];
        yield '128 characters' => [str_repeat('a', 128)];
        // A password is never trimmed, so spaces count like any other character.
        yield '15 spaces' => [str_repeat(' ', 15)];
    }

    #[DataProvider('invalidPasswords')]
    public function testAnInvalidPasswordIsAFieldError(string $password, string $message): void
    {
        $this->register('new.user', $password);

        $this->assertFieldErrors(['#/password' => $message]);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function invalidPasswords(): iterable
    {
        // An empty password breaks the length rule too; only the first message is given.
        yield 'empty' => ['', self::MANDATORY];
        yield '14 characters' => [str_repeat('a', 14), self::PASSWORD_TOO_SHORT];
        yield '14 emoji' => [str_repeat('😀', 14), self::PASSWORD_TOO_SHORT];
        yield '129 characters' => [str_repeat('a', 129), self::PASSWORD_TOO_LONG];
    }

    public function testBothFieldsAreCheckedAtOnce(): void
    {
        $this->register('ab', 'short');

        $this->assertFieldErrors([
            '#/username' => self::USERNAME_LENGTH,
            '#/password' => self::PASSWORD_TOO_SHORT,
        ]);
    }

    public function testAPasswordIsStoredInNfc(): void
    {
        // "é" as "e" plus a combining accent, and as one precomposed character: the same
        // password to the user, different bytes. Both become NFC (ADR-021).
        $this->register('new.user', str_repeat("e\u{0301}", 15));
        self::assertResponseStatusCodeSame(201);
        $this->client->getCookieJar()->clear();

        $this->login('new.user', str_repeat("\u{00E9}", 15));

        self::assertResponseIsSuccessful();
    }

    public function testAWrongTypeIsAFieldError(): void
    {
        $this->postJson('/api/register', ['username' => 123, 'password' => self::PASSWORD]);

        self::assertResponseStatusCodeSame(422);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        self::assertSame(['#/username'], array_column($this->errors(), 'pointer'));
    }

    public function testUnknownFieldsAreIgnored(): void
    {
        $this->postJson('/api/register', [
            'username' => 'new.user',
            'password' => self::PASSWORD,
            'roles' => ['ROLE_ADMIN'],
        ]);

        self::assertResponseStatusCodeSame(201);
        self::assertSame(['username' => 'new.user'], $this->json());
    }

    /**
     * @param list<string> $pointers the fields with an error
     */
    #[DataProvider('bodiesThatAreNotAnObject')]
    public function testABodyThatIsNotAnObjectIsAProblem(string $body, int $status, array $pointers): void
    {
        $this->postJson('/api/register', $body);

        self::assertResponseStatusCodeSame($status);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        if (422 === $status) {
            self::assertSame($pointers, array_column($this->errors(), 'pointer'));
        }
    }

    /**
     * @return iterable<string, array{string, int, list<string>}>
     */
    public static function bodiesThatAreNotAnObject(): iterable
    {
        yield 'invalid JSON' => ['{"username":', 400, []];
        // Valid JSON that is not an object is read as an object without fields: both are mandatory.
        yield 'an empty array' => ['[]', 422, ['#/username', '#/password']];
        yield 'a string' => ['"x"', 422, ['#/username', '#/password']];
        yield 'null' => ['null', 422, ['#/username', '#/password']];
        yield 'a null field' => ['{"username":null,"password":"correct horse battery"}', 422, ['#/username']];
    }

    public function testTheEleventhRegistrationInAnHourIsTooManyRequests(): void
    {
        // Every attempt counts, also one the validation refuses (ADR-019).
        for ($attempt = 1; $attempt <= 10; ++$attempt) {
            $this->register('user'.$attempt, 'short');
            self::assertResponseStatusCodeSame(422);
        }

        $this->register('new.user');

        self::assertResponseStatusCodeSame(429);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        $retryAfter = $this->client->getResponse()->headers->get('Retry-After');
        self::assertIsString($retryAfter);
        self::assertMatchesRegularExpression('/^[1-9][0-9]*$/', $retryAfter);
        // About an hour: Symfony rounds the end of the window up and the current time down, so
        // it can be one second more (RateLimitAttributeListener).
        self::assertGreaterThan(3500, (int) $retryAfter);
        self::assertLessThanOrEqual(3601, (int) $retryAfter);
    }

    public function testEncodedSpellingsOfThePathShareTheLimit(): void
    {
        // The router decodes the path, so these all reach registration. Symfony's default key for
        // `#[RateLimit]` normalizes the encoding (`RateLimitAttributeListener`), so they all count
        // against one limit.
        $paths = ['/api/register', '/%61pi/register', '/api/%72egister', '/api%2Fregister', '/%61%70%69/register'];
        for ($attempt = 0; $attempt < 10; ++$attempt) {
            $this->postJson($paths[$attempt % \count($paths)], ['username' => 'user'.$attempt, 'password' => 'short']);
            self::assertResponseStatusCodeSame(422);
        }

        $this->postJson('/%61pi/%72egister', ['username' => 'new.user', 'password' => self::PASSWORD]);

        self::assertResponseStatusCodeSame(429);
    }

    private function register(string $username, string $password = self::PASSWORD): void
    {
        $this->postJson('/api/register', ['username' => $username, 'password' => $password]);
    }

    /**
     * @param array<string, string> $expected pointer => message, one message per field
     */
    private function assertFieldErrors(array $expected): void
    {
        self::assertResponseStatusCodeSame(422);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        $actual = [];
        foreach ($this->errors() as $error) {
            $actual[] = [$error['pointer'], $error['detail']];
        }
        $wanted = [];
        foreach ($expected as $pointer => $message) {
            $wanted[] = [$pointer, $message];
        }
        self::assertSame($wanted, $actual);
    }

    /**
     * @return list<array{detail: string, pointer: string}>
     */
    private function errors(): array
    {
        $errors = $this->json()['errors'] ?? null;
        self::assertIsArray($errors);
        $list = [];
        foreach ($errors as $error) {
            self::assertIsArray($error);
            self::assertIsString($error['detail'] ?? null);
            self::assertIsString($error['pointer'] ?? null);
            $list[] = ['detail' => $error['detail'], 'pointer' => $error['pointer']];
        }

        return $list;
    }
}
