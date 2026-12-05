<?php

declare(strict_types=1);

namespace App\Tests\Command;

use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;
use Symfony\Component\Uid\Uuid;

/**
 * The start check against the test database; the configured format is ZEN with 5 digits.
 */
final class CheckTodoKeysCommandTest extends KernelTestCase
{
    private Connection $connection;

    protected function setUp(): void
    {
        self::bootKernel();
        $connection = self::getContainer()->get(Connection::class);
        self::assertInstanceOf(Connection::class, $connection);
        $this->connection = $connection;
        $this->connection->executeStatement('DELETE FROM users');
    }

    protected function tearDown(): void
    {
        $this->connection->executeStatement('DELETE FROM users');
        parent::tearDown();
    }

    public function testPassesWithoutAnyTodos(): void
    {
        self::assertSame(Command::SUCCESS, $this->runCheck()->getStatusCode());
    }

    public function testPassesWhenTheHighestNumberFits(): void
    {
        $this->addUserWithCounter('anette', 99999);

        self::assertSame(Command::SUCCESS, $this->runCheck()->getStatusCode());
    }

    public function testFailsWhenTheDigitsAreTooFewForANumberGivenOut(): void
    {
        $this->addUserWithCounter('anette', 12);
        $this->addUserWithCounter('bob', 100000);

        $tester = $this->runCheck();

        self::assertSame(Command::FAILURE, $tester->getStatusCode());
        $output = preg_replace('/\s+/', ' ', $tester->getDisplay());
        self::assertIsString($output);
        self::assertStringContainsString('The highest todo number given out is 100000, which needs 6 digits', $output);
        self::assertStringContainsString('Set todo_key.digits to at least 6', $output);
    }

    private function runCheck(): CommandTester
    {
        $kernel = self::$kernel;
        self::assertNotNull($kernel);
        $tester = new CommandTester((new Application($kernel))->find('app:todo-keys:check'));
        $tester->execute([]);

        return $tester;
    }

    private function addUserWithCounter(string $username, int $lastNumber): void
    {
        $id = Uuid::v7()->toRfc4122();
        $this->connection->insert('users', [
            'id' => $id,
            'username' => $username,
            'password' => 'not-a-real-hash',
            'created_at' => '2026-12-05 10:00:00+00',
        ]);
        $this->connection->insert('todo_counters', ['user_id' => $id, 'last_number' => $lastNumber]);
    }
}
