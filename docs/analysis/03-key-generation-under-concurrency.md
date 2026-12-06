# Key generation under concurrency

How to give every todo a per-user, sequential, unique number that is never reused, when several requests create todos for the same user at the same time. This analysis led to [ADR-009](../decisions.md#adr-009-postgresql-as-the-database).

## The requirement

The assignment asks for Jira-like keys (`ZEN00001`): per user, sequential, unique, never reused, generated in application code, without database autoincrement, sequences or triggers. The prefix and the number of digits come from configuration.

We store only the number and build the key from it when responding (`ZEN` + `00006` = `ZEN00006`). The question is how to get the next number safely.

## The problem

Two requests for the same user arrive at the same time, for example from two browser tabs. If the application reads the highest number and then inserts the next one, both can read the same value:

```text
Request A: SELECT MAX(number) + 1   → 5
Request B: SELECT MAX(number) + 1   → 5   (A has not inserted yet)
Request A: INSERT … number = 5
Request B: INSERT … number = 5            ← ZEN00005 twice
```

A unique index on `(user_id, number)` catches the duplicate, but then request B fails and the user sees an error.

There is a second problem: `MAX + 1` reuses a number. Delete the newest todo (`ZEN00003`), and the next one is `ZEN00003` again. The assignment says numbers are never reused.

## The solution tested

Each user has a counter row that stores the last number given out. Creating a todo increments the counter and inserts the todo in one transaction:

```sql
BEGIN;
UPDATE counters SET last_number = last_number + 1 WHERE user_id = 1 RETURNING last_number;  -- → 6
INSERT INTO todos (user_id, number) VALUES (1, 6);
COMMIT;
```

- The `UPDATE` locks the user's counter row. A second transaction that wants to update the same row waits until the first one commits or rolls back, then continues with the new value.
- Only that user's row is locked; other users do not wait for each other.
- The counter only goes up, so a deleted number is never given out again.
- If the `INSERT` fails, `ROLLBACK` also undoes the increment, so no number is lost.
- `RETURNING` makes the `UPDATE` return the new value like a `SELECT` would, in the same statement. A plain `UPDATE` only reports how many rows it changed.

## Strategies compared

| Strategy       | SQL inside one transaction                                                                                                                    | Databases         |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `naive`        | `SELECT COALESCE(MAX(number), 0) + 1 FROM todos WHERE user_id = ?`, then `INSERT`. No unique index.                                           | PostgreSQL, MySQL |
| `naive_unique` | The same, with `UNIQUE (user_id, number)`.                                                                                                    | PostgreSQL, MySQL |
| `returning`    | `UPDATE counters SET last_number = last_number + 1 WHERE user_id = ? RETURNING last_number`, then `INSERT`.                                   | PostgreSQL only   |
| `for_update`   | `SELECT last_number FROM counters WHERE user_id = ? FOR UPDATE`, then `UPDATE counters SET last_number = ? WHERE user_id = ?`, then `INSERT`. | PostgreSQL, MySQL |
| `last_insert`  | `UPDATE counters SET last_number = LAST_INSERT_ID(last_number + 1) WHERE user_id = ?`, then `SELECT LAST_INSERT_ID()`, then `INSERT`.         | MySQL only        |

All strategies except `naive` have the unique index. Every value is passed as a bound parameter (`?`), never concatenated into the SQL.

Schema (the `id` column is `SERIAL` on PostgreSQL and `INT AUTO_INCREMENT` on MySQL; it is the internal primary key, not the todo number):

```sql
CREATE TABLE counters (user_id INT PRIMARY KEY, last_number INT NOT NULL);
CREATE TABLE todos (id SERIAL PRIMARY KEY, user_id INT NOT NULL, number INT NOT NULL, UNIQUE (user_id, number));
INSERT INTO counters (user_id, last_number) VALUES (1, 0);
```

## Setup

- PostgreSQL 16.15, default isolation level `read committed`.
- MySQL 8.0.46 (InnoDB), default isolation level `REPEATABLE-READ`.
- PHP 8.3.6 with PDO, real prepared statements (`ATTR_EMULATE_PREPARES` off).
- One machine with 4 CPUs; both databases installed locally and reached over a Unix socket.
- Each run: 20 PHP processes in parallel, each creating 100 todos for the same user, 2,000 todos in total. Every todo is one transaction. Each strategy was run 3 times.

The script is in the [appendix](#appendix-the-test-script).

## Results

Duplicates = todos minus distinct numbers. Failed = transactions that were rolled back because of an error.

| Strategy       | Database   | Round 1                        | Round 2                        | Round 3                        |
| -------------- | ---------- | ------------------------------ | ------------------------------ | ------------------------------ |
| `naive`        | PostgreSQL | 1,799 duplicates               | 1,760 duplicates               | 1,697 duplicates               |
| `naive`        | MySQL      | 1,823 duplicates               | 1,790 duplicates               | 1,800 duplicates               |
| `naive_unique` | PostgreSQL | 1,754 failed, 246 todos saved  | 1,583 failed, 417 todos saved  | 1,780 failed, 220 todos saved  |
| `naive_unique` | MySQL      | 1,814 failed, 186 todos saved  | 1,806 failed, 194 todos saved  | 1,804 failed, 196 todos saved  |
| `returning`    | PostgreSQL | 0 duplicates, 0 failed, 1–2000 | 0 duplicates, 0 failed, 1–2000 | 0 duplicates, 0 failed, 1–2000 |
| `for_update`   | PostgreSQL | 0 duplicates, 0 failed, 1–2000 | 0 duplicates, 0 failed, 1–2000 | 0 duplicates, 0 failed, 1–2000 |
| `for_update`   | MySQL      | 0 duplicates, 0 failed, 1–2000 | 0 duplicates, 0 failed, 1–2000 | 0 duplicates, 0 failed, 1–2000 |
| `last_insert`  | MySQL      | 0 duplicates, 0 failed, 1–2000 | 0 duplicates, 0 failed, 1–2000 | 0 duplicates, 0 failed, 1–2000 |

`UPDATE … RETURNING` on MySQL 8.0 is a syntax error:

```text
SQLSTATE[42000]: Syntax error or access violation: 1064 You have an error in your SQL syntax; check the manual that corresponds to your MySQL server version for the right syntax to use near 'RETURNING last_number' at line 1
```

## Seeing the lock

Two `psql` sessions on PostgreSQL. Session A takes a number and holds its transaction open for 3 seconds. Session B starts 1 second later.

Session A:

```sql
BEGIN;
UPDATE counters SET last_number = last_number + 1 WHERE user_id = 1
  RETURNING 'A ' || to_char(clock_timestamp(), 'HH24:MI:SS') || '  got ' || last_number;
SELECT pg_sleep(3);
SELECT 'A ' || to_char(clock_timestamp(), 'HH24:MI:SS') || '  COMMIT';
COMMIT;
```

Session B:

```sql
SELECT 'B ' || to_char(clock_timestamp(), 'HH24:MI:SS') || '  sends UPDATE (A holds the lock)';
BEGIN;
UPDATE counters SET last_number = last_number + 1 WHERE user_id = 1
  RETURNING 'B ' || to_char(clock_timestamp(), 'HH24:MI:SS') || '  got ' || last_number;
COMMIT;
```

Output, ordered by time:

```text
A 22:13:53  got 1
B 22:13:54  sends UPDATE (A holds the lock)
A 22:13:56  COMMIT
B 22:13:56  got 2
```

B waited 2 seconds, until A committed, and then got 2. Nothing failed and nothing was retried.

## Number reuse after delete

```sql
TRUNCATE todos; UPDATE counters SET last_number = 3;
INSERT INTO todos (user_id, number) VALUES (1, 1), (1, 2), (1, 3);
DELETE FROM todos WHERE number = 3;
SELECT MAX(number) + 1 FROM todos WHERE user_id = 1;                                     -- 3 (reused)
UPDATE counters SET last_number = last_number + 1 WHERE user_id = 1 RETURNING last_number; -- 4
```

## Rollback

```sql
UPDATE counters SET last_number = 3;
BEGIN;
UPDATE counters SET last_number = last_number + 1 WHERE user_id = 1 RETURNING last_number;  -- 4
ROLLBACK;
SELECT last_number FROM counters;                                                           -- 3
```

## Conclusions

- Reading `MAX + 1` and then inserting is broken on both databases: about 9 in 10 numbers were duplicates, or, with a unique index, about 9 in 10 requests failed. It also reuses numbers after a delete.
- A locked counter row is correct on both databases: no duplicates, no failures, no gaps, no reuse.
- PostgreSQL does it in one statement (`UPDATE … RETURNING`). MySQL needs either `SELECT … FOR UPDATE` plus an `UPDATE`, or the less obvious `LAST_INSERT_ID(expr)` trick.
- So the choice of database is not about safety. PostgreSQL gives the shorter, more readable code.
- No retry logic is needed: a waiting request waits for the lock and then succeeds. A rollback happens only on a real error, which is returned to the client.

## Limits of this test

- One machine, one user, 20 parallel connections. It shows correctness, not speed; it is not a benchmark.
- The counts in the failing strategies differ from run to run, because they depend on timing.
- The test uses plain PDO. The application uses Doctrine, which runs the same SQL inside `EntityManager::wrapInTransaction()`; see [Through the endpoint](#through-the-endpoint-phase-3).

## Through the endpoint (phase 3)

The application runs the chosen strategy in `TodoCreator`: `UPDATE … RETURNING` inside `EntityManager::wrapInTransaction()`, which also inserts the todo. `TodoConcurrencyTest` checks it through `POST /api/todos`: 8 worker processes, each with its own database connection and its own session of the same user, create 25 todos each. Each worker boots its kernel, reports that it is ready and waits; the test lets them all start once every worker is ready, so the requests overlap.

- **Result:** the numbers are exactly 1 to 200 and the counter is 200; every request got a 201. Three runs in a row gave the same result.
- **The test catches the race:** with the counter changed by hand to a `SELECT` followed by an `UPDATE` (not committed), 3 of 3 runs failed: a worker got a 500 from the unique index on `(user_id, number)`, "duplicate key value violates unique constraint".
- **Limits:** the workers send their requests through Symfony's test client, not over HTTP, so nginx and PHP-FPM are not part of it, and the test environment keeps sessions in files instead of PostgreSQL. The database, the transaction and the code that creates the todo are the same as in the app.

## How to reproduce

The test was run against locally installed servers. With Docker, equivalent servers are:

```bash
docker run --rm -d --name zt-pg -p 5432:5432 -e POSTGRES_PASSWORD=test postgres:16
docker run --rm -d --name zt-mysql -p 3306:3306 -e MYSQL_ALLOW_EMPTY_PASSWORD=yes -e MYSQL_DATABASE=zt mysql:8.0
```

PHP needs the `pdo_pgsql` and `pdo_mysql` extensions. Save the two files from the appendix next to each other, then:

```bash
DB_USER=postgres DB_PASSWORD=test ./run.sh pgsql returning
./run.sh mysql for_update
```

## Appendix: the test script

`run.sh` starts the parallel workers for one strategy:

```bash
#!/usr/bin/env bash
# Runs one strategy: WORKERS parallel processes, each creating COUNT todos for the same user.
# Usage: ./run.sh <pgsql|mysql> <strategy> [workers] [count]
set -euo pipefail
db=$1 strategy=$2 workers=${3:-20} count=${4:-100}
dir=$(dirname "$0")

php "$dir/keytest.php" "$db" setup "$strategy"
for _ in $(seq "$workers"); do
  php "$dir/keytest.php" "$db" worker "$strategy" "$count" &
done | awk -F= '{failed += $2} END {printf "failed inserts: %d\n", failed}'
wait
php "$dir/keytest.php" "$db" report
```

`keytest.php` creates the tables, runs one worker or prints the report:

```php
<?php

declare(strict_types=1);

// Concurrency test for per-user todo numbers.
//
// Usage:
//   php keytest.php <pgsql|mysql> setup  <strategy>
//   php keytest.php <pgsql|mysql> worker <strategy> <count>
//   php keytest.php <pgsql|mysql> report
//
// Strategies:
//   naive         read MAX(number) + 1, then INSERT (no unique index)
//   naive_unique  the same, with a unique index on (user_id, number)
//   returning     UPDATE counter ... RETURNING (PostgreSQL only)
//   for_update    SELECT counter ... FOR UPDATE, then UPDATE
//   last_insert   UPDATE counter = LAST_INSERT_ID(counter + 1) (MySQL only)
//
// Connection settings come from environment variables:
//   PG_DSN, MYSQL_DSN, DB_USER, DB_PASSWORD

[, $db, $cmd] = $argv;
$strategy = $argv[3] ?? '';
$count = (int) ($argv[4] ?? 100);

$dsn = $db === 'pgsql'
    ? (getenv('PG_DSN') ?: 'pgsql:host=127.0.0.1;port=5432;dbname=postgres')
    : (getenv('MYSQL_DSN') ?: 'mysql:host=127.0.0.1;port=3306;dbname=zt');
$pdo = new PDO($dsn, getenv('DB_USER') ?: 'root', getenv('DB_PASSWORD') ?: '');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_EMULATE_PREPARES, false);

$userId = 1;

if ($cmd === 'setup') {
    $pdo->exec('DROP TABLE IF EXISTS todos');
    $pdo->exec('DROP TABLE IF EXISTS counters');
    $pdo->exec('CREATE TABLE counters (user_id INT PRIMARY KEY, last_number INT NOT NULL)');
    $unique = $strategy === 'naive' ? '' : ', UNIQUE (user_id, number)';
    $id = $db === 'pgsql' ? 'id SERIAL PRIMARY KEY' : 'id INT AUTO_INCREMENT PRIMARY KEY';
    $pdo->exec("CREATE TABLE todos ($id, user_id INT NOT NULL, number INT NOT NULL$unique)");
    $pdo->prepare('INSERT INTO counters (user_id, last_number) VALUES (?, 0)')->execute([$userId]);
    exit(0);
}

if ($cmd === 'report') {
    $row = $pdo->query(
        'SELECT COUNT(*) AS todos, COUNT(DISTINCT number) AS distinct_numbers, MAX(number) AS max_number,
                (SELECT last_number FROM counters) AS counter
         FROM todos'
    )->fetch(PDO::FETCH_ASSOC);
    $row['duplicates'] = $row['todos'] - $row['distinct_numbers'];
    echo json_encode($row), "\n";
    exit(0);
}

// worker
$maxPlusOne = $pdo->prepare('SELECT COALESCE(MAX(number), 0) + 1 FROM todos WHERE user_id = ?');
$returning = $db === 'pgsql'
    ? $pdo->prepare('UPDATE counters SET last_number = last_number + 1 WHERE user_id = ? RETURNING last_number')
    : null;
$lockCounter = $pdo->prepare('SELECT last_number FROM counters WHERE user_id = ? FOR UPDATE');
$setCounter = $pdo->prepare('UPDATE counters SET last_number = ? WHERE user_id = ?');
$lastInsert = $pdo->prepare('UPDATE counters SET last_number = LAST_INSERT_ID(last_number + 1) WHERE user_id = ?');
$insertTodo = $pdo->prepare('INSERT INTO todos (user_id, number) VALUES (?, ?)');

$failed = 0;
for ($i = 0; $i < $count; $i++) {
    try {
        $pdo->beginTransaction();
        switch ($strategy) {
            case 'naive':
            case 'naive_unique':
                $maxPlusOne->execute([$userId]);
                $number = (int) $maxPlusOne->fetchColumn();
                break;
            case 'returning':
                $returning->execute([$userId]);
                $number = (int) $returning->fetchColumn();
                break;
            case 'for_update':
                $lockCounter->execute([$userId]);
                $number = (int) $lockCounter->fetchColumn() + 1;
                $setCounter->execute([$number, $userId]);
                break;
            case 'last_insert':
                $lastInsert->execute([$userId]);
                $number = (int) $pdo->query('SELECT LAST_INSERT_ID()')->fetchColumn();
                break;
            default:
                throw new InvalidArgumentException("Unknown strategy $strategy");
        }
        $insertTodo->execute([$userId, $number]);
        $pdo->commit();
    } catch (PDOException $e) {
        $pdo->rollBack();
        $failed++;
    }
}
echo "failed=$failed\n";
```
