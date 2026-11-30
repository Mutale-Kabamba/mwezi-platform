<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EducationalCategory extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'slug',
        'icon',
        'description',
        'sort_order',
    ];

    public function resources(): HasMany
    {
        return $this->hasMany(EducationalResource::class, 'category_id')->orderBy('is_featured', 'desc');
    }

    public function mythsAndFacts(): HasMany
    {
        return $this->hasMany(MythAndFact::class, 'category_id');
    }

    /**
     * Ensure default Mwezi learning categories exist so E-Studio & Learn Hub always have categories.
     */
    public static function ensureDefaults(): void
    {
        $defaults = [
            ['slug' => 'menstrual-hygiene', 'name' => 'Menstrual Hygiene & Period Care', 'icon' => 'droplet', 'description' => 'Safe period hygiene, pad care, and daily confidence.', 'sort_order' => 1],
            ['slug' => 'puberty-body-changes', 'name' => 'Puberty & Body Changes', 'icon' => 'sparkles', 'description' => 'Understanding growing up and normal body changes.', 'sort_order' => 2],
            ['slug' => 'cycle-tracking', 'name' => 'Cycle Tracking & Phases', 'icon' => 'calendar', 'description' => '21–35 day cycles, phases, and discharge signals.', 'sort_order' => 3],
            ['slug' => 'pain-wellness', 'name' => 'Pain Management & Wellness', 'icon' => 'heart', 'description' => 'Managing cramps, fatigue, and knowing when to seek care.', 'sort_order' => 4],
            ['slug' => 'myths-facts', 'name' => 'Myths, Facts & Confidence', 'icon' => 'shield', 'description' => 'Medically verified facts that bust period myths.', 'sort_order' => 5],
            ['slug' => 'reusable-pads', 'name' => 'Reusable Pads & Eco Care', 'icon' => 'leaf', 'description' => 'Washing, drying, and storing reusable cloth pads safely.', 'sort_order' => 6],
            ['slug' => 'reproductive-health', 'name' => 'Reproductive Health & Safeguarding', 'icon' => 'stethoscope', 'description' => 'Clinical guidance, safe referrals, and safeguarding.', 'sort_order' => 7],
        ];

        foreach ($defaults as $cat) {
            static::firstOrCreate(
                ['slug' => $cat['slug']],
                [
                    'name' => $cat['name'],
                    'icon' => $cat['icon'],
                    'description' => $cat['description'],
                    'sort_order' => $cat['sort_order'],
                ]
            );
        }
    }
}

