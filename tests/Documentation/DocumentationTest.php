<?php

declare(strict_types=1);

namespace Tests\Documentation;

use PHPUnit\Framework\TestCase;
use Symfony\Component\Yaml\Yaml;
use Tests\Support\TestDatabase;

/**
 * Qualité du code et de la documentation OpenAPI.
 */
final class DocumentationTest extends TestCase
{
    /** Le lint PHP passe et docs/openapi.yaml reste valide, complet et synchronisé avec les contraintes clés. */
    public function testLintAndOpenApiStayValid(): void
    {
        $root = TestDatabase::root();
        $process = proc_open(
            ['composer', 'lint'],
            [1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
            $pipes,
            $root,
            array_merge(getenv(), ['COMPOSER_NO_INTERACTION' => '1']),
        );
        self::assertIsResource($process, 'Impossible de lancer composer lint');

        $output = stream_get_contents($pipes[1]) . stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        $exitCode = proc_close($process);

        self::assertSame(0, $exitCode, "composer lint a échoué :\n$output");
        self::assertStringNotContainsString('Parse error', $output);
        self::assertStringNotContainsString('Errors parsing', $output);
        self::assertStringContainsString('No syntax errors detected', $output);

        $document = Yaml::parseFile($root . '/docs/openapi.yaml');
        self::assertIsArray($document);
        self::assertCount(16, $document['paths']);

        $operations = 0;
        foreach ($document['paths'] as $pathItem) {
            foreach (['get', 'post', 'put', 'delete', 'patch'] as $method) {
                if (isset($pathItem[$method])) {
                    $operations++;
                }
            }
        }
        self::assertSame(26, $operations);

        $references = [];
        self::collectReferences($document, $references);
        self::assertNotEmpty($references);
        foreach (array_unique($references) as $reference) {
            self::assertMatchesRegularExpression('~^#/components/([a-zA-Z]+)/([A-Za-z]+)$~', $reference);
            [, $section, $name] = explode('/', substr($reference, 2), 3);
            self::assertArrayHasKey($section, $document['components'], "Section manquante pour $reference");
            self::assertArrayHasKey($name, $document['components'][$section], "Référence non résolue : $reference");
        }

        foreach (['TaskCreate', 'TaskUpdate'] as $schema) {
            self::assertSame(
                50,
                $document['components']['schemas'][$schema]['properties']['assigneeIds']['maxItems'] ?? null,
                "maxItems: 50 attendu sur $schema.assigneeIds",
            );
        }
        self::assertArrayHasKey('CommentNotFound', $document['components']['responses']);
        self::assertArrayHasKey('CommentInput', $document['components']['schemas']);
    }

    /**
     * @param list<string> $references
     */
    private static function collectReferences(mixed $node, array &$references): void
    {
        if (!is_array($node)) {
            return;
        }
        foreach ($node as $key => $value) {
            if ($key === '$ref' && is_string($value)) {
                $references[] = $value;
            } else {
                self::collectReferences($value, $references);
            }
        }
    }
}
