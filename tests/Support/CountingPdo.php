<?php

declare(strict_types=1);

namespace Tests\Support;

/**
 * PDO instrumenté : compte les requêtes préparées exécutées.
 */
final class CountingPdo extends \PDO
{
    public int $queryCount = 0;

    public function __construct(string $dsn)
    {
        parent::__construct($dsn, null, null, [
            \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
            \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC,
            \PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $this->exec('PRAGMA foreign_keys = ON');
    }

    public function prepare(string $query, array $options = []): \PDOStatement|false
    {
        $this->queryCount++;

        return parent::prepare($query, $options);
    }
}
