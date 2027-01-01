<?php
declare(strict_types=1);

namespace ZenitTools\Authorization;

/** Kizárólag az adott erőforrás és művelet kifejezett szerepkörlistája adhat jogot. */
final class PermissionGate
{
    /**
     * The caller supplies the authenticated role and a trusted, scoped policy.
     * Leave inputs untyped to reject coercion even from non-strict PHP callers.
     *
     * @param array<string,array<string,list<string>>> $grants Resource → action → roles.
     */
    public static function can($role, $action, $resource, $grants): bool
    {
        if (!self::code($role) || !self::code($action) || !self::code($resource)
            || !is_array($grants) || !is_array($grants[$resource] ?? null)) {
            return false;
        }

        $roles = $grants[$resource][$action] ?? null;
        if (!is_array($roles)) {
            return false;
        }

        // A hibás lista akkor is tilt, ha az elején már szerepelt a keresett kód.
        $index = 0;
        $matched = false;
        foreach ($roles as $key => $allowed) {
            if ($key !== $index++ || !self::code($allowed)) {
                return false;
            }
            if ($allowed === $role) {
                $matched = true;
            }
        }
        return $matched;
    }

    private static function code($value): bool
    {
        return is_string($value) && preg_match('/\A[A-Za-z_][A-Za-z0-9_.:-]*\z/', $value) === 1;
    }
}
