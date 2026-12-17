<?php

namespace Tests\Feature;

use App\Models\ParentChildMessage;
use App\Models\TrustedConnection;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FamilyConnectWhatsAppFeaturesTest extends TestCase
{
    use RefreshDatabase;

    protected function makeActiveConnection(): array
    {
        $daughter = User::factory()->create(['role' => 'primary_user', 'name' => 'Chanda Mwila']);
        $mother = User::factory()->create(['role' => 'trusted_contact', 'name' => 'Grace Mwila']);

        $connection = TrustedConnection::create([
            'primary_user_id' => $daughter->id,
            'trusted_user_id' => $mother->id,
            'contact_name' => $mother->name,
            'contact_channel' => 'in_app',
            'relationship' => 'mother',
            'invite_code' => 'MWZ-TEST-01',
            'status' => 'active',
        ]);

        return [$daughter, $mother, $connection];
    }

    public function test_quote_reply_reactions_edit_and_delete_for_everyone(): void
    {
        [$daughter, $mother, $connection] = $this->makeActiveConnection();

        // 1. Daughter sends initial message
        $firstResp = $this->actingAs($daughter)->postJson(route('family-connect.send'), [
            'trusted_connection_id' => $connection->id,
            'message_type' => 'text',
            'body' => 'Hi Mum, can we talk after school?',
        ]);
        $firstResp->assertOk();
        $firstId = $firstResp->json('message.id');

        // 2. Mother replies quoting daughter's message
        $replyResp = $this->actingAs($mother)->postJson(route('family-connect.send'), [
            'trusted_connection_id' => $connection->id,
            'message_type' => 'text',
            'body' => 'Of course sweetheart, I am here for you!',
            'reply_to_message_id' => $firstId,
        ]);
        $replyResp->assertOk()
            ->assertJsonPath('message.reply_to.id', $firstId)
            ->assertJsonPath('message.reply_to.preview', 'Hi Mum, can we talk after school?');

        $replyId = $replyResp->json('message.id');

        // 3. Daughter toggles heart reaction on mother's reply
        $this->actingAs($daughter)->postJson(route('family-connect.messages.react', $replyId), [
            'emoji' => '❤️',
        ])->assertOk()
            ->assertJsonPath('reactions.0.emoji', '❤️')
            ->assertJsonPath('reactions.0.count', 1);

        // Toggle same emoji again removes it
        $this->actingAs($daughter)->postJson(route('family-connect.messages.react', $replyId), [
            'emoji' => '❤️',
        ])->assertOk()
            ->assertJsonCount(0, 'reactions');

        // 4. Mother edits her own message; daughter cannot edit mother's message
        $this->actingAs($daughter)->patchJson(route('family-connect.messages.update', $replyId), [
            'body' => 'Unauthorized edit',
        ])->assertForbidden();

        $this->actingAs($mother)->patchJson(route('family-connect.messages.update', $replyId), [
            'body' => 'Of course sweetheart, always here for you!',
        ])->assertOk()
            ->assertJsonPath('message.is_edited', true)
            ->assertJsonPath('message.body', 'Of course sweetheart, always here for you!');

        // 5. Mother deletes her message for everyone
        $this->actingAs($mother)->deleteJson(route('family-connect.messages.destroy', $replyId))
            ->assertOk()
            ->assertJsonPath('message.is_deleted', true)
            ->assertJsonPath('message.body', 'This message was deleted');

        // 6. Sync reports presence, receipts, and updated_messages
        $syncResp = $this->actingAs($daughter)->getJson(
            route('family-connect.sync', ['connection' => $connection->id, 'after_id' => 0])
        );
        $syncResp->assertOk()
            ->assertJsonStructure([
                'new_messages',
                'updated_messages',
                'delivered_up_to_id',
                'read_up_to_id',
                'partner_online',
                'partner_last_seen_label',
            ]);
    }

    public function test_voice_note_upload_stores_audio_metadata(): void
    {
        Storage::fake('local');
        [$daughter, $mother, $connection] = $this->makeActiveConnection();

        $audio = UploadedFile::fake()->create('voicenote.webm', 120, 'audio/webm');

        $resp = $this->actingAs($daughter)->post(route('family-connect.send'), [
            'trusted_connection_id' => $connection->id,
            'message_type' => 'text',
            'audio' => $audio,
            'audio_duration' => 14,
        ], ['Accept' => 'application/json']);

        $resp->assertOk()
            ->assertJsonPath('message.media_type', 'audio')
            ->assertJsonPath('message.audio_duration', 14);

        $saved = ParentChildMessage::find($resp->json('message.id'));
        $this->assertNotNull($saved);
        $this->assertSame('audio', $saved->media_type);
        $this->assertSame(14, $saved->audio_duration);
    }
}
