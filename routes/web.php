<?php

use App\Http\Controllers\AdminPortalController;
use App\Http\Controllers\CommunityController;
use App\Http\Controllers\CycleController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EducatorController;
use App\Http\Controllers\FamilyConnectController;
use App\Http\Controllers\LearnController;
use App\Http\Controllers\LunaAiController;
use App\Http\Controllers\OnboardingWizardController;
use App\Http\Controllers\PartnerPortalController;
use App\Http\Controllers\PortalController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PushNotificationController;
use App\Http\Controllers\ReviewerPortalController;
use App\Http\Controllers\SupportController;
use App\Http\Controllers\TrustedCircleController;
use App\Http\Controllers\UssdController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// Public Onboarding & Splash
Route::get('/', function () {
    if (auth()->check()) {
        return redirect()->route('dashboard');
    }

    return Inertia::render('Onboarding');
})->name('home');

Route::get('/onboarding', function () {
    return Inertia::render('Onboarding');
})->name('onboarding');

// Public Legal, Safeguarding & About Pages
Route::get('/terms', fn () => Inertia::render('Legal/Document', ['type' => 'terms']))->name('legal.terms');
Route::get('/privacy', fn () => Inertia::render('Legal/Document', ['type' => 'privacy']))->name('legal.privacy');
Route::get('/data-protection', fn () => Inertia::render('Legal/Document', ['type' => 'data-protection']))->name('legal.data-protection');
Route::get('/team', fn () => Inertia::render('Team'))->name('team');

// Public Guest Experience: Explore Hub, Learn Hub (Read-Only), Free Pad Hubs Map, Verified Partners & Luna AI Trial
Route::get('/explore', fn () => Inertia::render('Guest/Explore'))->name('guest.explore');

Route::prefix('learn')->name('learn.')->group(function () {
    Route::get('/', [LearnController::class, 'index'])->name('index');
    Route::get('/myths-facts', [LearnController::class, 'mythsFacts'])->name('myths');
    Route::get('/article/{slug}', [LearnController::class, 'show'])->name('show');
    Route::get('/video/{filename}', [LearnController::class, 'streamVideo'])->name('video.stream');
    Route::get('/attachments/{attachment}/download', [LearnController::class, 'downloadAttachment'])->name('attachments.download');
});

Route::get('/support/map', [SupportController::class, 'mapView'])->name('support.map');
Route::get('/support/partners', [SupportController::class, 'partnersView'])->name('support.partners');

Route::get('/luna/guest', [LunaAiController::class, 'guestChat'])->name('luna.guest');
Route::post('/luna/guest/message', [LunaAiController::class, 'guestSendMessage'])
    ->middleware('throttle:20,1')
    ->name('luna.guest.message');

// Public Donation Portal Entry & BroadPay Lenco Gateway
Route::get('/sponsor', [SupportController::class, 'sponsorView'])->name('public.sponsor');
Route::post('/sponsor', [SupportController::class, 'storeDonation'])->name('public.sponsor.store');
Route::get('/sponsor/verify/{reference}', [SupportController::class, 'verifyDonationStatus'])->name('public.sponsor.verify');
Route::post('/webhooks/broadpay', [SupportController::class, 'handleBroadPayWebhook'])->name('webhook.broadpay');
Route::post('/ussd', [UssdController::class, 'handle'])->name('ussd.handle');

// Companion Password Setup (Invited by Primary User)
Route::get('/companion/setup', [TrustedCircleController::class, 'companionSetup'])->name('companion.setup');
Route::post('/companion/setup', [TrustedCircleController::class, 'companionStorePassword'])->name('companion.setup.store');
Route::match(['get', 'post'], '/companion/verify-code', [TrustedCircleController::class, 'verifyInviteCode'])->name('companion.verify-code');

// Authenticated Core Application Routes
Route::middleware(['auth'])->group(function () {
    // 0. Legacy Step 2 Onboarding Setup — redirect straight to dashboard
    Route::get('/onboarding/setup', fn () => redirect()->route('dashboard'))->name('onboarding.wizard');
    Route::post('/onboarding/setup', [OnboardingWizardController::class, 'store'])->name('onboarding.wizard.store');

    // 1. Dashboard
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // 2. Track & Cycle Engine
    Route::prefix('cycle')->name('cycle.')->group(function () {
        Route::get('/', [CycleController::class, 'index'])->name('index');
        Route::get('/check-in', [CycleController::class, 'checkIn'])->name('checkin');
        Route::post('/log', [CycleController::class, 'storeLog'])->name('log.store');
        Route::delete('/log/{cycleLog}', [CycleController::class, 'destroyLog'])->name('log.destroy');
        Route::post('/profile', [CycleController::class, 'updateProfile'])->name('profile.update');
        Route::delete('/profile', [CycleController::class, 'destroyProfile'])->name('profile.destroy');
        Route::post('/missed', [CycleController::class, 'storeMissedCycle'])->name('missed.store');
        Route::delete('/missed/{missedCycleLog}', [CycleController::class, 'destroyMissedCycle'])->name('missed.destroy');
    });

    // 3. Learn & Engage Hub (Authenticated progress & bookmarks)
    Route::prefix('learn')->name('learn.')->group(function () {
        Route::post('/progress', [LearnController::class, 'updateProgress'])->name('progress');
        Route::delete('/progress/{resource}', [LearnController::class, 'destroyProgress'])->name('progress.destroy');
        Route::post('/bookmark', [LearnController::class, 'toggleBookmark'])->name('bookmark');
    });

    // 3.5 E-Studio (Educator & Admin Content Creation CRUD + Smart Upload Engine)
    Route::prefix('educator')->name('educator.')->group(function () {
        Route::get('/', [EducatorController::class, 'studio'])->name('studio');
        Route::post('/apply', [EducatorController::class, 'apply'])->name('apply');
        Route::post('/e-studio/create', [EducatorController::class, 'storeEStudioItem'])->name('estudio.create');
        Route::post('/e-studio/smart-upload', [EducatorController::class, 'smartUploadEStudio'])->name('estudio.smart-upload');
        Route::get('/e-studio/template/{format}', [AdminPortalController::class, 'downloadEStudioTemplate'])->name('estudio.template');
        Route::post('/resources', [EducatorController::class, 'storeResource'])->name('resources.store');
        Route::patch('/resources/{resource}', [EducatorController::class, 'updateResource'])->name('resources.update');
        Route::delete('/resources/{resource}', [EducatorController::class, 'destroyResource'])->name('resources.destroy');
        Route::post('/resources/{resource}/attachments', [EducatorController::class, 'storeAttachment'])->name('attachments.store');
        Route::delete('/attachments/{attachment}', [EducatorController::class, 'destroyAttachment'])->name('attachments.destroy');
    });

    // 4. Luna AI Assistant
    Route::prefix('luna')->name('luna.')->group(function () {
        Route::get('/', [LunaAiController::class, 'index'])->name('index');
        Route::post('/conversations', [LunaAiController::class, 'createConversation'])->name('conversation.create');
        Route::get('/chat/{conversation}', [LunaAiController::class, 'chat'])->name('chat');
        Route::delete('/conversations/{conversation}', [LunaAiController::class, 'deleteConversation'])->name('conversation.destroy');
        Route::post('/message', [LunaAiController::class, 'sendMessage'])->name('message');
        Route::delete('/clear', [LunaAiController::class, 'clear'])->name('clear');
        Route::patch('/message/{message}/rate', [LunaAiController::class, 'rateMessage'])->name('message.rate');
    });

    // 5. Support, Emergency Supplies, Map & Sponsorships
    Route::prefix('support')->name('support.')->group(function () {
        Route::get('/', [SupportController::class, 'index'])->name('index');
        Route::get('/request', [SupportController::class, 'requestView'])->name('request');
        Route::post('/request', [SupportController::class, 'storeRequest'])->name('request.store');
        Route::patch('/request/{productRequest}', [SupportController::class, 'updateRequest'])->name('request.update');
        Route::delete('/request/{productRequest}', [SupportController::class, 'destroyRequest'])->name('request.destroy');

        Route::post('/referrals', [SupportController::class, 'storeReferral'])->name('referrals.store');
        Route::patch('/referrals/{referral}', [SupportController::class, 'updateReferral'])->name('referrals.update');
        Route::delete('/referrals/{referral}', [SupportController::class, 'destroyReferral'])->name('referrals.destroy');

        Route::get('/sponsor', [SupportController::class, 'sponsorView'])->name('sponsor');
        Route::post('/sponsor', [SupportController::class, 'storeDonation'])->name('sponsor.store');
        Route::patch('/donations/{donation}', [SupportController::class, 'updateDonation'])->name('sponsor.update');
        Route::delete('/donations/{donation}', [SupportController::class, 'destroyDonation'])->name('sponsor.destroy');

        Route::post('/ticket', [SupportController::class, 'storeTicket'])->name('ticket.store');
        Route::patch('/ticket/{ticket}', [SupportController::class, 'updateTicket'])->name('ticket.update');
        Route::delete('/ticket/{ticket}', [SupportController::class, 'destroyTicket'])->name('ticket.destroy');
    });

    // 6. Community Forums
    Route::prefix('community')->name('community.')->group(function () {
        Route::get('/', [CommunityController::class, 'index'])->name('index');
        Route::get('/sync', [CommunityController::class, 'sync'])->name('sync');
        Route::get('/media/{filename}', [CommunityController::class, 'streamMedia'])->name('media.stream');
        Route::post('/posts', [CommunityController::class, 'storePost'])->name('post.store');
        Route::patch('/posts/{post}', [CommunityController::class, 'updatePost'])->name('post.update');
        Route::delete('/posts/{post}', [CommunityController::class, 'destroyPost'])->name('post.destroy');

        Route::post('/posts/{post}/comments', [CommunityController::class, 'storeComment'])->name('comment.store');
        Route::patch('/comments/{comment}', [CommunityController::class, 'updateComment'])->name('comment.update');
        Route::delete('/comments/{comment}', [CommunityController::class, 'destroyComment'])->name('comment.destroy');

        Route::post('/posts/{post}/react', [CommunityController::class, 'react'])->name('react');
    });

    // 7. Trusted Family/Partner Circle
    Route::prefix('trusted-circle')->name('trusted-circle.')->group(function () {
        Route::get('/', [TrustedCircleController::class, 'manage'])->name('manage');
        Route::post('/invite', [TrustedCircleController::class, 'invite'])->name('invite');
        Route::post('/claim', [TrustedCircleController::class, 'claim'])->name('claim');
        Route::post('/requests/{connection}/accept', [TrustedCircleController::class, 'acceptRequest'])->name('request.accept');
        Route::post('/requests/{connection}/decline', [TrustedCircleController::class, 'declineRequest'])->name('request.decline');
        Route::patch('/{connection}/permissions', [TrustedCircleController::class, 'updatePermissions'])->name('permissions');
        Route::delete('/{connection}', [TrustedCircleController::class, 'revoke'])->name('revoke');
        Route::get('/companion', [TrustedCircleController::class, 'companion'])->name('companion');
        Route::post('/dependents', [TrustedCircleController::class, 'storeDependent'])->name('dependents.store');
        Route::patch('/dependents/{connection}', [TrustedCircleController::class, 'updateDependent'])->name('dependents.update');
        Route::patch('/companion/{connection}', [TrustedCircleController::class, 'updateCompanion'])->name('companion.update');
        Route::delete('/companion/{connection}', [TrustedCircleController::class, 'destroyCompanion'])->name('companion.destroy');
    });

    // 7.5 Parent–Child Cross-Communication System (Family Connect)
    Route::prefix('family-connect')->name('family-connect.')->group(function () {
        Route::get('/', [FamilyConnectController::class, 'index'])->name('index');
        Route::get('/sync', [FamilyConnectController::class, 'sync'])->name('sync');
        Route::post('/typing', [FamilyConnectController::class, 'typing'])->name('typing');
        Route::get('/media/{message}', [FamilyConnectController::class, 'streamMedia'])->name('media');
        Route::post('/messages', [FamilyConnectController::class, 'send'])->name('send');
        Route::patch('/messages/{message}', [FamilyConnectController::class, 'updateMessage'])->name('messages.update');
        Route::delete('/messages/{message}', [FamilyConnectController::class, 'destroyMessage'])->name('messages.destroy');
        Route::post('/messages/{message}/react', [FamilyConnectController::class, 'react'])->name('messages.react');
        Route::patch('/messages/{message}/status', [FamilyConnectController::class, 'updateRequestStatus'])->name('status');
    });

    // 7.6 Live Heartbeat & Web Push Notifications
    Route::prefix('notifications')->name('notifications.')->group(function () {
        Route::get('/heartbeat', [PushNotificationController::class, 'heartbeat'])->name('heartbeat');
        Route::get('/pull-latest', [PushNotificationController::class, 'pullLatest'])->name('pull-latest');
        Route::get('/vapid-public-key', [PushNotificationController::class, 'vapidPublicKey'])->name('vapid');
        Route::post('/push-subscribe', [PushNotificationController::class, 'subscribe'])->name('subscribe');
        Route::delete('/push-subscribe', [PushNotificationController::class, 'unsubscribe'])->name('unsubscribe');
        Route::post('/test-push', [PushNotificationController::class, 'testPush'])->name('test-push');
    });

    // 8. Profile & Privacy Center
    Route::prefix('profile')->name('profile.')->group(function () {
        Route::get('/', [ProfileController::class, 'edit'])->name('edit');
        Route::patch('/', [ProfileController::class, 'update'])->name('update');
        Route::post('/avatar', [ProfileController::class, 'updateAvatar'])->name('avatar');
        Route::post('/documents', [ProfileController::class, 'storeDocument'])->name('documents.store');
        Route::delete('/documents/{document}', [ProfileController::class, 'destroyDocument'])->name('documents.destroy');
        Route::patch('/notifications', [ProfileController::class, 'updateNotifications'])->name('notifications');
        Route::patch('/appearance', [ProfileController::class, 'updateAppearance'])->name('appearance');
        Route::patch('/security', [ProfileController::class, 'updateSecurity'])->name('security');
        Route::patch('/privacy', [ProfileController::class, 'updatePrivacy'])->name('privacy');
        Route::post('/pin', [ProfileController::class, 'updatePin'])->name('pin');
        Route::post('/verify-pin', [ProfileController::class, 'verifyPin'])->name('verify-pin');
        Route::delete('/', [ProfileController::class, 'destroy'])->name('destroy');
    });

    // 9. Operational Portals (Partners, Reviewers, Admins)
    Route::prefix('portal')->name('portal.')->group(function () {
        // Community Partners (Support Organizations: Schools, NGOs, Hubs)
        Route::middleware(['role:community_partner,admin'])->group(function () {
            Route::get('/partner', [PartnerPortalController::class, 'overview'])->name('partner');
            Route::get('/partner/supplies', [PartnerPortalController::class, 'supplies'])->name('partner.supplies');
            Route::get('/partner/stock', [PartnerPortalController::class, 'stock'])->name('partner.stock');
            Route::get('/partner/hub', [PartnerPortalController::class, 'hub'])->name('partner.hub');
            Route::get('/partner/reports/export/{type}', [PartnerPortalController::class, 'exportReport'])->name('partner.reports.export');
            Route::post('/partner/hub', [PortalController::class, 'storeHub'])->name('partner.hub.store');
            Route::patch('/partner/hub/{hub}', [PortalController::class, 'updateHub'])->name('partner.hub.update');
            Route::delete('/partner/hub/{hub}', [PortalController::class, 'destroyHub'])->name('partner.hub.destroy');
            Route::post('/partner/inventory/{hub}', [PortalController::class, 'updateInventory'])->name('partner.inventory');
            Route::post('/partner/fulfill/{productRequest}', [PortalController::class, 'fulfillRequest'])->name('partner.fulfill');
            Route::post('/partner/donations/{donation}/confirm', [PortalController::class, 'confirmDonationDropoff'])->name('partner.donations.confirm');

            Route::post('/partner/products', [PortalController::class, 'storeProduct'])->name('partner.products.store');
            Route::patch('/partner/products/{product}', [PortalController::class, 'updateProduct'])->name('partner.products.update');
            Route::delete('/partner/products/{product}', [PortalController::class, 'destroyProduct'])->name('partner.products.destroy');

            Route::post('/partner/resources', [PortalController::class, 'storePartnerResource'])->name('partner.resources.store');
            Route::patch('/partner/resources/{resource}', [PortalController::class, 'updatePartnerResource'])->name('partner.resources.update');
            Route::delete('/partner/resources/{resource}', [PortalController::class, 'destroyPartnerResource'])->name('partner.resources.destroy');
        });

        // Private credential document download (owner or admin only)
        Route::get('/credentials/documents/{document}', [ReviewerPortalController::class, 'downloadCredentialDocument'])
            ->name('credentials.download');

        // Healthcare Professionals & Specialists (Clinicians, Educators, Counselors, Peer Coaches, Researchers, Activists)
        Route::middleware(['role:health_reviewer,admin'])->group(function () {
            Route::get('/reviewer', [ReviewerPortalController::class, 'overview'])->name('reviewer');
            Route::post('/reviewer/credentials/documents', [ReviewerPortalController::class, 'storeCredentialDocument'])->name('reviewer.credentials.documents.store');
            Route::delete('/reviewer/credentials/documents/{document}', [ReviewerPortalController::class, 'destroyCredentialDocument'])->name('reviewer.credentials.documents.destroy');
            Route::post('/reviewer/credentials/submit', [ReviewerPortalController::class, 'submitCredentials'])->name('reviewer.credentials.submit');
            Route::get('/reviewer/queue', [ReviewerPortalController::class, 'queue'])->name('reviewer.queue');
            Route::get('/reviewer/care', [ReviewerPortalController::class, 'care'])->name('reviewer.care');
            Route::get('/reviewer/estudio', [ReviewerPortalController::class, 'estudio'])->name('reviewer.estudio');
            Route::post('/reviewer/e-studio/create', [ReviewerPortalController::class, 'storeEStudioItem'])->name('reviewer.estudio.create');
            Route::post('/reviewer/e-studio/smart-upload', [ReviewerPortalController::class, 'smartUploadEStudio'])->name('reviewer.estudio.smart-upload');
            Route::post('/reviewer/approve/{resource}', [PortalController::class, 'approveResource'])->name('reviewer.approve');
            Route::post('/reviewer/reject/{resource}', [PortalController::class, 'rejectResource'])->name('reviewer.reject');
            Route::post('/educators/{user}/review', [PortalController::class, 'reviewEducatorApplication'])->name('educators.review');

            Route::post('/reviewer/resources', [PortalController::class, 'storeReviewerResource'])->name('reviewer.resources.store');
            Route::patch('/reviewer/resources/{resource}', [PortalController::class, 'updateReviewerResource'])->name('reviewer.resources.update');
            Route::delete('/reviewer/resources/{resource}', [PortalController::class, 'destroyReviewerResource'])->name('reviewer.resources.destroy');
            Route::post('/reviewer/resources/{resource}/attachments', [PortalController::class, 'storeResourceAttachment'])->name('reviewer.attachments.store');
            Route::delete('/reviewer/attachments/{attachment}', [PortalController::class, 'destroyResourceAttachment'])->name('reviewer.attachments.destroy');

            Route::post('/reviewer/resources/{resource}/translations', [PortalController::class, 'storeTranslation'])->name('reviewer.translations.store');
            Route::delete('/reviewer/translations/{translation}', [PortalController::class, 'destroyTranslation'])->name('reviewer.translations.destroy');

            Route::post('/reviewer/myths', [PortalController::class, 'storeMyth'])->name('reviewer.myths.store');
            Route::patch('/reviewer/myths/{myth}', [PortalController::class, 'updateMyth'])->name('reviewer.myths.update');
            Route::delete('/reviewer/myths/{myth}', [PortalController::class, 'destroyMyth'])->name('reviewer.myths.destroy');

            Route::post('/reviewer/chunks', [PortalController::class, 'storeChunk'])->name('reviewer.chunks.store');
            Route::patch('/reviewer/chunks/{chunk}', [PortalController::class, 'updateChunk'])->name('reviewer.chunks.update');
            Route::delete('/reviewer/chunks/{chunk}', [PortalController::class, 'destroyChunk'])->name('reviewer.chunks.destroy');

            Route::patch('/reviewer/referrals/{referral}', [PortalController::class, 'updateReviewerReferral'])->name('reviewer.referrals.update');
            Route::delete('/reviewer/referrals/{referral}', [PortalController::class, 'destroyReviewerReferral'])->name('reviewer.referrals.destroy');
        });

        // Admin Oversight & M&E Analytics
        Route::middleware(['role:admin'])->group(function () {
            Route::get('/admin', [AdminPortalController::class, 'overview'])->name('admin');
            Route::post('/admin/donations', [AdminPortalController::class, 'storeDonation'])->name('admin.donations.store');

            Route::get('/admin/partners', [AdminPortalController::class, 'partners'])->name('admin.partners');
            Route::patch('/admin/hubs/{hub}/status', [AdminPortalController::class, 'updateHubStatus'])->name('admin.hubs.status');
            Route::patch('/admin/sponsors/{donation}/listing', [AdminPortalController::class, 'updateSponsorListing'])->name('admin.sponsors.listing');
            Route::post('/admin/mous', [AdminPortalController::class, 'storeMou'])->name('admin.mous.store');
            Route::patch('/admin/mous/{mou}/status', [AdminPortalController::class, 'updateMouStatus'])->name('admin.mous.status');
            Route::delete('/admin/mous/{mou}', [AdminPortalController::class, 'destroyMou'])->name('admin.mous.destroy');
            Route::post('/admin/communications', [AdminPortalController::class, 'storeCommunication'])->name('admin.communications.store');
            Route::delete('/admin/communications/{communication}', [AdminPortalController::class, 'destroyCommunication'])->name('admin.communications.destroy');

            Route::get('/admin/review', [AdminPortalController::class, 'review'])->name('admin.review');
            Route::post('/admin/specialists/{user}/review', [AdminPortalController::class, 'reviewSpecialistCredentials'])->name('admin.specialists.review');
            Route::post('/admin/hubs/{hub}/permissions', [AdminPortalController::class, 'updateHubManagerPermissions'])->name('admin.hubs.permissions');
            Route::post('/admin/learning/upload', [AdminPortalController::class, 'uploadLearningContent'])->name('admin.learning.upload');
            Route::post('/admin/e-studio/create', [AdminPortalController::class, 'storeEStudioItem'])->name('admin.estudio.create');
            Route::post('/admin/e-studio/smart-upload', [AdminPortalController::class, 'smartUploadEStudio'])->name('admin.estudio.smart-upload');
            Route::get('/admin/e-studio/template/{format}', [AdminPortalController::class, 'downloadEStudioTemplate'])->name('admin.estudio.template');

            Route::get('/admin/reports', [AdminPortalController::class, 'reports'])->name('admin.reports');
            Route::get('/admin/logs', [AdminPortalController::class, 'logs'])->name('admin.logs');
            Route::get('/admin/logs/download', [AdminPortalController::class, 'downloadSystemLog'])->name('admin.logs.download');
            Route::post('/admin/logs/clear', [AdminPortalController::class, 'clearSystemLog'])->name('admin.logs.clear');
            Route::get('/admin/reports/export/{type}', [AdminPortalController::class, 'exportReport'])->name('admin.reports.export');
            Route::post('/admin/house-rules', [AdminPortalController::class, 'storeHouseRule'])->name('admin.rules.store');
            Route::patch('/admin/house-rules/{rule}', [AdminPortalController::class, 'updateHouseRule'])->name('admin.rules.update');
            Route::delete('/admin/house-rules/{rule}', [AdminPortalController::class, 'destroyHouseRule'])->name('admin.rules.destroy');
            Route::post('/admin/documents', [AdminPortalController::class, 'storeDocument'])->name('admin.documents.store');
            Route::delete('/admin/documents/{document}', [AdminPortalController::class, 'destroyDocument'])->name('admin.documents.destroy');

            Route::get('/admin/users', [AdminPortalController::class, 'users'])->name('admin.users');
            Route::post('/admin/users', [PortalController::class, 'storeUser'])->name('admin.users.store');
            Route::patch('/admin/users/{user}', [PortalController::class, 'updateUser'])->name('admin.users.update');
            Route::post('/admin/users/{user}/reset-password', [AdminPortalController::class, 'resetUserPassword'])->name('admin.users.reset-password');
            Route::post('/admin/users/{user}/verify-hpcz', [PortalController::class, 'verifyHpczReviewer'])->name('admin.users.verify-hpcz');
            Route::delete('/admin/users/{user}', [PortalController::class, 'destroyUser'])->name('admin.users.destroy');

            Route::post('/admin/hubs', [PortalController::class, 'storeAdminHub'])->name('admin.hubs.store');
            Route::patch('/admin/hubs/{hub}', [PortalController::class, 'updateAdminHub'])->name('admin.hubs.update');
            Route::delete('/admin/hubs/{hub}', [PortalController::class, 'destroyAdminHub'])->name('admin.hubs.destroy');

            Route::post('/admin/campaigns', [PortalController::class, 'storeCampaign'])->name('admin.campaigns.store');
            Route::patch('/admin/campaigns/{campaign}', [PortalController::class, 'updateCampaign'])->name('admin.campaigns.update');
            Route::delete('/admin/campaigns/{campaign}', [PortalController::class, 'destroyCampaign'])->name('admin.campaigns.destroy');

            Route::post('/admin/topics', [PortalController::class, 'storeTopic'])->name('admin.topics.store');
            Route::patch('/admin/topics/{topic}', [PortalController::class, 'updateTopic'])->name('admin.topics.update');
            Route::delete('/admin/topics/{topic}', [PortalController::class, 'destroyTopic'])->name('admin.topics.destroy');

            Route::patch('/admin/posts/{post}/moderate', [PortalController::class, 'moderatePost'])->name('admin.posts.moderate');
            Route::delete('/admin/posts/{post}', [PortalController::class, 'destroyAdminPost'])->name('admin.posts.destroy');

            Route::post('/admin/faqs', [PortalController::class, 'storeFaq'])->name('admin.faqs.store');
            Route::patch('/admin/faqs/{faq}', [PortalController::class, 'updateFaq'])->name('admin.faqs.update');
            Route::delete('/admin/faqs/{faq}', [PortalController::class, 'destroyFaq'])->name('admin.faqs.destroy');

            Route::patch('/admin/tickets/{ticket}', [PortalController::class, 'updateAdminTicket'])->name('admin.tickets.update');
            Route::delete('/admin/tickets/{ticket}', [PortalController::class, 'destroyAdminTicket'])->name('admin.tickets.destroy');

            Route::get('/admin/telemetry/export', [PortalController::class, 'exportTelemetry'])->name('admin.telemetry.export');
        });
    });
});

require __DIR__.'/auth.php';
