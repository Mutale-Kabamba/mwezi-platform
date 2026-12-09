<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\HasMany;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'username',
        'email',
        'phone',
        'password',
        'role',
        'gender',
        'has_personal_cycle',
        'children_count',
        'preferred_language',
        'province',
        'district',
        'default_hub_id',
        'clinical_specialty',
        'primary_track',
        'professional_tracks',
        'educator_status',
        'educator_bio',
        'educator_applied_at',
        'educator_approved_at',
        'educator_approved_by',
        'hpcz_registration_number',
        'hpcz_verification_status',
        'hpcz_verified_at',
        'hpcz_verification_notes',
        'credential_verification_status',
        'credential_submitted_at',
        'credential_reviewed_at',
        'credential_reviewed_by',
        'credential_review_notes',
        'portal_permissions',
        'review_locales',
        'donor_default_anonymous',
        'admin_scope',
        'onboarding_completed_at',
        'avatar',
        'bio',
        'notification_preferences',
        'appearance_preferences',
        'two_factor_enabled',
        'discreet_mode_enabled',
        'pin_code_hash',
        'oauth_provider',
        'oauth_id',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'pin_code_hash',
    ];

    protected $appends = [
        'has_pin',
    ];

    public function getHasPinAttribute(): bool
    {
        return !is_null($this->pin_code_hash);
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'educator_applied_at' => 'datetime',
            'educator_approved_at' => 'datetime',
            'password' => 'hashed',
            'discreet_mode_enabled' => 'boolean',
            'two_factor_enabled' => 'boolean',
            'notification_preferences' => 'array',
            'appearance_preferences' => 'array',
            'has_personal_cycle' => 'boolean',
            'children_count' => 'integer',
            'professional_tracks' => 'array',
            'portal_permissions' => 'array',
            'review_locales' => 'array',
            'donor_default_anonymous' => 'boolean',
            'onboarding_completed_at' => 'datetime',
            'hpcz_verified_at' => 'datetime',
            'credential_submitted_at' => 'datetime',
            'credential_reviewed_at' => 'datetime',
            'default_hub_id' => 'integer',
        ];
    }

    public function defaultHub(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(CommunityServiceHub::class, 'default_hub_id');
    }

    public function privacySettings(): HasOne
    {
        return $this->hasOne(UserPrivacySetting::class);
    }

    public function cycleProfile(): HasOne
    {
        return $this->hasOne(CycleProfile::class);
    }

    public function cycleLogs(): HasMany
    {
        return $this->hasMany(CycleLog::class);
    }

    public function cyclePredictions(): HasMany
    {
        return $this->hasMany(CyclePrediction::class);
    }

    public function trustedConnections(): HasMany
    {
        return $this->hasMany(TrustedConnection::class, 'primary_user_id');
    }

    public function companionConnections(): HasMany
    {
        return $this->hasMany(TrustedConnection::class, 'trusted_user_id');
    }

    public function productRequests(): HasMany
    {
        return $this->hasMany(ProductAndEmergencyRequest::class);
    }

    public function healthReferrals(): HasMany
    {
        return $this->hasMany(HealthReferral::class);
    }

    public function learningProgress(): HasMany
    {
        return $this->hasMany(UserLearningProgress::class);
    }

    public function managedHub(): HasOne
    {
        return $this->hasOne(CommunityServiceHub::class, 'manager_user_id');
    }

    public function communityPosts(): HasMany
    {
        return $this->hasMany(CommunityPost::class);
    }

    public function supportTickets(): HasMany
    {
        return $this->hasMany(SupportTicket::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(UserDocument::class);
    }

    /**
     * Global vs. Per-Tier Feature Policy based on role, age_band, and parent permissions.
     */
    public function tierPolicy(): array
    {
        $ageBand = $this->cycleProfile?->age_band;
        $hasStartedPeriod = (bool) ($this->cycleProfile?->has_started_period ?? true);
        $isTier1 = $ageBand === '10_13_early_teen';
        $isMinor = in_array($ageBand, ['10_13_early_teen', '14_17_secondary'], true);

        $lunaAiLevel = 'full';
        if ($isTier1) {
            $guardianConn = $this->trustedConnections()
                ->where('status', 'active')
                ->whereIn('relationship', ['guardian', 'mother', 'father', 'aunt', 'uncle'])
                ->latest()
                ->first();
            $lunaAiLevel = $guardianConn?->permissions['luna_ai_level'] ?? 'restricted';
        }

        // Personal Cycle Tracker visibility:
        // - Tier 1 (10-13): only if cycles have started
        // - Male users or post-cycle / non-tracking supporters/clinicians: hidden unless female with has_personal_cycle = true
        $canUsePersonalTracker = true;
        if ($this->gender === 'male' || $this->has_personal_cycle === false) {
            $canUsePersonalTracker = false;
        } elseif ($isTier1 && !$hasStartedPeriod) {
            $canUsePersonalTracker = false;
        } elseif (in_array($this->role, ['trusted_contact', 'health_reviewer', 'community_partner', 'donor_sponsor'], true) && $this->has_personal_cycle !== true) {
            $canUsePersonalTracker = false;
        }

        // Shared Child / Partner Tracker (when child or partner explicitly allows cycle_phase access)
        $activeCompanionConns = $this->companionConnections()
            ->where('status', 'active')
            ->get();

        $sharedConn = $activeCompanionConns
            ->first(fn ($c) => $c->hasPermission('cycle_phase'));

        $parentPersona = null;
        if ($this->role === 'trusted_contact') {
            $firstParentConn = $activeCompanionConns->first(fn ($c) => in_array($c->resolveParentPersona($this), ['female_parent', 'male_parent'], true));
            if ($firstParentConn) {
                $parentPersona = $firstParentConn->resolveParentPersona($this);
            } elseif (($this->children_count ?? 0) > 0 || in_array($this->gender, ['female', 'male'], true)) {
                $parentPersona = $this->gender === 'male' ? 'male_parent' : 'female_parent';
            }
        }

        $sharedLabel = null;
        if ($sharedConn) {
            $rel = $sharedConn->relationship;
            $sharedLabel = in_array($rel, ['guardian', 'mother', 'father', 'aunt', 'uncle'], true)
                ? "Your Child's Tracker"
                : ($rel === 'partner' ? "Your Partner's Tracker" : 'Shared Tracker');
        }

        $adminMeta = $this->role === 'admin'
            ? \App\Support\AdminRoles::metadata($this->admin_scope)
            : null;

        return [
            'age_band' => $ageBand,
            'has_started_period' => $hasStartedPeriod,
            'is_tier_1' => $isTier1,
            'is_minor' => $isMinor,
            'parent_persona' => $parentPersona,
            'admin_role' => $adminMeta,
            'admin_permissions' => $adminMeta['permissions'] ?? [],
            'can_use_personal_tracker' => $canUsePersonalTracker,
            'can_view_shared_tracker' => !is_null($sharedConn),
            'shared_tracker_label' => $sharedLabel,
            'can_access_community' => !$isTier1,
            'can_post_community' => !$isTier1,
            'can_donate' => !$isMinor,
            'can_view_sponsor_portal' => !$isMinor,
            'can_view_srhr' => !$isTier1,
            'can_view_commercial_store' => !$isTier1,
            'can_view_fertility_analytics' => !$isMinor,
            'can_export_cycle_data' => !$isMinor,
            'can_share_externally' => !$isTier1,
            'luna_ai_level' => $lunaAiLevel,
            'anonymous_alias' => 'Learner_' . str_pad((string) $this->id, 2, '0', STR_PAD_LEFT),
            'educator_status' => $this->educator_status ?? 'none',
            'credential_verification_status' => $this->credential_verification_status ?? 'unsubmitted',
            'portal_permissions' => $this->effectivePortalPermissions(),
            'can_create_learning_content' => $this->isApprovedEducator(),
            'can_approve_learning_content' => $this->canApproveLearningContent(),
        ];
    }

    public function effectivePortalPermissions(): array
    {
        if ($this->role === 'admin') {
            return [
                'create_courses',
                'review_approve_content',
                'manage_clinical_care',
                'manage_luna_knowledge',
                'moderate_community',
                'view_research_insights',
            ];
        }

        // Legacy compatibility: already HPCZ-verified health reviewers with no explicit permissions array yet
        if (
            $this->role === 'health_reviewer'
            && $this->hpcz_verification_status === 'verified'
            && is_null($this->portal_permissions)
            && ($this->credential_verification_status ?? 'unsubmitted') === 'unsubmitted'
        ) {
            return [
                'create_courses',
                'review_approve_content',
                'manage_clinical_care',
                'manage_luna_knowledge',
            ];
        }

        if ($this->role === 'health_reviewer' && $this->credential_verification_status !== 'approved') {
            return [];
        }

        return array_values(array_unique((array) ($this->portal_permissions ?? [])));
    }

    public function hasPortalPermission(string $permission): bool
    {
        if ($this->role === 'admin') {
            return true;
        }

        return in_array($permission, $this->effectivePortalPermissions(), true);
    }

    public function isApprovedEducator(): bool
    {
        return $this->educator_status === 'approved'
            || $this->role === 'admin'
            || $this->hasPortalPermission('create_courses');
    }

    public function canApproveLearningContent(): bool
    {
        return $this->role === 'admin'
            || $this->hasPortalPermission('review_approve_content');
    }
}
