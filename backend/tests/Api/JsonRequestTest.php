<?php

declare(strict_types=1);

namespace App\Tests\Api;

use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

/**
 * The API accepts only JSON bodies (ADR-028, ADR-031): a request with a body that is not JSON
 * gets a 415, and a JSON body that cannot be read gets a 400.
 */
final class JsonRequestTest extends WebTestCase
{
    private KernelBrowser $client;

    protected function setUp(): void
    {
        $this->client = self::createClient();
    }

    public function testLoginWithAFormBodyIsUnsupported(): void
    {
        $this->post('/api/login', 'username=anna&password=secret', 'application/x-www-form-urlencoded');

        self::assertResponseStatusCodeSame(415);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
    }

    /** `#[MapRequestPayload]` would read a form body, so the listener must stop it first. */
    public function testRegistrationWithAFormBodyIsUnsupported(): void
    {
        $this->post('/api/register', 'username=anna.b&password=correct+horse+battery', 'application/x-www-form-urlencoded');

        self::assertResponseStatusCodeSame(415);
    }

    public function testAnEncodedPathIsCheckedToo(): void
    {
        $this->post('/%61pi/register', 'username=anna.b&password=correct+horse+battery', 'application/x-www-form-urlencoded');

        self::assertResponseStatusCodeSame(415);
    }

    public function testLoginWithoutAContentTypeIsUnsupported(): void
    {
        $this->post('/api/login', '{"username":"anna","password":"secret"}', null);

        self::assertResponseStatusCodeSame(415);
    }

    public function testJsonWithACharsetIsAccepted(): void
    {
        // An unknown user: the request reaches the password check and fails there.
        $this->post('/api/login', '{"username":"nobody.here","password":"wrong"}', 'application/json; charset=utf-8');

        self::assertResponseStatusCodeSame(401);
    }

    public function testLogoutNeedsNoContentType(): void
    {
        $this->client->request('POST', '/api/logout', server: ['HTTP_ORIGIN' => 'http://localhost']);

        self::assertResponseStatusCodeSame(204);
    }

    public function testInvalidJsonIsABadRequest(): void
    {
        $this->post('/api/login', '{"username":', 'application/json');

        self::assertResponseStatusCodeSame(400);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
    }

    public function testAMissingPasswordKeyIsABadRequest(): void
    {
        $this->post('/api/login', '{"username":"anna"}', 'application/json');

        self::assertResponseStatusCodeSame(400);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
    }

    private function post(string $path, string $body, ?string $contentType): void
    {
        $server = ['HTTP_ORIGIN' => 'http://localhost'];
        if (null !== $contentType) {
            $server['CONTENT_TYPE'] = $contentType;
        }

        $this->client->request('POST', $path, server: $server, content: $body);
    }
}
