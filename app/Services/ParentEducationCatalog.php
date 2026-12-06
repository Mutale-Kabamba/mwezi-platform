<?php

namespace App\Services;

use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\LunaKnowledgeChunk;

class ParentEducationCatalog
{
    /**
     * Ensure dedicated Mother, Father, Menstrual Hygiene, and Product Disposal guides exist.
     */
    public static function ensureSeeded(): void
    {
        EducationalCategory::ensureDefaults();

        // Fast check so we do not re-query every row on every request once seeded
        if (EducationalResource::where('slug', 'fathers-guide-puberty-first-year-cycles')->exists()) {
            return;
        }

        $categories = EducationalCategory::pluck('id', 'slug');
        $parentCatId = $categories['family-partner-support'] ?? $categories['puberty-body-changes'] ?? $categories->first();
        $hygieneCatId = $categories['menstrual-hygiene'] ?? $parentCatId;
        $disposalCatId = $categories['product-disposal'] ?? $categories['reusable-pads'] ?? $hygieneCatId;

        $guides = [
            // --- MOTHER PARENT LEARNING CENTRE ---
            [
                'category_id' => $parentCatId,
                'audience_persona' => 'mother_guardian',
                'format' => 'step_by_step_guide',
                'course_group_slug' => 'mother-parent-learning-centre',
                'course_title' => 'Mother & Female Guardian Coaching Path',
                'module_order' => 1,
                'read_time_minutes' => 5,
                'title' => 'Understanding Puberty, Adolescence & First-Year Cycles',
                'slug' => 'mothers-guide-menstruation-puberty-adolescence',
                'summary' => 'How puberty shapes physical and emotional changes, and why menstrual cycles are often irregular during the first two years.',
                'body_content' => <<<'MD'
## Guiding Your Daughter Through Puberty with Warmth

When a girl approaches menarche (her first period), usually between ages 9 and 15, her body and emotions go through normal, healthy changes. As a mother or female guardian, your calm reassurance builds lifelong confidence.

### 1. Changes During Adolescence
- **Physical growth:** Breast budding, growth spurts, underarm and pubic hair, widening hips, and clear/whitish vaginal discharge 6–12 months before the first period.
- **Emotional shifts:** Fluctuating estrogen and progesterone can bring heightened sensitivity, desire for privacy, or sudden tiredness. Validate her feelings rather than teasing or dismissing them.

### 2. First-Year Menstrual Cycle Changes
- During the **first 1 to 2 years of menstruation**, the brain-to-ovary hormone pathway is still maturing.
- Cycles may arrive **21 to 45 days apart**, skip a month, or vary between light and moderate flow. This is normal adolescent development.
- Encourage gentle cycle tracking so she learns her body's signals without anxiety.

### 3. Preparing Her Early
- Show her how a pad sticks into underwear *before* her first period starts.
- Pack a small **School Readiness Pouch** together (2 pads, clean underwear, tissue, and a discreet wrapping bag).
MD,
            ],
            [
                'category_id' => $parentCatId,
                'audience_persona' => 'mother_guardian',
                'format' => 'article',
                'course_group_slug' => 'mother-parent-learning-centre',
                'course_title' => 'Mother & Female Guardian Coaching Path',
                'module_order' => 2,
                'read_time_minutes' => 5,
                'title' => 'Menstrual Products, Nutrition & Everyday Wellbeing',
                'slug' => 'mothers-guide-products-nutrition-concerns',
                'summary' => 'Comparing disposable and reusable products, supporting iron-rich nutrition, and easing common menstrual discomforts.',
                'body_content' => <<<'MD'
## Choosing Safe Products & Supporting Her Body

Every girl's comfort and household routine is different. Help your daughter understand safe menstrual options and nourishing habits.

### 1. Understanding Different Menstrual Products
- **Disposable Sanitary Pads:** Convenient for school and heavy days; should be changed every **4–6 hours** and never flushed.
- **Reusable Cloth Pads:** Durable, breathable cotton pads with a leak-proof layer that last 18–24 months when soaked in cold water, washed with mild soap, and dried in direct sunlight.
- **Period Underwear & Menstrual Cups:** Helpful options for older teens once they feel comfortable with their anatomy and water/sanitation access.

### 2. Nutrition & General Wellbeing During Menstruation
- **Iron-rich foods** replenish blood loss: beans, kapenta, dark leafy greens (*chibwabwa*, rape, spinach), groundnuts, eggs, and liver, paired with vitamin C (oranges, tomatoes, baobab) to boost iron absorption.
- **Hydration & rest:** Warm water, ginger tea, light stretching, and 8 hours of sleep ease fatigue and mild pelvic cramps.

### 3. Common Menstrual Health Concerns
- Mild lower-abdominal cramps on days 1–2, slight bloating, breast tenderness, and mild tiredness are common and respond well to a warm cloth/bottle and rest.
MD,
            ],
            [
                'category_id' => $parentCatId,
                'audience_persona' => 'mother_guardian',
                'format' => 'checklist',
                'course_group_slug' => 'mother-parent-learning-centre',
                'course_title' => 'Mother & Female Guardian Coaching Path',
                'module_order' => 3,
                'read_time_minutes' => 4,
                'title' => 'Open Mother–Daughter Conversations & When to See a Clinician',
                'slug' => 'mothers-guide-open-communication-medical-red-flags',
                'summary' => 'Practical ways to talk without shame or fear, plus medical warning signs that require a clinic visit.',
                'body_content' => <<<'MD'
## Talking Openly & Knowing When to Seek Medical Care

Many girls stay silent about period pain or leaks out of fear of scolding. Replace silence with everyday, stigma-free check-ins.

### 1. How to Communicate Openly with Your Daughter
- **Start with short, natural moments** (while walking, cooking, or shopping) rather than a single intimidating lecture.
- **Avoid fear-based taboos:** Menstruation does not mean a girl is "naughty"; it is a healthy biological milestone.
- **Respect her growing privacy:** Let her share cycle updates voluntarily and use Mwezi's **Connect** tab for gentle check-ins.

### 2. Recognising When Professional Medical Advice Is Needed
Visit a verified adolescent-friendly clinic if your daughter experiences:
- **Severe pain** that causes fainting, vomiting, or regularly keeps her out of school even after rest and standard pain relief.
- **Heavy bleeding** soaking through 1 or more pads every hour for 2+ hours, or bleeding lasting longer than **7–8 days**.
- **Unusual discharge** with a strong foul odour, itching, burning, or fever.
- **No first period by age 16**, or periods stopping for more than 6 months after previously becoming regular.
MD,
            ],

            // --- MENSTRUAL HYGIENE EDUCATION (MOTHER & DAUGHTER COACHING) ---
            [
                'category_id' => $hygieneCatId,
                'audience_persona' => 'hygiene_guide',
                'format' => 'step_by_step_guide',
                'course_group_slug' => 'mother-hygiene-coaching',
                'course_title' => 'Menstrual Hygiene Coaching for Mothers & Daughters',
                'module_order' => 1,
                'read_time_minutes' => 4,
                'title' => 'Daily Menstrual Hygiene: Safe Cleaning, Pad Changing & Rash Prevention',
                'slug' => 'mothers-hygiene-guide-cleaning-changing-prevention',
                'summary' => 'Essential personal care habits, why clean products matter, and preventing irritation or infections.',
                'body_content' => <<<'MD'
## Guiding Your Daughter on Safe Menstrual Hygiene

Good hygiene keeps your daughter comfortable, confident, and protected against skin irritation and urinary or reproductive tract infections.

### 1. Proper Cleaning & Personal Care
- Wash hands with soap and clean water **before and after** changing a menstrual product.
- Wash the external genital area (vulva) gently with **clean plain water** from **front to back** (never back to front, which transfers bacteria).
- **Never douche** or insert perfumed soaps, herbs, or antiseptics inside the vagina—the vagina cleans itself naturally.

### 2. Appropriate Use & Changing of Menstrual Products
- Change disposable or reusable pads every **4 to 6 hours** (more often on heavy day 1–2), even when flow seems light, to prevent dampness, odour, and bacterial growth.
- Wear clean, breathable cotton underwear and change immediately if stained or damp.

### 3. Preventing Common Hygiene-Related Problems
- Damp, unwashed, or poorly rinsed cloth pads cause chafing and fungal rashes. Always ensure reusable pads are rinsed until water runs clear and **100% sun-dried** before storage.
MD,
            ],
            [
                'category_id' => $hygieneCatId,
                'audience_persona' => 'hygiene_guide',
                'format' => 'checklist',
                'course_group_slug' => 'mother-hygiene-coaching',
                'course_title' => 'Menstrual Hygiene Coaching for Mothers & Daughters',
                'module_order' => 2,
                'read_time_minutes' => 5,
                'title' => 'Hygiene at School, Public Spaces & When Water Access Is Limited',
                'slug' => 'mothers-hygiene-school-public-limited-water',
                'summary' => 'Practical routines for school washrooms, public outings, and staying hygienic during water shortages.',
                'body_content' => <<<'MD'
## Staying Confident at School & During Low-Water Days

Limited water or busy school washrooms should never force a girl out of class. Teach your daughter these practical strategies:

### 1. Maintaining Hygiene at School & Public Spaces
- Pack a **School Period Pouch**: 2 clean pads, 1 spare cotton underwear, tissues/unscented wipes, a small bottle of drinking/handwashing water, and a waterproof zip-pouch (if using reusable pads) or paper wrap (for disposable pads).
- Know where the school matron, guidance teacher, or Mwezi partner safe-room keeps emergency pads.

### 2. Managing Menstrual Hygiene When Water Is Limited
- **Prioritize clean stored water:** Keep a covered jug or 500 ml bottle specifically for handwashing and external rinsing during water cuts.
- **Unscented damp cloth / tissue wipe:** Gently wipe externally front-to-back, pat dry with clean tissue, and change into a fresh dry pad on schedule.
- **Reusable pads during water rationing:** Store used pads folded inside a sealed waterproof pouch during school hours, then pre-soak in a small basin of cold water at home before washing with mild bar soap and hanging in direct sunlight.
MD,
            ],

            // --- MENSTRUAL PRODUCT DISPOSAL EDUCATION ---
            [
                'category_id' => $disposalCatId,
                'audience_persona' => 'disposal_guide',
                'format' => 'step_by_step_guide',
                'course_group_slug' => 'safe-menstrual-disposal-care',
                'course_title' => 'Responsible Menstrual Product Disposal & Reusable Care',
                'module_order' => 1,
                'read_time_minutes' => 4,
                'title' => 'Safe Pad Wrapping & Disposal: Why Pads Must Never Be Flushed',
                'slug' => 'responsible-pad-wrapping-disposal-never-flush',
                'summary' => 'Step-by-step sanitary wrapping, safe disposal at home and school, and protecting toilets and plumbing.',
                'body_content' => <<<'MD'
## Responsible & Dignified Disposal of Disposable Pads

Proper disposal protects sanitation workers, family members, school toilets, and community water systems.

### 1. How to Wrap Used Menstrual Products Before Disposal
1. Fold the used pad inward so the soiled surface is enclosed.
2. Roll it tightly and wrap it neatly in **clean waste paper, newspaper, or the wrapper of the new pad**.
3. Place the wrapped bundle into a **covered sanitary bin** or designated household waste bin out of reach of young children and pets.
4. Wash hands thoroughly with soap and water.

### 2. Why Menstrual Products Must NEVER Be Flushed
- Disposable pads contain **super-absorbent polymers and plastic backing** that swell up to 10x their size in water and **do not break down**.
- Flushing pads blocks household pipes, causes raw sewage overflows in school washrooms, and clogs municipal sewer lines.
- Even in pit latrines, plastic-backed pads prevent pit emptying and contaminate soil—use covered waste bins or approved school incinerators where available.
MD,
            ],
            [
                'category_id' => $disposalCatId,
                'audience_persona' => 'disposal_guide',
                'format' => 'article',
                'course_group_slug' => 'safe-menstrual-disposal-care',
                'course_title' => 'Responsible Menstrual Product Disposal & Reusable Care',
                'module_order' => 2,
                'read_time_minutes' => 5,
                'title' => 'Reusable Pad Storage, Environmental Impact & Waste Facilities',
                'slug' => 'reusable-storage-environmental-waste-facilities',
                'summary' => 'Proper cleaning and dry storage of reusable pads, environmental stewardship, and safe community waste facilities.',
                'body_content' => <<<'MD'
## Reusable Care, Environmental Impact & Local Waste Facilities

### 1. Proper Cleaning & Storage of Reusable Menstrual Products
- **Cold-water soak (15–30 mins):** Dissolves blood without setting stains (hot water cooks proteins into fabric).
- **Mild soap & thorough rinse:** Wash gently without harsh bleach, rinse until completely clear, and **dry openly in direct sunlight** (UV rays naturally sanitize fabric).
- **Dry, breathable storage:** Once 100% bone-dry, store clean reusable pads in a **clean cotton pouch** (never store slightly damp pads in airtight plastic bags, which breeds mould).

### 2. Environmental Effects of Menstrual Waste
- A single conventional disposable pad can contain plastic equivalent to up to 4 thin shopping bags and take **hundreds of years** to decompose in open dumps.
- Combining reusable cotton pads at home with responsible bin disposal for school/travel dramatically reduces plastic litter in Zambian neighbourhoods and waterways.

### 3. Understanding Available Waste-Disposal Facilities
- **At Home:** Keep a small lidded pedal bin or lined basket in the washroom so daughters never feel forced to hide used pads.
- **At School & Public Spaces:** Look for lidded sanitary bins inside stalls or school incinerator chutes; if no bin is present, carry a small discreet disposal bag until a proper bin is reached.
MD,
            ],

            // --- FATHER'S PARENT LEARNING CENTRE ---
            [
                'category_id' => $parentCatId,
                'audience_persona' => 'father_guardian',
                'format' => 'article',
                'course_group_slug' => 'father-parent-learning-centre',
                'course_title' => "Father & Male Guardian Support Centre",
                'module_order' => 1,
                'read_time_minutes' => 4,
                'title' => "A Father's Primer: Menstruation, Puberty & First-Year Cycles",
                'slug' => 'fathers-guide-puberty-first-year-cycles',
                'summary' => 'A clear, respectful overview of puberty and why menstrual cycles can naturally be irregular during the first years.',
                'body_content' => <<<'MD'
## Supporting Your Daughter with Quiet Confidence

Fathers and male guardians play a powerful role in removing shame around growing up. You do not need to know every medical detail to be an extraordinary source of safety and dignity for your daughter.

### 1. Understanding Menstruation & Puberty
- Menstruation is a normal monthly process where the uterus sheds its lining—a sign of healthy growth, typically beginning between ages 9 and 15.
- Alongside physical growth, puberty brings normal emotional transitions as your daughter develops independence and self-awareness.

### 2. Why First-Year Cycles Are Often Irregular
- During the **first 1 to 2 years** after a girl's first period, her body is still establishing a steady hormonal rhythm.
- Periods may come early one month, arrive 35–45 days later the next, or skip a month completely. **This is normal** and rarely a sign of illness.

### 3. Respecting Privacy Without Surveillance
- Supporting your daughter means making sure she has supplies, reassurance, and open doors—never policing her calendar or demanding private details. Let her control what she shares.
MD,
            ],
            [
                'category_id' => $parentCatId,
                'audience_persona' => 'father_guardian',
                'format' => 'step_by_step_guide',
                'course_group_slug' => 'father-parent-learning-centre',
                'course_title' => "Father & Male Guardian Support Centre",
                'module_order' => 2,
                'read_time_minutes' => 5,
                'title' => 'Practical Dad Support: Products, Misconceptions & Comfortable Talks',
                'slug' => 'fathers-guide-products-conversations-emotional-support',
                'summary' => 'Buying menstrual products without awkwardness, busting household myths, and offering calm emotional support.',
                'body_content' => <<<'MD'
## Practical & Emotional Support That Daughters Remember

Many girls feel embarrassed asking their fathers verbally for sanitary pads or school washroom money. Removing that awkwardness changes everything.

### 1. Understanding Menstrual Products
- Most schoolgirls use **winged disposable sanitary pads** (day and overnight sizes) or **washable reusable cotton pads**.
- Treat sanitary pads as a normal monthly household staple—right alongside soap, toothpaste, and groceries—so she never has to beg when her period arrives unexpectedly.

### 2. Clearing Up Common Misconceptions
- **Fact:** Menstruating girls can cook, study, play sports, and participate fully in family life. Period taboos isolate girls and harm school attendance.
- **Fact:** Period cramps are real physical muscle contractions, not "laziness." A warm drink, pain relief, and patience go a long way.

### 3. Having Comfortable, Low-Pressure Conversations
- Keep check-ins brief, warm, and matter-of-fact: *"I'm heading to the shops—let me know on Mwezi Connect if we need to top up pads or anything for school."*
- Celebrate her school and learning milestones so she knows you value her whole future.
MD,
            ],
            [
                'category_id' => $parentCatId,
                'audience_persona' => 'father_guardian',
                'format' => 'checklist',
                'course_group_slug' => 'father-parent-learning-centre',
                'course_title' => "Father & Male Guardian Support Centre",
                'module_order' => 3,
                'read_time_minutes' => 3,
                'title' => 'When to Seek Medical Advice: Red Flags Every Father Should Know',
                'slug' => 'fathers-guide-medical-advice-red-flags',
                'summary' => 'How to recognize symptoms that warrant a gentle clinic checkup with a healthcare professional.',
                'body_content' => <<<'MD'
## Knowing When Professional Medical Care Is Needed

While mild cramps and irregular timing in the first year are normal, help arrange a visit to a verified healthcare provider or youth-friendly clinic if your daughter mentions or experiences:

- **Debilitating pain:** Severe abdominal or pelvic pain causing fainting, vomiting, or repeatedly missing school despite rest and basic pain relief.
- **Very heavy or prolonged bleeding:** Bleeding that lasts more than **7–8 days** or requires changing pads almost every hour.
- **Fever, dizziness, or extreme weakness:** Signs of possible anaemia or infection that benefit from prompt medical attention.
- **Persistent distress or anxiety:** Emotional overwhelm around puberty where speaking with a sympathetic female clinician or school counselor can help.

> Tip: You can tap the **✨ Luna AI** icon in the top bar anytime you want quick, medically verified guidance on whether a symptom needs a clinic visit.
MD,
            ],
        ];

        foreach ($guides as $guide) {
            $resource = EducationalResource::updateOrCreate(
                ['slug' => $guide['slug']],
                array_merge($guide, [
                    'review_status' => 'approved',
                    'is_featured' => false,
                    'offline_cacheable' => true,
                ])
            );

            LunaKnowledgeChunk::firstOrCreate(
                ['resource_id' => $resource->id],
                [
                    'chunk_text' => $resource->title . ': ' . $resource->summary,
                    'topic_tags' => [$guide['audience_persona'], 'parent_support', 'menstrual_health'],
                    'approved_for_ai' => true,
                ]
            );
        }
    }
}
