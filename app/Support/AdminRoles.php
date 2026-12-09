<?php

namespace App\Support;

use App\Models\User;

class AdminRoles
{
    public const SUPER_ADMIN = 'super_admin';
    public const OPERATIONS_ADMIN = 'operations_admin';
    public const SAFEGUARDING_OFFICER = 'safeguarding_officer';
    public const CONTENT_LOCALIZATION_ADMIN = 'content_localization_admin';
    public const PARTNER_SPONSORSHIP_ADMIN = 'partner_sponsorship_admin';
    public const ME_ANALYST = 'me_analyst';

    /**
     * Structured administration role definitions and permissions.
     */
    public static function definitions(): array
    {
        return [
            self::SUPER_ADMIN => [
                'key' => self::SUPER_ADMIN,
                'label' => 'Super Administrator',
                'description' => 'Full platform governance, user lifecycle & system logs.',
                'permissions' => ['*'],
            ],
            self::OPERATIONS_ADMIN => [
                'key' => self::OPERATIONS_ADMIN,
                'label' => 'Operations Admin',
                'description' => 'Manage emergency supply requests, hub approvals & user support.',
                'permissions' => ['partners.manage', 'supplies.manage', 'users.view', 'logs.view', 'house_rules.manage'],
            ],
            self::SAFEGUARDING_OFFICER => [
                'key' => self::SAFEGUARDING_OFFICER,
                'label' => 'Safeguarding & Moderation Officer',
                'description' => 'Enforce house rules, moderate community posts & monitor Luna safety alerts.',
                'permissions' => ['safeguarding.manage', 'community.moderate', 'house_rules.manage', 'users.view', 'logs.view'],
            ],
            self::CONTENT_LOCALIZATION_ADMIN => [
                'key' => self::CONTENT_LOCALIZATION_ADMIN,
                'label' => 'Content & Localization Admin',
                'description' => 'Manage E-Studio modules, local translations & medical review workflows.',
                'permissions' => ['content.manage', 'review.manage', 'house_rules.view'],
            ],
            self::PARTNER_SPONSORSHIP_ADMIN => [
                'key' => self::PARTNER_SPONSORSHIP_ADMIN,
                'label' => 'Partner & Sponsorship Admin',
                'description' => 'Approve school/NGO hubs, MOUs, drop-offs & sponsor allocations.',
                'permissions' => ['partners.manage', 'donations.manage', 'supplies.manage'],
            ],
            self::ME_ANALYST => [
                'key' => self::ME_ANALYST,
                'label' => 'M&E Impact Analyst',
                'description' => 'Read anonymized M&E analytics, impact exports & platform telemetry logs.',
                'permissions' => ['reports.view', 'reports.export', 'logs.view'],
            ],
        ];
    }

    /**
     * Legacy scope alias mapping so older accounts continue working seamlessly.
     */
    public static function normalize(?string $scope): string
    {
        return match ($scope) {
            'partner_ops' => self::PARTNER_SPONSORSHIP_ADMIN,
            'content_studio' => self::CONTENT_LOCALIZATION_ADMIN,
            'me_reports' => self::ME_ANALYST,
            'super_admin',
            'operations_admin',
            'safeguarding_officer',
            'content_localization_admin',
            'partner_sponsorship_admin',
            'me_analyst' => $scope,
            default => self::SUPER_ADMIN,
        };
    }

    /**
     * Keys accepted during Admin user creation/editing (including backward-compatible legacy keys).
     */
    public static function acceptedInputKeys(): array
    {
        return [
            self::SUPER_ADMIN,
            self::OPERATIONS_ADMIN,
            self::SAFEGUARDING_OFFICER,
            self::CONTENT_LOCALIZATION_ADMIN,
            self::PARTNER_SPONSORSHIP_ADMIN,
            self::ME_ANALYST,
            'partner_ops',
            'content_studio',
            'me_reports',
        ];
    }

    public static function optionsForUi(): array
    {
        return array_values(array_map(fn (array $role) => [
            'key' => $role['key'],
            'label' => $role['label'],
            'description' => $role['description'],
            'permissions' => $role['permissions'],
        ], self::definitions()));
    }

    public static function metadata(?string $scope): array
    {
        $normalized = self::normalize($scope);
        $defs = self::definitions();

        return $defs[$normalized] ?? $defs[self::SUPER_ADMIN];
    }

    public static function hasPermission(?User $user, string $permission): bool
    {
        if (!$user || $user->role !== 'admin') {
            return false;
        }

        $meta = self::metadata($user->admin_scope);
        $perms = $meta['permissions'] ?? [];

        return in_array('*', $perms, true) || in_array($permission, $perms, true);
    }
}
