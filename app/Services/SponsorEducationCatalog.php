<?php

namespace App\Services;

use App\Models\EducationalCategory;
use App\Models\EducationalResource;

class SponsorEducationCatalog
{
    /**
     * Ensure dedicated Sponsor & Dignity Champion learning modules exist
     * without adding extra EducationalCategory rows (keeps the 7 core categories intact).
     */
    public static function ensureSeeded(): void
    {
        EducationalCategory::ensureDefaults();

        if (EducationalResource::where('slug', 'sponsor-guide-how-dignity-kits-transform-attendance')->exists()) {
            return;
        }

        $categories = EducationalCategory::pluck('id', 'slug');
        $hygieneCatId = $categories['menstrual-hygiene'] ?? $categories->first();
        $reusableCatId = $categories['reusable-pads'] ?? $hygieneCatId;
        $mythsCatId = $categories['myths-facts'] ?? $hygieneCatId;
        $safeguardingCatId = $categories['reproductive-health'] ?? $hygieneCatId;

        $guides = [
            [
                'category_id' => $hygieneCatId,
                'audience_persona' => 'donor_sponsor',
                'format' => 'article',
                'course_group_slug' => 'sponsor-dignity-curriculum',
                'course_title' => 'Dignity Sponsor Impact Curriculum',
                'module_order' => 1,
                'read_time_minutes' => 4,
                'title' => 'How Dignity Kits Keep Girls in School All Month',
                'slug' => 'sponsor-guide-how-dignity-kits-transform-attendance',
                'summary' => 'Understand why period poverty causes missed school days in Zambia and how K150 kits change attendance.',
                'body_content' => <<<'MD'
## Why Your Sponsorship Directly Protects Classroom Time

Across Zambia, adolescent girls miss **3 to 5 school days each month** when they lack safe pads, soap, or spare underwear. Over one academic year, that adds up to nearly a full month of lost learning.

### What Goes Inside an Emergency Dignity Kit
- **2 packs of breathable disposable pads** or **4-pad reusable cloth kit** for immediate school readiness.
- **Mild washing soap & discreet waterproof carry pouch** so girls can wash or store used pads safely.
- **Verified cycle & hygiene guide** in English, Bemba, Nyanja, Tonga, or Lozi.

### Measuring Real Change
Every fulfilled sponsorship is tracked by verified school and NGO partner hubs in Lusaka, Copperbelt, Southern, Central, and Northern provinces—linking real pads on shelves to real students supported.
MD,
            ],
            [
                'category_id' => $reusableCatId,
                'audience_persona' => 'donor_sponsor',
                'format' => 'step_by_step_guide',
                'course_group_slug' => 'sponsor-dignity-curriculum',
                'course_title' => 'Dignity Sponsor Impact Curriculum',
                'module_order' => 2,
                'read_time_minutes' => 4,
                'title' => 'Disposable vs. Reusable Pads: How Hubs Allocate Your Gift',
                'slug' => 'sponsor-guide-disposable-vs-reusable-allocation',
                'summary' => 'Learn when partner schools distribute disposable emergency packs versus 18-month reusable pad kits.',
                'body_content' => <<<'MD'
## Matching Product Types to Local School & Community Needs

Different communities face different water and sanitation realities. Verified Mwezi hubs carefully balance disposable and reusable supplies so every gift fits safely.

### 1. When Emergency Disposable Packs Are Best
- Boarding pupils during unexpected first periods at school.
- Clinics and rural outreach events where clean private drying space is limited.

### 2. When Reusable Cloth Pad Kits Shine
- Sustainable **18 to 24 month protection** for households with reliable water and soap access.
- Paired with Mwezi's cold-water soaking and sunlight-drying checklist to prevent infections.
MD,
            ],
            [
                'category_id' => $safeguardingCatId,
                'audience_persona' => 'donor_sponsor',
                'format' => 'article',
                'course_group_slug' => 'sponsor-dignity-curriculum',
                'course_title' => 'Dignity Sponsor Impact Curriculum',
                'module_order' => 3,
                'read_time_minutes' => 3,
                'title' => 'Dignity-First Giving & Child Safeguarding Ethics',
                'slug' => 'sponsor-guide-dignity-first-safeguarding',
                'summary' => 'How Mwezi protects recipients\' privacy, prevents stigma in schools, and verifies every partner hub.',
                'body_content' => <<<'MD'
## Respectful Giving Without Exposure or Stigma

Supporting a girl's menstrual dignity means never embarrassing her or revealing her personal health details.

### Mwezi's Privacy-Preserving Sponsorship Standard
1. **Zero Public Recipient Photos:** Mwezi never requires girls to pose with pads or share personal cycle records with donors.
2. **Verified Partner Check-Ins:** Drop-off gifts and financial pledges go through screened school matrons, NGOs, and clinics.
3. **Anonymous Impact Tracking:** Sponsors track exact kit counts, hubs reached, and fulfillment milestones transparently.
MD,
            ],
            [
                'category_id' => $mythsCatId,
                'audience_persona' => 'donor_sponsor',
                'format' => 'quiz',
                'course_group_slug' => 'sponsor-dignity-curriculum',
                'course_title' => 'Dignity Sponsor Impact Curriculum',
                'module_order' => 4,
                'read_time_minutes' => 3,
                'title' => 'Supporting Adolescents Without Stigma: Ally Readiness Check',
                'slug' => 'sponsor-guide-allyship-and-myths',
                'summary' => 'Key facts sponsors and community allies should know to champion menstrual dignity across Zambia.',
                'body_content' => <<<'MD'
## Becoming a Stigma-Free Champion

Menstruation is a healthy biological milestone, never something shameful, unclean, or secret.

### How Sponsors & Allies Amplify Impact
- Speak openly and respectfully about menstrual health as a normal education & health priority.
- Encourage schools to provide covered waste bins, clean water, and safe private restrooms.
- Support both mothers, fathers, and educators with accurate, medically reviewed Mwezi resources.
MD,
                'quiz_questions' => [
                    [
                        'question' => 'Why does Mwezi protect recipient girls\' identities from public donor feeds?',
                        'options' => [
                            'To preserve student privacy, safeguarding, and menstrual dignity',
                            'Because pads cannot be counted accurately',
                            'Only adults use the platform',
                        ],
                        'correct_index' => 0,
                    ],
                    [
                        'question' => 'How long does a quality reusable cloth pad kit typically last with proper washing & sun drying?',
                        'options' => [
                            '1 week',
                            '18 to 24 months',
                            '1 month',
                        ],
                        'correct_index' => 1,
                    ],
                ],
            ],
        ];

        foreach ($guides as $guide) {
            EducationalResource::updateOrCreate(
                ['slug' => $guide['slug']],
                array_merge($guide, [
                    'review_status' => 'approved',
                    'is_featured' => true,
                    'offline_cacheable' => true,
                ])
            );
        }
    }
}
