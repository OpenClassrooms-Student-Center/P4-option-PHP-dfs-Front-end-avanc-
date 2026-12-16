<?php

declare(strict_types=1);

namespace Tests\Support;

/**
 * Accès à la base SQLite de test (jamais la base de développement).
 */
final class TestDatabase
{
    public const RELATIVE_PATH = 'database/test.sqlite';

    public static function path(): string
    {
        return self::root() . '/' . self::RELATIVE_PATH;
    }

    public static function root(): string
    {
        return dirname(__DIR__, 2);
    }

    /**
     * Recrée la base de test et la peuple avec le seed reproductible.
     */
    public static function reset(): void
    {
        self::runScript('database/init.php');
        self::runScript('database/seed.php');
    }

    public static function pdo(): \PDO
    {
        return \App\Core\Database::connect(self::path());
    }

    public static function remove(): void
    {
        foreach ([self::path(), self::path() . '-journal'] as $file) {
            if (is_file($file)) {
                unlink($file);
            }
        }
    }

    private static function runScript(string $script): void
    {
        $root = self::root();
        $environment = array_merge(getenv(), [
            'DB_PATH' => self::RELATIVE_PATH,
            'APP_ENV' => 'test',
        ]);

        $process = proc_open(
            [PHP_BINARY, $root . '/' . $script],
            [1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
            $pipes,
            $root,
            $environment,
        );
        if (!is_resource($process)) {
            throw new \RuntimeException("Impossible de lancer $script");
        }

        stream_get_contents($pipes[1]);
        $errors = stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        $exitCode = proc_close($process);

        if ($exitCode !== 0) {
            throw new \RuntimeException("Échec de $script (code $exitCode) : $errors");
        }
    }
}
