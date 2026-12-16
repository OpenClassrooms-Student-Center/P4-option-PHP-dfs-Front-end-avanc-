<?php

declare(strict_types=1);

/**
 * Bootstrap PHPUnit : démarre le serveur local sur la base de test isolée
 * et nettoie (arrêt du serveur, suppression de database/test.sqlite) en fin de run.
 */

require dirname(__DIR__) . '/vendor/autoload.php';

use Tests\Support\TestServer;

TestServer::start();

register_shutdown_function(static function (): void {
    TestServer::stop();
});
