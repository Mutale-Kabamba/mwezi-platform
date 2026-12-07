<?php

namespace Tests\Feature;

use App\Models\CycleLog;
use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\ParentChildMessage;
use App\Models\TrustedConnection;
use App\Models\User;
use App\Models\UserLearningProgress;
use App\Services\WebPushService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ParentDashboardsAndFamilyConnectTest extends TestCase
{
    use RefreshDatabase;

    public function test_mother_and_primary_user_recommendations_show_one_uncompleted_course_per_category_and_hide_completed(): void
    {
        $mother = User::factory()->create([
            'name' => 'Mama Grace',
            'role' => 'trusted_contact',
            'gender' => 'female',
            'has_personal_cycle' => true,
            'onboarding_completed_at' => now(),
        ]);

        $this->actingAs($mother)
            ->post(route('trusted-circle.dependents.store'), [
                'child_name' => 'Chanda',
                'child_age' => 13,
                'has_started_period' => true,
                'child_code' => '551122',
                'luna_ai_level' => 'guided',
            ])
            ->assertRedirect();

        $daughter = User::where('name', 'Chanda')->firstOrFail();

        CycleLog::create([
            'user_id' => $daughter->id,
            'logged_date' => Carbon::today()->subDays(2)->toDateString(),
            'flow_intensity' => 'medium',
            'symptoms' => ['Severe Cramps'],
            'moods' => ['Anxious'],
            'pad_changes_count' => 4,
            'private_notes' => 'ULTRA_SECRET_DIARY_ENTRY_DO_NOT_SHARE',
        ]);

        EducationalCategory::ensureDefaults();
        $cat = EducationalCategory::where('slug', 'puberty-body-changes')->firstOrFail();
        $lesson = EducationalResource::create([
            'category_id' => $cat->id,
            'review_status' => 'approved',
            'format' => 'article',
            'audience_persona' => 'all',
            'title' => 'Puberty Confidence Lesson',
            'slug' => 'puberty-confidence-lesson',
            'summary' => 'Growing up with confidence',
            'body_content' => 'Full lesson body',
            'is_featured' => true,
            'read_time_minutes' => 4,
        ]);

        $secondLesson = EducationalResource::create([
            'category_id' => $cat->id,
            'review_status' => 'approved',
            'format' => 'article',
            'audience_persona' => 'all',
            'title' => 'School Readiness Lesson',
            'slug' => 'school-readiness-lesson',
            'summary' => 'Staying confident at school',
            'body_content' => 'Full lesson body 2',
            'is_featured' => false,
            'read_time_minutes' => 3,
        ]);

        // Daughter completes the featured lesson -> her dashboard should NOT recommend the completed lesson anymore!
        UserLearningProgress::create([
            'user_id' => $daughter->id,
            'resource_id' => $lesson->id,
            'progress_percent' => 100,
            'quiz_score' => 90,
            'completed_at' => now(),
        ]);

        $this->actingAs($daughter)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->whereNot('featuredArticle.id', $lesson->id)
            );

        // Mother's dashboard recommends exactly 1 uncompleted course per category and never leaks private notes
        $firstMotherCourseId = null;
        $this->actingAs($mother)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertDontSee('ULTRA_SECRET_DIARY_ENTRY_DO_NOT_SHARE')
            ->assertInertia(function (Assert $page) use (&$firstMotherCourseId) {
                $page->component('Dashboard')
                    ->where('parentDashboard.persona', 'female_parent')
                    ->has('parentDashboard.tracks.mother_centre', 1)
                    ->has('parentDashboard.tracks.hygiene_education', 1)
                    ->has('parentDashboard.tracks.disposal_education', 1)
                    ->where('companionCareSummaries.0.learning.completed_count', 1);

                $props = $page->toArray()['props'];
                $firstMotherCourseId = $props['parentDashboard']['tracks']['mother_centre'][0]['id'] ?? null;
            });

        $this->assertNotNull($firstMotherCourseId);

        // Mother completes that first Mother Coaching course -> next visit recommends the NEXT uncompleted course!
        UserLearningProgress::create([
            'user_id' => $mother->id,
            'resource_id' => $firstMotherCourseId,
            'progress_percent' => 100,
            'completed_at' => now(),
        ]);

        $this->actingAs($mother)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('parentDashboard.tracks.mother_centre', 1)
                ->whereNot('parentDashboard.tracks.mother_centre.0.id', $firstMotherCourseId)
            );
    }

    public function test_father_dashboard_enforces_non_surveillance_defaults_and_respects_daughter_privacy_revocation(): void
    {
        $father = User::factory()->create([
            'name' => 'Mr. Banda',
            'role' => 'trusted_contact',
            'gender' => 'male',
            'has_personal_cycle' => false,
            'onboarding_completed_at' => now(),
        ]);

        $this->actingAs($father)
            ->post(route('trusted-circle.dependents.store'), [
                'child_name' => 'Taonga Banda',
                'child_age' => 13,
                'has_started_period' => true,
                'child_code' => '778899',
                'luna_ai_level' => 'guided',
            ])
            ->assertRedirect();

        $daughter = User::where('name', 'Taonga Banda')->firstOrFail();
        $connection = TrustedConnection::where('primary_user_id', $daughter->id)
            ->where('trusted_user_id', $father->id)
            ->firstOrFail();

        $this->actingAs($father)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('parentDashboard.persona', 'male_parent')
                ->has('parentDashboard.tracks.father_centre', 1)
                ->where('companionCareSummaries.0.persona', 'male_parent')
                ->where('companionCareSummaries.0.cycle_shared', true)
                ->where('companionCareSummaries.0.shared_calendar', null)
            );

        $this->actingAs($daughter)
            ->patch(route('trusted-circle.permissions', $connection->id), [
                'permissions' => [
                    'share_learning_progress' => true,
                    'cycle_phase' => false,
                    'share_calendar_dates' => false,
                    'share_cycle_history' => false,
                ],
            ])
            ->assertRedirect();

        $this->actingAs($father)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('companionCareSummaries.0.cycle_shared', false)
                ->where('companionCareSummaries.0.predicted_start_date', 'Private')
            );
    }

    public function test_parent_can_manage_child_aged_15_and_below_details_access_code_and_first_cycle(): void
    {
        $mother = User::factory()->create([
            'name' => 'Mama Zulu',
            'email' => 'mama.zulu@example.com',
            'role' => 'trusted_contact',
            'gender' => 'female',
            'onboarding_completed_at' => now(),
        ]);

        // Create a 15-year-old child initially in pre-menarche mode
        $this->actingAs($mother)
            ->post(route('trusted-circle.dependents.store'), [
                'child_name' => 'Luyando',
                'child_age' => 15,
                'has_started_period' => false,
                'child_code' => '112233',
                'luna_ai_level' => 'guided',
            ])
            ->assertRedirect();

        $child = User::where('name', 'Luyando')->firstOrFail();
        $this->assertFalse($child->has_personal_cycle);

        $connection = TrustedConnection::where('primary_user_id', $child->id)
            ->where('trusted_user_id', $mother->id)
            ->firstOrFail();

        // Mother updates Luyando's name, records her first cycle start date, and updates her access code
        $firstPeriodDate = Carbon::today()->subDays(3)->toDateString();
        $this->actingAs($mother)
            ->patch(route('trusted-circle.dependents.update', $connection->id), [
                'child_name' => 'Luyando Zulu',
                'child_age' => 15,
                'child_code' => '994411',
                'has_started_period' => true,
                'is_first_year_menarche' => true,
                'last_period_start' => $firstPeriodDate,
                'average_cycle_length' => 29,
                'average_period_length' => 5,
                'preferred_product_type' => 'reusable_pads',
                'luna_ai_level' => 'full',
                'share_calendar_dates' => true,
            ])
            ->assertRedirect();

        $child->refresh();
        $this->assertSame('Luyando Zulu', $child->name);
        $this->assertTrue($child->has_personal_cycle);
        $this->assertSame($firstPeriodDate, $child->cycleProfile->last_period_start->toDateString());
        $this->assertSame('reusable_pads', $child->cycleProfile->preferred_product_type);

        // Child can sign in using parent's email + newly updated code
        Auth::logout();
        $this->post('/login', [
            'email' => 'mama.zulu@example.com',
            'password' => '994411',
        ])->assertRedirect(route('dashboard', absolute: false));
        $this->assertAuthenticatedAs($child);
    }

    public function test_family_connect_inline_request_response_media_upload_typing_bubble_and_push_heartbeat(): void
    {
        Storage::fake('local');

        $mother = User::factory()->create([
            'name' => 'Mama Mulenga',
            'role' => 'trusted_contact',
            'gender' => 'female',
            'onboarding_completed_at' => now(),
        ]);

        $daughter = User::factory()->create([
            'name' => 'Wendy Mulenga',
            'role' => 'primary_user',
            'gender' => 'female',
            'onboarding_completed_at' => now(),
        ]);

        $outsider = User::factory()->create([
            'role' => 'trusted_contact',
            'onboarding_completed_at' => now(),
        ]);

        $connection = TrustedConnection::create([
            'primary_user_id' => $daughter->id,
            'trusted_user_id' => $mother->id,
            'invite_code' => 'MWZ-FAM123',
            'contact_name' => 'Mama Mulenga',
            'contact_channel' => $mother->email,
            'relationship' => 'mother',
            'status' => 'active',
            'permissions' => ['cycle_phase' => true, 'share_learning_progress' => true],
        ]);

        // 1. Daughter sends a support request -> encrypted at rest
        $this->actingAs($daughter)
            ->postJson(route('family-connect.send'), [
                'trusted_connection_id' => $connection->id,
                'message_type' => 'support_request',
                'request_category' => 'pads_supplies',
                'body' => 'Could we restock sanitary pads before Monday?',
            ])
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertSame(1, ParentChildMessage::count());
        $msg = ParentChildMessage::firstOrFail();

        // 2. Mother responds to the support request -> response attaches INLINE (still 1 message total, NOT 2!)
        $this->actingAs($mother)
            ->patchJson(route('family-connect.status', $msg->id), [
                'request_status' => 'fulfilled',
                'reply_note' => 'Bought two packs for you today!',
            ])
            ->assertOk()
            ->assertJsonPath('message.request_status', 'fulfilled')
            ->assertJsonPath('message.response_note', 'Bought two packs for you today!');

        $this->assertSame(1, ParentChildMessage::count());
        $rawResponseCipher = DB::table('parent_child_messages')->where('id', $msg->id)->value('response_note');
        $this->assertNotSame('Bought two packs for you today!', $rawResponseCipher);
        $this->assertSame('Bought two packs for you today!', $msg->fresh()->response_note);

        // 3. Live typing bubble & delta sync
        $this->actingAs($daughter)
            ->postJson(route('family-connect.typing'), [
                'trusted_connection_id' => $connection->id,
                'is_typing' => true,
            ])
            ->assertOk();

        $this->actingAs($mother)
            ->getJson(route('family-connect.sync', ['connection' => $connection->id, 'after_id' => 0]))
            ->assertOk()
            ->assertJsonPath('partner_typing', true)
            ->assertJsonPath('partner_name', 'Wendy')
            ->assertJsonPath('updated_requests.0.response_note', 'Bought two packs for you today!');

        // 4. Media upload in Family Connect chat & private access control
        $photo = UploadedFile::fake()->image('pad-brand.jpg', 400, 400);
        $mediaRes = $this->actingAs($mother)
            ->postJson(route('family-connect.send'), [
                'trusted_connection_id' => $connection->id,
                'message_type' => 'text',
                'body' => 'Is this the brand you prefer?',
                'media' => $photo,
            ])
            ->assertOk();

        $mediaMsgId = $mediaRes->json('message.id');
        $this->actingAs($daughter)->get(route('family-connect.media', $mediaMsgId))->assertOk();
        $this->actingAs($outsider)->get(route('family-connect.media', $mediaMsgId))->assertStatus(403);

        // 5. Web Push VAPID + subscription + live heartbeat
        $this->actingAs($daughter)
            ->getJson(route('notifications.vapid'))
            ->assertOk()
            ->assertJsonStructure(['public_key']);

        $this->actingAs($daughter)
            ->postJson(route('notifications.subscribe'), [
                'endpoint' => 'https://fcm.googleapis.com/fcm/send/example-token-123',
                'keys' => ['p256dh' => 'test_p256dh_key', 'auth' => 'test_auth_secret'],
            ])
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->actingAs($daughter)
            ->getJson(route('notifications.heartbeat'))
            ->assertOk()
            ->assertJsonPath('has_push_subscription', true);

        // 6. Community realtime sync endpoint works
        $this->actingAs($daughter)
            ->getJson(route('community.sync'))
            ->assertOk()
            ->assertJsonStructure(['posts', 'server_time']);
    }

    public function test_rfc8291_aes128gcm_web_push_encryption_roundtrip_and_whatsapp_connect_metadata(): void
    {
        // 1. Simulate a real browser PushManager P-256 client keypair + 16-byte auth secret
        $config = [
            'curve_name' => 'prime256v1',
            'private_key_type' => OPENSSL_KEYTYPE_EC,
        ];
        if (PHP_OS_FAMILY === 'Windows' && is_file('C:\\php-8.4.25\\extras\\ssl\\openssl.cnf')) {
            $config['config'] = 'C:\\php-8.4.25\\extras\\ssl\\openssl.cnf';
        }

        $uaPrivKey = openssl_pkey_new($config);
        $this->assertNotFalse($uaPrivKey);
        $uaDetails = openssl_pkey_get_details($uaPrivKey);

        $uaPublicRaw = "\x04"
            . str_pad($uaDetails['ec']['x'], 32, "\x00", STR_PAD_LEFT)
            . str_pad($uaDetails['ec']['y'], 32, "\x00", STR_PAD_LEFT);
        $authSecretRaw = random_bytes(16);

        $p256dh = WebPushService::base64UrlEncode($uaPublicRaw);
        $auth = WebPushService::base64UrlEncode($authSecretRaw);

        $originalJson = json_encode([
            'title' => 'Mwezi',
            'body' => 'New family message or update — tap to open.',
            'url' => '/family-connect?connection=7',
            'tag' => 'family-conn-7',
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

        $packet = WebPushService::encryptPayload($originalJson, $p256dh, $auth);
        $this->assertNotNull($packet);
        $this->assertGreaterThan(86 + 16, strlen($packet));

        // 2. Parse RFC 8188 86-byte aes128gcm header & decrypt as the closed PWA browser would
        $salt = substr($packet, 0, 16);
        $rs = unpack('N', substr($packet, 16, 4))[1];
        $idLen = ord($packet[20]);
        $asPublicRaw = substr($packet, 21, $idLen);
        $ciphertextAndTag = substr($packet, 21 + $idLen);
        $ciphertext = substr($ciphertextAndTag, 0, -16);
        $gcmTag = substr($ciphertextAndTag, -16);

        $this->assertSame(4096, $rs);
        $this->assertSame(65, $idLen);
        $this->assertSame("\x04", $asPublicRaw[0]);

        $asSpkiDer = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $asPublicRaw;
        $asPem = "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($asSpkiDer), 64, "\n") . "-----END PUBLIC KEY-----\n";
        $asPubKey = openssl_pkey_get_public($asPem);

        $sharedSecret = str_pad(openssl_pkey_derive($asPubKey, $uaPrivKey, 32), 32, "\x00", STR_PAD_LEFT);
        $ikm = hash_hkdf('sha256', $sharedSecret, 32, "WebPush: info\x00" . $uaPublicRaw . $asPublicRaw, $authSecretRaw);
        $cek = hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\x00", $salt);
        $nonce = hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\x00", $salt);

        $decryptedPadded = openssl_decrypt($ciphertext, 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $gcmTag);
        $this->assertNotFalse($decryptedPadded);
        $this->assertSame("\x02", substr($decryptedPadded, -1));
        $this->assertSame($originalJson, substr($decryptedPadded, 0, -1));

        // 3. Verify pull-latest, test-push & WhatsApp FamilyConnect props
        $mother = User::factory()->create([
            'name' => 'Mama Mutale',
            'role' => 'trusted_contact',
            'gender' => 'female',
            'onboarding_completed_at' => now(),
        ]);
        $daughter = User::factory()->create([
            'name' => 'Bupe Mutale',
            'role' => 'primary_user',
            'gender' => 'female',
            'onboarding_completed_at' => now(),
        ]);
        $conn = TrustedConnection::create([
            'primary_user_id' => $daughter->id,
            'trusted_user_id' => $mother->id,
            'invite_code' => 'MWZ-WA999',
            'contact_name' => 'Mama Mutale',
            'contact_channel' => $mother->email,
            'relationship' => 'mother',
            'status' => 'active',
            'permissions' => ['cycle_phase' => true, 'share_learning_progress' => true],
        ]);

        $this->actingAs($daughter)
            ->postJson(route('family-connect.send'), [
                'trusted_connection_id' => $conn->id,
                'message_type' => 'text',
                'body' => 'Hi Mom, home safely!',
            ])
            ->assertOk()
            ->assertJsonPath('message.created_date_label', 'Today');

        // Mother has 1 unread badge before opening Family Connect
        $this->actingAs($mother)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.familyConnectUnreadCount', 1)
            );

        // Mother opens Family Connect -> marks message read AND immediately clears auth.familyConnectUnreadCount to 0!
        $this->actingAs($mother)
            ->get(route('family-connect.index', ['connection' => $conn->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('FamilyConnect/Index')
                ->where('auth.familyConnectUnreadCount', 0)
                ->where('hasExplicitThread', true)
                ->where('threads.0.last_message_preview', 'Hi Mom, home safely!')
                ->where('messages.0.created_date_label', 'Today')
            );

        // Daughter syncs -> read_up_to_id confirms double-blue-tick read receipt & total_unread_count is 0!
        $msgId = ParentChildMessage::firstOrFail()->id;
        $this->actingAs($daughter)
            ->getJson(route('family-connect.sync', ['connection' => $conn->id, 'after_id' => $msgId]))
            ->assertOk()
            ->assertJsonPath('read_up_to_id', $msgId)
            ->assertJsonPath('total_unread_count', 0);

        // Closed-app SW fallback & test push endpoints include badge_count cleanly
        $this->actingAs($mother)->postJson(route('notifications.test-push'))->assertOk();
        $this->actingAs($mother)
            ->getJson(route('notifications.pull-latest'))
            ->assertOk()
            ->assertJsonStructure(['notification' => ['title', 'body', 'url', 'tag', 'badge_count']]);
    }
}
