<?php

declare(strict_types=1);

namespace App\Tests\Api;

use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;

final class ProblemDetailsTest extends WebTestCase
{
    public function testUnknownRouteIsANotFoundProblem(): void
    {
        $client = self::createClient();

        $client->request('GET', '/api/does-not-exist');

        self::assertResponseStatusCodeSame(404);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        $problem = $this->decode($client->getResponse()->getContent());
        self::assertSame('about:blank', $problem['type']);
        self::assertSame('Not Found', $problem['title']);
        self::assertSame(404, $problem['status']);
    }

    public function testWrongMethodKeepsTheAllowHeader(): void
    {
        $client = self::createClient();

        $client->request('POST', '/api/doc.json');

        self::assertResponseStatusCodeSame(405);
        self::assertResponseHeaderSame('Content-Type', 'application/problem+json');
        self::assertResponseHeaderSame('Allow', 'GET');
        self::assertSame('Method Not Allowed', $this->decode($client->getResponse()->getContent())['title']);
    }

    /**
     * @return array<mixed>
     */
    private function decode(string|false $content): array
    {
        self::assertIsString($content);
        $data = json_decode($content, true, flags: \JSON_THROW_ON_ERROR);
        self::assertIsArray($data);

        return $data;
    }
}
