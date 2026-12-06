<?php

declare(strict_types=1);

/*
 * One worker of TodoConcurrencyTest: creates todos through `POST /api/todos` in the test kernel,
 * with its own database connection, as a session the test has logged in.
 *
 * Usage: php tests/Concurrency/create-todos.php <sessionId> <count> <barrierFile>
 * Prints "ready" once the kernel is booted, then waits until the barrier file exists.
 * Exits 0 when every todo was created, 1 on any other answer (written to stderr), 2 on misuse.
 */

use App\Kernel;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Component\BrowserKit\Cookie;

require dirname(__DIR__).'/bootstrap.php';

$arguments = is_array($_SERVER['argv'] ?? null) ? $_SERVER['argv'] : [];
[, $sessionId, $count, $barrierFile] = $arguments + [null, null, null, null];
if (!is_string($sessionId) || !is_numeric($count) || !is_string($barrierFile)) {
    fwrite(\STDERR, "Usage: create-todos.php <sessionId> <count> <barrierFile>\n");
    exit(2);
}

$environment = $_SERVER['APP_ENV'] ?? null;
if (!is_string($environment)) {
    fwrite(\STDERR, "APP_ENV is not set.\n");
    exit(2);
}
$kernel = new Kernel($environment, (bool) $_SERVER['APP_DEBUG']);
$kernel->boot();
$container = $kernel->getContainer()->get('test.service_container');
assert($container instanceof Symfony\Component\DependencyInjection\ContainerInterface);

// The workers write todos: never anywhere but the test database.
$connection = $container->get(Connection::class);
assert($connection instanceof Connection);
$database = $connection->getDatabase();
if ('test' !== $kernel->getEnvironment() || null === $database || !str_ends_with($database, '_test')) {
    fwrite(\STDERR, sprintf("Refusing to run outside the test database (environment %s, database %s).\n", $kernel->getEnvironment(), $database ?? 'none'));
    exit(2);
}

$client = $container->get('test.client');
assert($client instanceof KernelBrowser);
$client->getCookieJar()->set(new Cookie('MOCKSESSID', $sessionId));

// Booted: tell the test, then start together with the other workers, so the requests overlap.
echo "ready\n";
$deadline = microtime(true) + 30;
while (!file_exists($barrierFile)) {
    if (microtime(true) > $deadline) {
        fwrite(\STDERR, "The start signal never came.\n");
        exit(2);
    }
    usleep(1000);
}

for ($i = 1; $i <= (int) $count; ++$i) {
    $client->request(
        'POST',
        '/api/todos',
        server: ['HTTP_ORIGIN' => 'http://localhost', 'CONTENT_TYPE' => 'application/json'],
        content: '{"title": "Created at the same time"}',
    );
    $status = $client->getResponse()->getStatusCode();
    if (201 !== $status) {
        fwrite(\STDERR, sprintf("Todo %d: %d %s\n", $i, $status, $client->getResponse()->getContent()));
        exit(1);
    }
}
