<?php

namespace Tests\Feature;

use App\Models\CommunityPost;
use App\Models\CommunityTopic;
use App\Models\CycleProfile;
use App\Models\PushSubscription;
use App\Models\User;
use App\Services\WebPushService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class CommunityPushNotificationsTest extends TestCase
{
    use RefreshDatabase;

    protected function makeCommunityUser(string $ageBand = '14_17_secondary', bool $subscribed = true): User
    {
        $user = User::factory()->create([
            'role' => 'adolescent',
        ]);

        CycleProfile::create([
            'user_id' => $user->id,
            'age_band' => $ageBand,
            'average_cycle_length' => 28,
            'average_period_length' => 5,
            'last_period_start_date' => now()->subDays(5)->toDateString(),
        ]);

        if ($subscribed) {
            $endpoint = 'https://fcm.googleapis.com/fcm/send/test-'.$user->id;
            PushSubscription::create([
                'user_id' => $user->id,
                'endpoint' => $endpoint,
                'endpoint_hash' => hash('sha256', $endpoint),
                'public_key' => 'test-public-key',
                'auth_token' => 'test-auth-token',
            ]);
        }

        return $user;
    }

    public function test_new_community_post_notifies_subscribed_eligible_users_and_skips_author_and_early_teens(): void
    {
        Cache::flush();
        CommunityTopic::ensureDefaults();
        $topic = CommunityTopic::firstOrFail();

        $author = $this->makeCommunityUser('14_17_secondary', true);
        $peer = $this->makeCommunityUser('18_24_young_adult', true);
        $earlyTeen = $this->makeCommunityUser('10_13_early_teen', true);

        $response = $this->actingAs($author)->post(route('community.post.store'), [
            'topic_id' => $topic->id,
            'title' => 'Tips for managing cramps at school',
            'body' => 'Drinking warm ginger tea and stretching during break really helps me.',
        ]);

        $response->assertRedirect();

        $peerNotifs = WebPushService::pullQueuedNotifications($peer->id);
        $this->assertCount(1, $peerNotifs);
        $this->assertSame('community_post', $peerNotifs[0]['type']);
        $this->assertStringContainsString('/community?topic='.$topic->slug.'#post-', $peerNotifs[0]['url']);

        // Author and Early Adolescent (10-13) accounts must not receive community push notifications
        $this->assertCount(0, WebPushService::pullQueuedNotifications($author->id));
        $this->assertCount(0, WebPushService::pullQueuedNotifications($earlyTeen->id));
    }

    public function test_community_comment_notifies_post_author_and_prior_commenters_but_not_self(): void
    {
        Cache::flush();
        CommunityTopic::ensureDefaults();
        $topic = CommunityTopic::firstOrFail();

        $author = $this->makeCommunityUser('14_17_secondary', true);
        $firstCommenter = $this->makeCommunityUser('18_24_young_adult', true);
        $secondCommenter = $this->makeCommunityUser('14_17_secondary', true);

        $post = CommunityPost::create([
            'topic_id' => $topic->id,
            'user_id' => $author->id,
            'title' => 'Best way to dry reusable pads?',
            'body' => 'Looking for tips on drying pads during rainy season.',
            'is_anonymous' => true,
            'audience_scope' => 'open_community',
            'moderation_status' => 'approved',
        ]);

        $this->actingAs($firstCommenter)->post(route('community.comment.store', $post), [
            'body' => 'Hang them in direct sunlight whenever the clouds clear!',
        ])->assertRedirect();

        $authorNotifs = WebPushService::pullQueuedNotifications($author->id);
        $this->assertCount(1, $authorNotifs);
        $this->assertSame('community_comment', $authorNotifs[0]['type']);
        $this->assertCount(0, WebPushService::pullQueuedNotifications($firstCommenter->id));

        // Second commenter triggers notification for both author and firstCommenter, not self
        $this->actingAs($secondCommenter)->post(route('community.comment.store', $post), [
            'body' => 'A warm, breezy spot near a sunny window also works well.',
        ])->assertRedirect();

        $this->assertCount(1, WebPushService::pullQueuedNotifications($author->id));
        $this->assertCount(1, WebPushService::pullQueuedNotifications($firstCommenter->id));
        $this->assertCount(0, WebPushService::pullQueuedNotifications($secondCommenter->id));
    }

    public function test_community_like_notifies_post_author_only_on_like_not_unlike_or_self_like(): void
    {
        Cache::flush();
        CommunityTopic::ensureDefaults();
        $topic = CommunityTopic::firstOrFail();

        $author = $this->makeCommunityUser('14_17_secondary', true);
        $liker = $this->makeCommunityUser('18_24_young_adult', true);

        $post = CommunityPost::create([
            'topic_id' => $topic->id,
            'user_id' => $author->id,
            'title' => 'You are not alone on tough days',
            'body' => 'Sending encouragement to everyone on their cycle this week.',
            'is_anonymous' => true,
            'audience_scope' => 'open_community',
            'moderation_status' => 'approved',
        ]);

        // Self-like should not notify
        $this->actingAs($author)->post(route('community.react', $post), [
            'reaction_type' => 'heart',
        ])->assertRedirect();
        $this->assertCount(0, WebPushService::pullQueuedNotifications($author->id));

        // Peer like should notify author
        $this->actingAs($liker)->post(route('community.react', $post), [
            'reaction_type' => 'heart',
        ])->assertRedirect();

        $authorNotifs = WebPushService::pullQueuedNotifications($author->id);
        $this->assertCount(1, $authorNotifs);
        $this->assertSame('community_like', $authorNotifs[0]['type']);
        $this->assertSame("/community#post-{$post->id}", $authorNotifs[0]['url']);

        // Peer unlike should NOT notify author
        $this->actingAs($liker)->post(route('community.react', $post), [
            'reaction_type' => 'heart',
        ])->assertRedirect();
        $this->assertCount(0, WebPushService::pullQueuedNotifications($author->id));
    }
}
