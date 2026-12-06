<?php

declare(strict_types=1);

namespace App\Tests\Api;

use Symfony\Component\Process\Process;

/**
 * Key generation under concurrency, through the endpoint: separate processes, each with its own
 * database connection, create todos for one user at the same time, and every number from 1 up is
 * given out exactly once.
 *
 * docs/analysis/03-key-generation-under-concurrency.md compared the strategies with SQL alone;
 * this runs the chosen one (ADR-009) through the controller, the transaction and the entity, as
 * the app does.
 */
final class TodoConcurrencyTest extends ApiTestCase
{
    private const WORKERS = 8;
    private const TODOS_EACH = 25;

    public function testParallelRequestsGetEveryNumberOnce(): void
    {
        $this->addUser('anette.black');

        // One session per worker, logged in one after another: logins of one user from all the
        // workers at once would run into the login throttling.
        $sessions = [];
        for ($worker = 0; $worker < self::WORKERS; ++$worker) {
            $this->client->getCookieJar()->clear();
            $this->login('anette.black');
            self::assertResponseIsSuccessful();
            $sessions[] = $this->sessionId();
        }

        $barrier = sys_get_temp_dir().'/zentask-concurrency-'.bin2hex(random_bytes(8));
        $processes = [];
        foreach ($sessions as $session) {
            self::assertIsString($session);
            // Process passes on this process's environment variables, where the container sets
            // APP_ENV=dev; the worker refuses any database but the test one as well.
            $process = new Process(
                [\PHP_BINARY, 'tests/Concurrency/create-todos.php', $session, (string) self::TODOS_EACH, $barrier],
                \dirname(__DIR__, 2),
                ['APP_ENV' => 'test'],
                timeout: 120,
            );
            $process->start();
            $processes[] = $process;
        }

        try {
            // Booting takes longer than the requests, so the workers start only once all of them
            // have booted and wait for the barrier file.
            foreach ($processes as $process) {
                $ready = $process->waitUntil(static fn (string $type, string $output): bool => str_contains($output, 'ready'));
                self::assertTrue($ready, $process->getErrorOutput());
            }
            touch($barrier);

            foreach ($processes as $process) {
                $process->wait();
                self::assertSame(0, $process->getExitCode(), $process->getErrorOutput());
            }
        } finally {
            if (file_exists($barrier)) {
                unlink($barrier);
            }
        }

        $total = self::WORKERS * self::TODOS_EACH;
        self::assertSame(range(1, $total), $this->connection()->fetchFirstColumn('SELECT number FROM todos ORDER BY number'));
        self::assertSame($total, $this->connection()->fetchOne('SELECT last_number FROM todo_counters'));
    }
}
