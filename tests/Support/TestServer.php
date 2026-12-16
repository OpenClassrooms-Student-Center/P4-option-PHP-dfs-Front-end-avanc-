<?php

declare(strict_types=1);

namespace Tests\Support;

/**
 * Serveur PHP local lancé sur un port libre, branché sur la base de test.
 */
final class TestServer
{
    /** @var resource|null */
    private static $process = null;

    private static ?string $baseUrl = null;

    public static function start(): void
    {
        if (self::$process !== null) {
            return;
        }

        $root = TestDatabase::root();
        $port = self::freePort();
        $environment = array_merge(getenv(), [
            'DB_PATH' => TestDatabase::RELATIVE_PATH,
            'APP_ENV' => 'test',
        ]);

        $process = proc_open(
            [PHP_BINARY, '-S', '127.0.0.1:' . $port, '-t', $root . '/public', $root . '/public/index.php'],
            [0 => ['pipe', 'r'], 1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']],
            $pipes,
            $root,
            $environment,
        );
        if (!is_resource($process)) {
            throw new \RuntimeException('Impossible de démarrer le serveur PHP de test');
        }
        fclose($pipes[0]);

        self::$baseUrl = 'http://127.0.0.1:' . $port;
        $deadline = microtime(true) + 5.0;
        while (microtime(true) < $deadline) {
            $health = @file_get_contents(self::$baseUrl . '/health');
            if (is_string($health) && str_contains($health, '"success":true')) {
                self::$process = $process;

                return;
            }
            usleep(100_000);
        }

        proc_terminate($process);
        proc_close($process);
        throw new \RuntimeException('Le serveur PHP de test ne répond pas sur ' . self::$baseUrl);
    }

    public static function stop(): void
    {
        if (self::$process !== null) {
            proc_terminate(self::$process);
            proc_close(self::$process);
            self::$process = null;
        }
        self::$baseUrl = null;
        TestDatabase::remove();
    }

    public static function baseUrl(): string
    {
        if (self::$baseUrl === null) {
            throw new \RuntimeException('Serveur de test non démarré');
        }

        return self::$baseUrl;
    }

    private static function freePort(): int
    {
        $socket = stream_socket_server('tcp://127.0.0.1:0', $errorCode, $errorMessage);
        if ($socket === false) {
            throw new \RuntimeException("Impossible de trouver un port libre : $errorMessage");
        }
        $name = stream_socket_get_name($socket, false);
        fclose($socket);
        if ($name === false) {
            throw new \RuntimeException('Port libre introuvable');
        }

        return (int) substr($name, strrpos($name, ':') + 1);
    }
}
