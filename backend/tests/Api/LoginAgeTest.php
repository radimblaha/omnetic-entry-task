<?php

declare(strict_types=1);

namespace App\Tests\Api;

use Symfony\Component\Clock\Test\ClockSensitiveTrait;

/**
 * A login lasts 30 days from the moment the user logs in or registers, however active the session
 * is in between (ADR-018).
 */
final class LoginAgeTest extends ApiTestCase
{
    use ClockSensitiveTrait;

    private const THIRTY_DAYS = 30 * 24 * 60 * 60;

    protected function setUp(): void
    {
        parent::setUp();
        $this->addUser('anette.black');
    }

    public function testTheSessionWorksUntilThirtyDaysAreOver(): void
    {
        $clock = self::mockTime('2026-01-01 12:00:00');
        $this->login('anette.black');
        self::assertResponseIsSuccessful();

        $clock->sleep(self::THIRTY_DAYS - 1);
        $this->client->request('GET', '/api/me');

        self::assertResponseIsSuccessful();
    }

    public function testAfterThirtyDaysTheSessionHasEnded(): void
    {
        $clock = self::mockTime('2026-01-01 12:00:00');
        $this->login('anette.black');
        $clock->sleep(self::THIRTY_DAYS);

        $this->client->request('GET', '/api/me');

        self::assertResponseStatusCodeSame(401);
        // The ended session is deleted with its cookie.
        self::assertNull($this->sessionId());
    }

    public function testActivityDoesNotExtendTheLogin(): void
    {
        $clock = self::mockTime('2026-01-01 12:00:00');
        $this->login('anette.black');
        for ($day = 1; $day < 30; ++$day) {
            $clock->sleep(24 * 60 * 60);
            $this->client->request('GET', '/api/me');
            self::assertResponseIsSuccessful();
        }

        $clock->sleep(24 * 60 * 60);
        $this->client->request('GET', '/api/me');

        self::assertResponseStatusCodeSame(401);
    }

    public function testRegistrationStartsTheThirtyDays(): void
    {
        $clock = self::mockTime('2026-01-01 12:00:00');
        $this->postJson('/api/register', ['username' => 'new.user', 'password' => self::PASSWORD]);
        self::assertResponseStatusCodeSame(201);
        $clock->sleep(self::THIRTY_DAYS);

        $this->client->request('GET', '/api/me');

        self::assertResponseStatusCodeSame(401);
    }

    public function testANewLoginStartsAgain(): void
    {
        $clock = self::mockTime('2026-01-01 12:00:00');
        $this->login('anette.black');
        $clock->sleep(self::THIRTY_DAYS);
        $this->client->request('GET', '/api/me');
        self::assertResponseStatusCodeSame(401);

        $this->login('anette.black');
        self::assertResponseIsSuccessful();
        $clock->sleep(self::THIRTY_DAYS - 1);
        $this->client->request('GET', '/api/me');

        self::assertResponseIsSuccessful();
    }
}
