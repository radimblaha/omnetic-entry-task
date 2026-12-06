<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261206120000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'A todo counter for every user who has none yet (ADR-032)';
    }

    public function up(Schema $schema): void
    {
        // Registration creates the counter since phase 2; users added before that have none, and
        // creating a todo needs one.
        $this->addSql('INSERT INTO todo_counters (user_id, last_number) SELECT u.id, 0 FROM users u WHERE NOT EXISTS (SELECT 1 FROM todo_counters c WHERE c.user_id = u.id)');
    }

    public function down(Schema $schema): void
    {
        // Nothing to undo: the counters are what the current code expects, and removing them could
        // let a number be given out twice.
    }
}
