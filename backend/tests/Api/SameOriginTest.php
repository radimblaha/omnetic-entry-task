<?php

declare(strict_types=1);

namespace App\Tests\Api;

use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/**
 * The CSRF check (ADR-028): a request that changes something must come from the app's own origin
 * (docs/analysis/05-login-session-and-csrf.md). The test client's origin is http://localhost.
 *
 * Logout without a session is the probe: it passes the check with 204 and changes nothing.
 */
final class SameOriginTest extends WebTestCase
{
    /**
     * @param array<string, string> $headers
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('allowed')]
    public function testARequestFromTheAppPasses(array $headers): void
    {
        $client = self::createClient();

        $client->request('POST', '/api/logout', server: $headers);

        self::assertResponseStatusCodeSame(204);
    }

    /**
     * @return iterable<string, array{array<string, string>}>
     */
    public static function allowed(): iterable
    {
        yield 'our Origin' => [['HTTP_ORIGIN' => 'http://localhost']];
        yield 'our Referer without Origin' => [['HTTP_REFERER' => 'http://localhost/todos']];
        // Browsers set Sec-Fetch-Site themselves; a page cannot forge it.
        yield 'Sec-Fetch-Site same-origin' => [['HTTP_SEC_FETCH_SITE' => 'same-origin']];
    }

    /**
     * @param array<string, string> $headers
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('refused')]
    public function testARequestFromElsewhereIsForbidden(array $headers): void
    {
        $client = self::createClient();

        $client->request('POST', '/api/logout', server: $headers);

        self::assertResponseStatusCodeSame(403);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
    }

    /**
     * @return iterable<string, array{array<string, string>}>
     */
    public static function refused(): iterable
    {
        yield 'no Origin and no Referer' => [[]];
        yield 'another site' => [['HTTP_ORIGIN' => 'https://evil.example']];
        yield 'the same host on another port' => [['HTTP_ORIGIN' => 'http://localhost:8000']];
        yield 'another scheme' => [['HTTP_ORIGIN' => 'https://localhost']];
        yield 'a foreign Referer' => [['HTTP_REFERER' => 'https://evil.example/page']];
        // Symfony treats "null" as no Origin and would fall back to the Referer; we refuse it.
        yield 'Origin null with our Referer' => [['HTTP_ORIGIN' => 'null', 'HTTP_REFERER' => 'http://localhost/']];
        // A same-site subdomain is not the same origin: the frontend must go through the proxy.
        yield 'Sec-Fetch-Site same-site' => [['HTTP_SEC_FETCH_SITE' => 'same-site', 'HTTP_ORIGIN' => 'http://localhost']];
        yield 'Sec-Fetch-Site cross-site' => [['HTTP_SEC_FETCH_SITE' => 'cross-site', 'HTTP_ORIGIN' => 'http://localhost']];
    }

    public function testTheLoginIsCheckedBeforeAuthentication(): void
    {
        $client = self::createClient();

        $client->request(
            'POST',
            '/api/login',
            server: ['HTTP_ORIGIN' => 'https://evil.example', 'CONTENT_TYPE' => 'application/json'],
            content: '{"username":"anyone","password":"anything"}',
        );

        self::assertResponseStatusCodeSame(403);
    }

    /**
     * The router decodes the path before matching, so an encoded path reaches the same action and
     * must be checked the same way.
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('encodedPaths')]
    public function testAnEncodedPathIsCheckedToo(string $path): void
    {
        $client = self::createClient();

        $client->request('POST', $path, server: ['HTTP_ORIGIN' => 'https://evil.example']);

        self::assertResponseStatusCodeSame(403);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function encodedPaths(): iterable
    {
        yield 'an encoded letter' => ['/%61pi/logout'];
        yield 'an encoded slash' => ['/api%2Flogout'];
    }

    public function testAReadIsNotChecked(): void
    {
        $client = self::createClient();

        $client->request('GET', '/api/me', server: ['HTTP_ORIGIN' => 'https://evil.example']);

        // Not logged in, but not refused by the origin check either.
        self::assertResponseStatusCodeSame(401);
    }
}
