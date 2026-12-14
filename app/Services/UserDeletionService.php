<?php

namespace App\Services;

use App\Models\CommunityComment;
use App\Models\CommunityPost;
use App\Models\CommunityReaction;
use App\Models\CommunityServiceHub;
use App\Models\CycleLog;
use App\Models\CyclePrediction;
use App\Models\CycleProfile;
use App\Models\Donation;
use App\Models\EducationalResource;
use App\Models\HealthReferral;
use App\Models\LunaConversation;
use App\Models\MythAndFact;
use App\Models\ParentChildMessage;
use App\Models\ProductAndEmergencyRequest;
use App\Models\PushSubscription;
use App\Models\SmsAlertLog;
use App\Models\SupportTicket;
use App\Models\TrustedConnection;
use App\Models\User;
use App\Models\UserDocument;
use App\Models\UserLearningProgress;
use App\Models\UserPrivacySetting;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class UserDeletionService
{
    /**
     * Permanently delete a user and all associated personal data, records, and uploaded media.
     */
    public function deleteCompletely(User $user): void
    {
        $managedHubs = CommunityServiceHub::where('manager_user_id', $user->id)->get();
        foreach ($managedHubs as $hub) {
            $this->deleteHubCompletely($hub, false);
        }

        $filesToDelete = $this->collectUserMediaPaths($user);

        DB::transaction(function () use ($user) {
            $userId = $user->id;

            // 1. Cycle & privacy data
            CycleLog::where('user_id', $userId)->delete();
            CyclePrediction::where('user_id', $userId)->delete();
            CycleProfile::where('user_id', $userId)->delete();
            if (Schema::hasTable('missed_cycle_logs')) {
                DB::table('missed_cycle_logs')->where('user_id', $userId)->delete();
            }
            UserPrivacySetting::where('user_id', $userId)->delete();
            UserLearningProgress::where('user_id', $userId)->delete();
            UserDocument::where('user_id', $userId)->delete();

            // 2. Family Connect messages, push subscriptions, and trusted connections
            if (Schema::hasTable('parent_child_messages')) {
                ParentChildMessage::where('sender_id', $userId)
                    ->orWhere('recipient_id', $userId)
                    ->delete();
                ParentChildMessage::where('responded_by_id', $userId)
                    ->update(['responded_by_id' => null]);
            }

            if (Schema::hasTable('push_subscriptions')) {
                PushSubscription::where('user_id', $userId)->delete();
            }

            TrustedConnection::where('primary_user_id', $userId)
                ->orWhere('trusted_user_id', $userId)
                ->delete();

            // 3. Luna AI history (cascade removes luna_messages)
            LunaConversation::where('user_id', $userId)->delete();

            // 4. Community interactions (decrement post counters cleanly where needed)
            $userComments = CommunityComment::where('user_id', $userId)->get(['id', 'post_id']);
            foreach ($userComments->groupBy('post_id') as $postId => $items) {
                CommunityPost::where('id', $postId)->decrement('comments_count', $items->count());
            }
            CommunityComment::where('user_id', $userId)->delete();

            $userReactions = CommunityReaction::where('user_id', $userId)->get(['id', 'post_id']);
            foreach ($userReactions->groupBy('post_id') as $postId => $items) {
                CommunityPost::where('id', $postId)->decrement('likes_count', $items->count());
            }
            CommunityReaction::where('user_id', $userId)->delete();
            CommunityPost::where('user_id', $userId)->delete();

            // 5. Support requests, health referrals, and helpdesk tickets
            ProductAndEmergencyRequest::where('user_id', $userId)->delete();
            HealthReferral::where('user_id', $userId)->delete();
            SupportTicket::where('user_id', $userId)->delete();

            // 6. Communications, SMS logs, OTPs, and sessions
            if (Schema::hasTable('sms_alert_logs')) {
                SmsAlertLog::where('user_id', $userId)->delete();
            }
            if (Schema::hasTable('phone_password_reset_otps')) {
                DB::table('phone_password_reset_otps')->where('user_id', $userId)->delete();
            }
            if (Schema::hasTable('sessions')) {
                DB::table('sessions')->where('user_id', $userId)->delete();
            }
            if ($user->email && Schema::hasTable('password_reset_tokens')) {
                DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            }

            // 7. Sponsorship records
            // Completed sponsorship payments remain anonymized for financial audit; pending pledges removed.
            Donation::where('donor_user_id', $userId)
                ->where('payment_status', '!=', 'completed')
                ->delete();
            Donation::where('donor_user_id', $userId)
                ->update([
                    'donor_user_id' => null,
                    'donor_name' => 'Former Sponsor',
                    'donor_email' => null,
                ]);
            if (Schema::hasColumn('donations', 'confirmed_by_user_id')) {
                Donation::where('confirmed_by_user_id', $userId)->update(['confirmed_by_user_id' => null]);
            }

            // 8. Educational / Governance attribution nullification so verified articles remain intact
            EducationalResource::where('author_id', $userId)->update(['author_id' => null]);
            EducationalResource::where('reviewed_by_health_pro_id', $userId)->update(['reviewed_by_health_pro_id' => null]);
            MythAndFact::where('verified_by_id', $userId)->update(['verified_by_id' => null]);

            if (Schema::hasTable('partner_mous')) {
                DB::table('partner_mous')->where('created_by', $userId)->update(['created_by' => null]);
            }
            if (Schema::hasTable('partner_communications')) {
                DB::table('partner_communications')->where('logged_by', $userId)->update(['logged_by' => null]);
            }
            if (Schema::hasTable('house_rules')) {
                DB::table('house_rules')->where('updated_by', $userId)->update(['updated_by' => null]);
            }
            if (Schema::hasTable('admin_documents')) {
                DB::table('admin_documents')->where('uploaded_by', $userId)->update(['uploaded_by' => null]);
            }
            if (Schema::hasTable('educational_resource_attachments') && Schema::hasColumn('educational_resource_attachments', 'uploaded_by')) {
                DB::table('educational_resource_attachments')->where('uploaded_by', $userId)->update(['uploaded_by' => null]);
            }
            if (Schema::hasColumn('users', 'educator_approved_by')) {
                User::where('educator_approved_by', $userId)->update(['educator_approved_by' => null]);
            }
            if (Schema::hasColumn('users', 'credential_reviewed_by')) {
                User::where('credential_reviewed_by', $userId)->update(['credential_reviewed_by' => null]);
            }

            $user->delete();
        });

        // Remove physical media files outside the DB transaction
        foreach ($filesToDelete as $entry) {
            if (! $entry['path']) {
                continue;
            }
            Storage::disk($entry['disk'])->delete($entry['path']);
        }
    }

    /**
     * Permanently delete a support organization (CommunityServiceHub) and all its
     * associated products, MOUs, communications, referrals, and uploaded files.
     * Optionally deletes the non-admin manager account as well.
     */
    public function deleteHubCompletely(CommunityServiceHub $hub, bool $deleteManager = false): void
    {
        $filesToDelete = $this->collectHubMediaPaths($hub);
        $managerToDelete = null;

        DB::transaction(function () use ($hub, $deleteManager, &$managerToDelete) {
            $hubId = $hub->id;

            if ($deleteManager && $hub->manager_user_id) {
                $candidate = User::find($hub->manager_user_id);
                if ($candidate && $candidate->role !== 'admin') {
                    $managerToDelete = $candidate;
                }
            }

            if (Schema::hasColumn('users', 'default_hub_id')) {
                User::where('default_hub_id', $hubId)->update(['default_hub_id' => null]);
            }

            if (Schema::hasColumn('donations', 'target_hub_id')) {
                Donation::where('target_hub_id', $hubId)->update(['target_hub_id' => null]);
            }

            ProductAndEmergencyRequest::where('assigned_hub_id', $hubId)
                ->update(['assigned_hub_id' => null]);

            HealthReferral::where('hub_id', $hubId)->delete();
            $hub->products()->delete();

            if (Schema::hasTable('partner_mous')) {
                DB::table('partner_mous')->where('hub_id', $hubId)->delete();
            }
            if (Schema::hasTable('partner_communications')) {
                DB::table('partner_communications')->where('hub_id', $hubId)->delete();
            }

            $hub->delete();
        });

        foreach ($filesToDelete as $entry) {
            if (! $entry['path']) {
                continue;
            }
            Storage::disk($entry['disk'])->delete($entry['path']);
        }

        if ($managerToDelete) {
            $this->deleteCompletely($managerToDelete);
        }
    }

    /**
     * Collect local/public disk paths owned by a hub (MOU files, local logo) before deletion.
     *
     * @return array<int, array{disk: string, path: string}>
     */
    private function collectHubMediaPaths(CommunityServiceHub $hub): array
    {
        $paths = [];

        if ($hub->logo_url && ! str_starts_with($hub->logo_url, 'http')) {
            $paths[] = ['disk' => 'public', 'path' => ltrim(str_replace('/storage/', '', $hub->logo_url), '/')];
        }

        if (Schema::hasTable('partner_mous')) {
            $mouPaths = DB::table('partner_mous')
                ->where('hub_id', $hub->id)
                ->whereNotNull('document_path')
                ->pluck('document_path');

            foreach ($mouPaths as $docPath) {
                $paths[] = ['disk' => 'public', 'path' => $docPath];
                $paths[] = ['disk' => 'local', 'path' => $docPath];
            }
        }

        return $paths;
    }

    /**
     * Collect local/public disk paths owned by this user before deletion.
     */
    private function collectUserMediaPaths(User $user): array
    {
        $paths = [];
        $userId = $user->id;

        if ($user->avatar && ! str_starts_with($user->avatar, 'http')) {
            $paths[] = ['disk' => 'public', 'path' => ltrim(str_replace('/storage/', '', $user->avatar), '/')];
        }

        foreach (UserDocument::where('user_id', $userId)->pluck('file_path') as $docPath) {
            $paths[] = ['disk' => 'local', 'path' => $docPath];
            $paths[] = ['disk' => 'public', 'path' => $docPath];
        }

        foreach (CommunityPost::where('user_id', $userId)->whereNotNull('media_path')->pluck('media_path') as $mediaPath) {
            $paths[] = ['disk' => 'local', 'path' => $mediaPath];
            $paths[] = ['disk' => 'public', 'path' => $mediaPath];
        }

        if (Schema::hasTable('parent_child_messages') && Schema::hasColumn('parent_child_messages', 'media_path')) {
            $msgMedia = ParentChildMessage::where(function ($q) use ($userId) {
                $q->where('sender_id', $userId)->orWhere('recipient_id', $userId);
            })->whereNotNull('media_path')->pluck('media_path');

            foreach ($msgMedia as $mPath) {
                $paths[] = ['disk' => 'local', 'path' => $mPath];
                $paths[] = ['disk' => 'public', 'path' => $mPath];
            }
        }

        return $paths;
    }
}
