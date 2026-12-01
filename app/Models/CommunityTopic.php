<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CommunityTopic extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'slug',
        'description',
        'audience_scope',
        'color',
        'icon',
        'sort_order',
    ];

    public function posts(): HasMany
    {
        return $this->hasMany(CommunityPost::class, 'topic_id')->where('moderation_status', 'approved')->latest();
    }

    /**
     * Ensure Mwezi's default community topics exist so the forum & composer are never empty.
     */
    public static function ensureDefaults(): void
    {
        $defaults = [
            [
                'slug' => 'cramp-relief-comfort',
                'name' => 'Cramp Relief & Comfort',
                'description' => 'Safe tips for managing period pain, warmth, hydration, and rest.',
                'audience_scope' => 'girls_only',
                'color' => '#7C3AED',
                'icon' => 'heart',
                'sort_order' => 1,
            ],
            [
                'slug' => 'reusable-pads-care',
                'name' => 'Reusable Pads & Hygiene',
                'description' => 'Washing, drying during rainy season, and choosing comfortable pads.',
                'audience_scope' => 'open_community',
                'color' => '#059669',
                'icon' => 'sparkles',
                'sort_order' => 2,
            ],
            [
                'slug' => 'school-exam-confidence',
                'name' => 'School & Exam Confidence',
                'description' => 'Staying focused in class, emergency kits, and school support.',
                'audience_scope' => 'girls_only',
                'color' => '#DB2777',
                'icon' => 'book',
                'sort_order' => 3,
            ],
            [
                'slug' => 'myths-culture-stigma',
                'name' => 'Myths, Culture & Stigma',
                'description' => 'Breaking period taboos respectfully across our communities.',
                'audience_scope' => 'open_community',
                'color' => '#D97706',
                'icon' => 'shield',
                'sort_order' => 4,
            ],
            [
                'slug' => 'ask-a-clinician',
                'name' => 'Ask a Midwife / Clinician',
                'description' => 'General menstrual health questions answered by verified specialists.',
                'audience_scope' => 'ask_an_expert',
                'color' => '#2563EB',
                'icon' => 'stethoscope',
                'sort_order' => 5,
            ],
            [
                'slug' => 'parent-family-support',
                'name' => 'Parent & Family Support',
                'description' => 'Guides and open conversations for mothers, fathers, and guardians.',
                'audience_scope' => 'trusted_support_circle',
                'color' => '#9333EA',
                'icon' => 'users',
                'sort_order' => 6,
            ],
            [
                'slug' => 'mood-mental-wellness',
                'name' => 'Mood & Self-Care',
                'description' => 'Emotional wellbeing, PMS support, and gentle self-care routines.',
                'audience_scope' => 'open_community',
                'color' => '#EC4899',
                'icon' => 'smile',
                'sort_order' => 7,
            ],
        ];

        foreach ($defaults as $item) {
            static::firstOrCreate(
                ['slug' => $item['slug']],
                $item
            );
        }
    }
}

