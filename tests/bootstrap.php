<?php

declare(strict_types=1);

/**
 * Bootstrap PHPUnit : vérifie le serveur local lancé par `composer start`
 * (avec DB_PATH=database/test.sqlite) et nettoie la base de test en fin de run.
 */

require dirname(__DIR__) . '/vendor/autoload.php';

use Tests\Support\TestServer;

TestServer::start();

register_shutdown_function(static function (): void {
    TestServer::stop();
});
