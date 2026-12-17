<?php

namespace Tests\Feature;

use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Tests\TestCase;

class GuestAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_can_access_explore_learn_myths_hubs_map_partners_and_luna_guest(): void
    {
        EducationalCategory::ensureDefaults();
        $category = EducationalCategory::firstOrFail();

        $article = EducationalResource::create([
            'category_id' => $category->id,
            'title' => 'Understanding Your First Period',
            'slug' => 'understanding-first-period-guest-test',
            'summary' => 'Clear guidance for girls starting menstruation.',
            'body_content' => 'Menstruation is a healthy, natural monthly cycle.',
            'format' => 'article',
            'review_status' => 'approved',
            'read_time_minutes' => 3,
        ]);

        $this->get('/explore')->assertOk();
        $this->get('/learn')->assertOk();
        $this->get('/learn/myths-facts')->assertOk();
        $this->get('/learn/article/'.$article->slug)->assertOk();
        $this->get('/support/map')->assertOk();
        $this->get('/support/partners')->assertOk();
        $this->get('/luna/guest')->assertOk();
    }

    public function test_protected_features_remain_authenticated_only_for_guests(): void
    {
        $this->get('/cycle')->assertRedirect('/login');
        $this->get('/community')->assertRedirect('/login');
        $this->get('/family-connect')->assertRedirect('/login');
        $this->get('/support/request')->assertRedirect('/login');
        $this->get('/luna')->assertRedirect('/login');
    }

    public function test_guest_luna_trial_allows_5_messages_then_enforces_limit(): void
    {
        Config::set('services.gemini.api_key', '');

        for ($i = 1; $i <= 5; $i++) {
            $resp = $this->postJson('/luna/guest/message', [
                'message' => 'What is menstruation?',
                'locale' => 'en',
            ]);

            $resp->assertOk()
                ->assertJsonPath('success', true)
                ->assertJsonPath('messages_used', $i)
                ->assertJsonPath('remaining_messages', 5 - $i);
        }

        // 6th message must be blocked with 429 and limit_reached = true
        $sixth = $this->postJson('/luna/guest/message', [
            'message' => 'One more question',
            'locale' => 'en',
        ]);

        $sixth->assertStatus(429)
            ->assertJsonPath('limit_reached', true)
            ->assertJsonPath('remaining_messages', 0);
    }
}
