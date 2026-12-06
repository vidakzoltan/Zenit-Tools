<?php
declare(strict_types=1);

namespace ZenitTools\Bootstrap;

use RuntimeException;

final class StartupPlan
{
    /**
     * Resolve and preflight trusted file lists without loading any application code.
     * The caller executes the returned phases in its own PHP include scope.
     */
    public static function prepare(string $root, array $phases, array $requiredExtensions = []): array
    {
        $normalized = str_replace('\\', '/', $root);
        if (preg_match('~^(?:/|[A-Za-z]:/)~', $normalized) !== 1 || !is_dir($root)) {
            throw new RuntimeException('BOOTSTRAP_ROOT_UNAVAILABLE');
        }
        if (!$phases || $requiredExtensions !== array_values($requiredExtensions)) {
            throw new RuntimeException('BOOTSTRAP_INVALID_PLAN');
        }
        foreach ($requiredExtensions as $extension) {
            if (!is_string($extension) || $extension === '') {
                throw new RuntimeException('BOOTSTRAP_INVALID_PLAN');
            }
            if (!extension_loaded($extension)) {
                throw new RuntimeException('BOOTSTRAP_EXTENSION_UNAVAILABLE');
            }
        }

        $base = rtrim($root, '/\\') . DIRECTORY_SEPARATOR;
        $resolved = [];
        $seen = [];
        foreach ($phases as $phase => $files) {
            if (!is_string($phase) || preg_match('/\A[a-z][a-z0-9-]*\z/', $phase) !== 1
                || !is_array($files) || $files !== array_values($files)) {
                throw new RuntimeException('BOOTSTRAP_INVALID_PLAN');
            }
            $resolved[$phase] = [];
            foreach ($files as $file) {
                if (!is_string($file) || preg_match('~\A(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+\.php\z~', $file) !== 1
                    || isset($seen[strtolower($file)])) {
                    throw new RuntimeException('BOOTSTRAP_INVALID_PLAN');
                }
                $path = $base . str_replace('/', DIRECTORY_SEPARATOR, $file);
                if (!is_file($path) || !is_readable($path)) {
                    throw new RuntimeException('BOOTSTRAP_FILE_UNAVAILABLE');
                }
                $seen[strtolower($file)] = true;
                $resolved[$phase][] = $path;
            }
        }
        return $resolved;
    }
}
