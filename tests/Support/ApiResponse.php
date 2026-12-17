<?php

declare(strict_types=1);

namespace Tests\Support;

/**
 * Réponse HTTP d'un test d'intégration.
 */
final class ApiResponse
{
    public function __construct(
        public readonly int $status,
        public readonly ?array $json,
        public readonly string $raw,
    ) {
    }
}
