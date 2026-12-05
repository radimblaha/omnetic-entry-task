<?php

declare(strict_types=1);

namespace App\Command;

use App\TodoKey\TodoKeyFormat;
use Doctrine\DBAL\Connection;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * The start check (ADR-013): the PHP container's entrypoint runs it after the migrations and
 * stops when the configured digits cannot show keys that were already given out.
 */
#[AsCommand(
    name: 'app:todo-keys:check',
    description: 'Checks that todo_key.digits can show every todo number given out so far',
)]
final class CheckTodoKeysCommand
{
    public function __construct(
        private readonly Connection $connection,
        private readonly TodoKeyFormat $keyFormat,
    ) {
    }

    public function __invoke(SymfonyStyle $io): int
    {
        // MAX() is NULL while there are no counters yet.
        $result = $this->connection->fetchOne('SELECT MAX(last_number) FROM todo_counters');
        $highest = is_numeric($result) ? (int) $result : 0;

        if ($highest > $this->keyFormat->maxNumber()) {
            $io->error(\sprintf(
                'The highest todo number given out is %d, which needs %d digits, but todo_key.digits allows only numbers up to %d. Set todo_key.digits to at least %d in config/packages/todo_keys.yaml.',
                $highest,
                TodoKeyFormat::digitsFor($highest),
                $this->keyFormat->maxNumber(),
                TodoKeyFormat::digitsFor($highest),
            ));

            return Command::FAILURE;
        }

        $io->success(\sprintf('Todo keys: the highest number given out (%d) fits todo_key.digits.', $highest));

        return Command::SUCCESS;
    }
}
