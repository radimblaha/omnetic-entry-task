<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261205170425 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Users, todos, the per-user todo counters and sessions (ADR-020, ADR-032)';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE todo_counters (last_number INT NOT NULL, user_id UUID NOT NULL, PRIMARY KEY (user_id))');
        $this->addSql('CREATE TABLE todos (id UUID NOT NULL, number INT NOT NULL, title VARCHAR(255) NOT NULL, description TEXT DEFAULT NULL, completed_at TIMESTAMP(0) WITH TIME ZONE DEFAULT NULL, deleted_at TIMESTAMP(0) WITH TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITH TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITH TIME ZONE NOT NULL, user_id UUID NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE UNIQUE INDEX todos_user_number_unique ON todos (user_id, number)');
        $this->addSql('CREATE INDEX IDX_CD826255A76ED395 ON todos (user_id)');
        $this->addSql('CREATE TABLE users (id UUID NOT NULL, username VARCHAR(32) NOT NULL, password VARCHAR(255) NOT NULL, created_at TIMESTAMP(0) WITH TIME ZONE NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_1483A5E9F85E0677 ON users (username)');
        $this->addSql('CREATE TABLE sessions (sess_id VARCHAR(128) NOT NULL, sess_data BYTEA NOT NULL, sess_lifetime INT NOT NULL, sess_time INT NOT NULL, PRIMARY KEY (sess_id))');
        $this->addSql('CREATE INDEX sess_lifetime_idx ON sessions (sess_lifetime)');
        $this->addSql('ALTER TABLE todo_counters ADD CONSTRAINT FK_62C65CF1A76ED395 FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE NOT DEFERRABLE');
        $this->addSql('ALTER TABLE todos ADD CONSTRAINT FK_CD826255A76ED395 FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE NOT DEFERRABLE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE todo_counters DROP CONSTRAINT FK_62C65CF1A76ED395');
        $this->addSql('ALTER TABLE todos DROP CONSTRAINT FK_CD826255A76ED395');
        $this->addSql('DROP TABLE todo_counters');
        $this->addSql('DROP TABLE todos');
        $this->addSql('DROP TABLE users');
        $this->addSql('DROP TABLE sessions');
    }
}
