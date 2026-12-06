<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TrustedConnection extends Model
{
    use HasFactory;

    protected $fillable = [
        'primary_user_id',
        'trusted_user_id',
        'invite_code',
        'contact_name',
        'contact_channel',
        'relationship',
        'permissions',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'permissions' => 'array',
        ];
    }

    public function primaryUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'primary_user_id');
    }

    public function trustedUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'trusted_user_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(ParentChildMessage::class, 'trusted_connection_id');
    }

    /**
     * Resolve parent/companion perspective: 'female_parent', 'male_parent', or 'companion'.
     */
    public function resolveParentPersona(?User $companionUser = null): string
    {
        $companion = $companionUser ?? ($this->relationLoaded('trustedUser') ? $this->trustedUser : null);
        $rel = strtolower((string) $this->relationship);
        $gender = strtolower((string) ($companion?->gender ?? ''));

        if (in_array($rel, ['father', 'uncle'], true)) {
            return 'male_parent';
        }

        if (in_array($rel, ['mother', 'aunt'], true)) {
            return 'female_parent';
        }

        if ($rel === 'guardian') {
            return $gender === 'male' ? 'male_parent' : 'female_parent';
        }

        return 'companion';
    }

    /**
     * Check a permission flag safely across associative maps and legacy indexed arrays.
     */
    public function hasPermission(string $key, ?bool $default = null): bool
    {
        $perms = $this->permissions;
        if (!is_array($perms)) {
            return $default ?? false;
        }

        // 1. Explicit associative boolean key
        if (array_key_exists($key, $perms) && !is_int($key)) {
            return (bool) $perms[$key];
        }

        // 2. Legacy indexed array (e.g. ['cycle_phase', 'support_tips'])
        if (in_array($key, $perms, true)) {
            return true;
        }

        if (!is_null($default)) {
            return $default;
        }

        $persona = $this->resolveParentPersona();
        $childAge = isset($perms['child_age']) ? (int) $perms['child_age'] : null;
        $isUnderOr15 = (bool) (($perms['child_under_15'] ?? false)
            || ($perms['child_15_or_below'] ?? false)
            || (!is_null($childAge) && $childAge <= 15)
            || in_array($perms['tier'] ?? '', ['tier_1_10_14', 'tier_1_10_13', 'tier_1_8_15'], true));

        return match ($key) {
            'share_learning_progress' => in_array($persona, ['female_parent', 'male_parent'], true),
            'cycle_phase' => $isUnderOr15,
            'share_calendar_dates' => $persona === 'female_parent' && $isUnderOr15 && $this->hasPermission('cycle_phase', true),
            'share_cycle_history' => false,
            'support_tips' => true,
            default => false,
        };
    }

    /**
     * Normalized permission flags for consistent controller & frontend rendering.
     */
    public function normalizedPermissions(?User $companionUser = null): array
    {
        $persona = $this->resolveParentPersona($companionUser);
        $childAge = isset($this->permissions['child_age']) ? (int) $this->permissions['child_age'] : null;
        $isUnderOr15 = (bool) (($this->permissions['child_under_15'] ?? false)
            || ($this->permissions['child_15_or_below'] ?? false)
            || (!is_null($childAge) && $childAge <= 15)
            || in_array($this->permissions['tier'] ?? '', ['tier_1_10_14', 'tier_1_10_13', 'tier_1_8_15'], true));

        $cyclePhase = $this->hasPermission('cycle_phase', $isUnderOr15);
        $defaultCalendar = $persona === 'female_parent' && $isUnderOr15 && $cyclePhase;

        return [
            'persona' => $persona,
            'share_learning_progress' => $this->hasPermission('share_learning_progress', in_array($persona, ['female_parent', 'male_parent'], true)),
            'cycle_phase' => $cyclePhase,
            'share_calendar_dates' => $cyclePhase && $this->hasPermission('share_calendar_dates', $defaultCalendar),
            'share_cycle_history' => $cyclePhase && $this->hasPermission('share_cycle_history', false),
            'support_tips' => $this->hasPermission('support_tips', true),
            'private_notes_locked' => true,
        ];
    }
}
