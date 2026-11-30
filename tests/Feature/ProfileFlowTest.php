<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserDocument;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfileFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_manage_avatar_bio_documents_notifications_security_and_appearance(): void
    {
        Storage::fake('public');

        $user = User::factory()->create(['role' => 'primary_user', 'onboarding_completed_at' => now()]);

        // Profile page renders
        $this->actingAs($user)->get(route('profile.edit'))->assertOk();

        // Flow 1: Avatar upload & remove
        $this->actingAs($user)->post(route('profile.avatar'), [
            'avatar' => UploadedFile::fake()->image('avatar.png', 200, 200),
        ])->assertRedirect(route('profile.edit'));
        $this->assertNotNull($user->fresh()->avatar);

        $this->actingAs($user)->post(route('profile.avatar'), [
            'remove_avatar' => true,
        ])->assertRedirect(route('profile.edit'));
        $this->assertNull($user->fresh()->avatar);

        // Flow 2: Edit Bio only
        $this->actingAs($user)->patch(route('profile.update'), [
            'bio' => 'Building a healthier tomorrow.',
        ])->assertRedirect(route('profile.edit'));
        $this->assertEquals('Building a healthier tomorrow.', $user->fresh()->bio);

        // Flow 5: Upload & delete document
        $this->actingAs($user)->post(route('profile.documents.store'), [
            'document' => UploadedFile::fake()->create('id-card.pdf', 150, 'application/pdf'),
        ])->assertRedirect(route('profile.edit'));
        $doc = UserDocument::where('user_id', $user->id)->first();
        $this->assertNotNull($doc);
        $this->assertEquals('id-card.pdf', $doc->file_name);

        $this->actingAs($user)->delete(route('profile.documents.destroy', $doc->id))
            ->assertRedirect(route('profile.edit'));
        $this->assertDatabaseMissing('user_documents', ['id' => $doc->id]);

        // Flow 6: Notification settings
        $this->actingAs($user)->patch(route('profile.notifications'), [
            'push' => true,
            'email' => false,
            'activity' => true,
            'messages' => true,
            'frequency' => 'daily',
        ])->assertRedirect(route('profile.edit'));
        $this->assertEquals('daily', $user->fresh()->notification_preferences['frequency']);

        // Flow 7: Two-factor toggle
        $this->actingAs($user)->patch(route('profile.security'), [
            'two_factor_enabled' => true,
        ])->assertRedirect(route('profile.edit'));
        $this->assertTrue($user->fresh()->two_factor_enabled);

        // Flow 8: Appearance settings
        $this->actingAs($user)->patch(route('profile.appearance'), [
            'theme' => 'dark',
            'font_size' => 'large',
            'preferred_language' => 'bem',
        ])->assertRedirect(route('profile.edit'));
        $fresh = $user->fresh();
        $this->assertEquals('dark', $fresh->appearance_preferences['theme']);
        $this->assertEquals('large', $fresh->appearance_preferences['font_size']);
        $this->assertEquals('bem', $fresh->preferred_language);
    }
}
