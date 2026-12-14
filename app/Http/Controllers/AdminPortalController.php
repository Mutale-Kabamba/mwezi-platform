<?php

namespace App\Http\Controllers;

use App\Models\AdminDocument;
use App\Models\CommunityServiceHub;
use App\Models\Donation;
use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\HouseRule;
use App\Models\MeImpactEvent;
use App\Models\MythAndFact;
use App\Models\PartnerCommunication;
use App\Models\PartnerMou;
use App\Models\ProductAndEmergencyRequest;
use App\Models\PushSubscription;
use App\Models\SmsAlertLog;
use App\Models\SponsorshipCampaign;
use App\Models\SupportTicket;
use App\Models\User;
use App\Models\UserLearningProgress;
use App\Services\EStudioImportService;
use App\Services\EStudioMediaService;
use App\Services\PlatformGuardrailService;
use App\Services\ReportExportService;
use App\Support\AdminRoles;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class AdminPortalController extends Controller
{
    /**
     * 1. HOME -> OVERVIEW (KPIs, Campaigns Setup, Donations Tracking)
     */
    public function overview(Request $request): Response
    {
        $pendingHealthCount = User::where('role', 'health_reviewer')
            ->where(fn ($q) => $q->whereNull('credential_verification_status')->orWhere('credential_verification_status', '!=', 'approved'))
            ->count();
        $pendingHubsCount = CommunityServiceHub::where('verification_status', 'pending')->count();
        $pendingCoursesCount = EducationalResource::where('review_status', 'pending_medical_review')->count();
        $pendingEducatorsCount = User::where('educator_status', 'pending')->count();

        $totalRequests = ProductAndEmergencyRequest::count();
        $fulfilledRequests = ProductAndEmergencyRequest::where('status', 'fulfilled')->count();

        $kpis = [
            'total_users' => User::count(),
            'primary_girls' => User::where('role', 'primary_user')->count(),
            'role_counts' => [
                'primary_user' => User::where('role', 'primary_user')->count(),
                'trusted_contact' => User::where('role', 'trusted_contact')->count(),
                'community_partner' => User::where('role', 'community_partner')->count(),
                'health_reviewer' => User::where('role', 'health_reviewer')->count(),
                'donor_sponsor' => User::where('role', 'donor_sponsor')->count(),
                'admin' => User::where('role', 'admin')->count(),
            ],
            'verified_hubs' => CommunityServiceHub::where('verification_status', 'verified')->count(),
            'pending_reviews' => $pendingHealthCount + $pendingHubsCount + $pendingCoursesCount + $pendingEducatorsCount,
            'pending_breakdown' => [
                'health' => $pendingHealthCount,
                'hubs' => $pendingHubsCount,
                'courses' => $pendingCoursesCount,
                'educators' => $pendingEducatorsCount,
            ],
            'fulfilled_requests' => $fulfilledRequests,
            'fulfillment_rate' => $totalRequests > 0 ? round(($fulfilledRequests / $totalRequests) * 100) : 100,
            'money_raised_zmw' => (float) Donation::where('payment_status', 'completed')
                ->where(fn ($q) => $q->whereNull('resource_category')->orWhere('resource_category', 'money'))
                ->sum('amount_zmw'),
            'materials_count' => (int) Donation::where('payment_status', 'completed')->where('resource_category', 'materials')->sum('quantity'),
            'other_resources_count' => Donation::where('payment_status', 'completed')->where('resource_category', 'other_resources')->count(),
            'girls_sponsored' => (int) Donation::where('payment_status', 'completed')->sum('girls_supported_count'),
        ];

        $campaigns = SponsorshipCampaign::latest()->get();
        $donations = Donation::with(['campaign:id,title', 'targetHub:id,organization_name'])
            ->latest()
            ->take(60)
            ->get();
        $hubs = CommunityServiceHub::orderBy('organization_name')
            ->get(['id', 'organization_name', 'province', 'district']);

        return Inertia::render('Portal/Admin/Overview', [
            'kpis' => $kpis,
            'campaigns' => $campaigns,
            'donations' => $donations,
            'hubs' => $hubs,
        ]);
    }

    /**
     * Log a donation (Money, Materials, or Other Resources)
     */
    public function storeDonation(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'resource_category' => 'required|in:money,materials,other_resources',
            'donor_name' => 'required|string|max:150',
            'donor_email' => 'nullable|email|max:255',
            'donor_phone' => 'nullable|string|max:30',
            'campaign_id' => 'nullable|exists:sponsorship_campaigns,id',
            'target_hub_id' => 'nullable|exists:community_service_hubs,id',
            'amount_zmw' => 'nullable|numeric|min:0',
            'girls_supported_count' => 'nullable|integer|min:0',
            'item_description' => 'nullable|string|max:255',
            'quantity' => 'nullable|integer|min:1',
            'unit' => 'nullable|string|max:50',
            'payment_status' => 'nullable|in:completed,pending,failed',
        ]);

        $category = $validated['resource_category'];
        $amount = (float) ($validated['amount_zmw'] ?? 0);
        $status = $validated['payment_status'] ?? 'completed';

        $donation = Donation::create([
            'campaign_id' => $validated['campaign_id'] ?? null,
            'donor_user_id' => $request->user()->id,
            'donor_name' => $validated['donor_name'],
            'donor_email' => $validated['donor_email'] ?? null,
            'donor_phone' => $validated['donor_phone'] ?? null,
            'donation_type' => match ($category) {
                'materials' => 'reusable_pad_pack',
                'other_resources' => 'emergency_kit_bundle',
                default => 'sponsor_a_girl_monthly',
            },
            'resource_category' => $category,
            'item_description' => $validated['item_description'] ?? null,
            'quantity' => $validated['quantity'] ?? null,
            'unit' => $validated['unit'] ?? null,
            'amount_zmw' => $amount,
            'girls_supported_count' => (int) ($validated['girls_supported_count'] ?? ($category === 'money' ? max(1, (int) floor($amount / 150)) : 1)),
            'target_hub_id' => $validated['target_hub_id'] ?? null,
            'payment_reference' => 'MWZ-ADM-'.strtoupper(Str::random(8)),
            'payment_method' => $category === 'money' ? 'admin_recorded' : 'in_kind',
            'payment_status' => $status,
        ]);

        if ($category === 'money' && $status === 'completed' && $donation->campaign_id && $amount > 0) {
            SponsorshipCampaign::where('id', $donation->campaign_id)->increment('raised_amount_zmw', $amount);
        }

        return back()->with('success', 'Donation logged successfully.');
    }

    /**
     * 2. PARTNERS (Support Organizations, MOUs, Communication Logs)
     */
    public function partners(Request $request): Response
    {
        $hubs = CommunityServiceHub::with('manager:id,name,email,phone')
            ->latest()
            ->get();

        $mous = PartnerMou::with(['hub:id,organization_name,province,district', 'creator:id,name'])
            ->latest()
            ->get();

        $communications = PartnerCommunication::with(['hub:id,organization_name,contact_phone,coordinator_email', 'author:id,name'])
            ->latest('communicated_at')
            ->latest()
            ->get();

        $sponsors = Donation::fromNamedDonors()
            ->orderByDesc('id')
            ->get(['id', 'donor_name', 'amount_zmw', 'girls_supported_count', 'listed_as_partner_at'])
            ->unique('donor_name')
            ->values();

        return Inertia::render('Portal/Admin/Partners', [
            'hubs' => $hubs,
            'mous' => $mous,
            'communications' => $communications,
            'sponsors' => $sponsors,
        ]);
    }

    /**
     * Approve or remove an individual sponsor from the public Verified Partners list.
     * Applies to every donation by the same named donor so the approval survives future gifts.
     */
    public function updateSponsorListing(Request $request, Donation $donation): RedirectResponse
    {
        $validated = $request->validate([
            'listed' => 'required|boolean',
        ]);

        abort_if(
            blank($donation->donor_name) || in_array($donation->donor_name, Donation::ANONYMOUS_DONOR_NAMES, true),
            422,
            'Anonymous donations cannot be listed as partners.'
        );

        $isListed = (bool) $validated['listed'];

        Donation::fromNamedDonors()
            ->where('donor_name', $donation->donor_name)
            ->update(['listed_as_partner_at' => $isListed ? now() : null]);

        return back()->with('success', $isListed
            ? "{$donation->donor_name} is now listed as a Verified Partner."
            : "{$donation->donor_name} was removed from Verified Partners.");
    }

    public function updateHubStatus(Request $request, CommunityServiceHub $hub): RedirectResponse
    {
        $validated = $request->validate([
            'verification_status' => 'required|in:pending,verified,suspended',
        ]);

        $hub->update(['verification_status' => $validated['verification_status']]);

        return back()->with('success', "{$hub->organization_name} status updated to {$validated['verification_status']}.");
    }

    public function storeMou(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'hub_id' => 'required|exists:community_service_hubs,id',
            'title' => 'required|string|max:200',
            'status' => 'required|in:draft,active,expired',
            'signed_at' => 'nullable|date',
            'expires_at' => 'nullable|date',
            'notes' => 'nullable|string|max:1000',
            'document' => 'nullable|file|mimes:pdf,doc,docx,png,jpg,jpeg|max:10240',
        ]);

        $path = null;
        $name = null;
        if ($request->hasFile('document')) {
            $file = $request->file('document');
            $path = $file->store('partner-mous', 'public');
            $name = $file->getClientOriginalName();
        }

        PartnerMou::create([
            'hub_id' => $validated['hub_id'],
            'title' => $validated['title'],
            'status' => $validated['status'],
            'signed_at' => $validated['signed_at'] ?? null,
            'expires_at' => $validated['expires_at'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'document_path' => $path,
            'document_name' => $name,
            'created_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Partner MOU saved.');
    }

    public function updateMouStatus(Request $request, PartnerMou $mou): RedirectResponse
    {
        $validated = $request->validate([
            'status' => 'required|in:draft,active,expired',
        ]);

        $mou->update(['status' => $validated['status']]);

        return back()->with('success', "MOU status updated to {$validated['status']}.");
    }

    public function destroyMou(PartnerMou $mou): RedirectResponse
    {
        if ($mou->document_path) {
            Storage::disk('public')->delete($mou->document_path);
        }
        $mou->delete();

        return back()->with('success', 'MOU removed.');
    }

    public function storeCommunication(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'hub_id' => 'required|exists:community_service_hubs,id',
            'channel' => 'required|in:whatsapp,email,phone,meeting',
            'subject' => 'required|string|max:200',
            'notes' => 'nullable|string|max:2000',
            'communicated_at' => 'nullable|date',
        ]);

        PartnerCommunication::create([
            'hub_id' => $validated['hub_id'],
            'channel' => $validated['channel'],
            'subject' => $validated['subject'],
            'notes' => $validated['notes'] ?? null,
            'communicated_at' => $validated['communicated_at'] ?? now(),
            'logged_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Partner communication logged.');
    }

    public function destroyCommunication(PartnerCommunication $communication): RedirectResponse
    {
        $communication->delete();

        return back()->with('success', 'Communication log removed.');
    }

    /**
     * 3. REVIEW (Check / Review / Approve: Health Personnel, NGOs/Schools/Hubs, Learning Content, Upload Content)
     */
    public function review(Request $request): Response
    {
        $healthPersonnel = User::where('role', 'health_reviewer')
            ->with(['documents:id,user_id,title,document_type,file_name,file_size,created_at'])
            ->orderByRaw("CASE WHEN credential_verification_status = 'submitted' THEN 0 WHEN credential_verification_status = 'changes_requested' THEN 1 WHEN credential_verification_status = 'unsubmitted' THEN 2 WHEN credential_verification_status = 'approved' THEN 3 ELSE 4 END")
            ->latest()
            ->get([
                'id', 'name', 'email', 'phone', 'clinical_specialty', 'bio',
                'primary_track', 'professional_tracks',
                'hpcz_registration_number', 'hpcz_verification_status', 'hpcz_verified_at',
                'credential_verification_status', 'credential_submitted_at',
                'credential_reviewed_at', 'credential_review_notes',
                'portal_permissions', 'province', 'district', 'created_at',
            ]);

        $hubs = CommunityServiceHub::with('manager:id,name,email,phone,portal_permissions')
            ->orderByRaw("CASE WHEN verification_status = 'pending' THEN 0 ELSE 1 END")
            ->latest()
            ->get();

        $educatorApplications = User::whereIn('educator_status', ['pending', 'approved'])
            ->latest('educator_applied_at')
            ->get(['id', 'name', 'email', 'role', 'educator_status', 'educator_bio', 'educator_applied_at']);

        $pendingArticles = EducationalResource::where('review_status', 'pending_medical_review')
            ->with(['category:id,name', 'author:id,name', 'attachments'])
            ->latest()
            ->get();

        $approvedArticles = EducationalResource::where('review_status', 'approved')
            ->with(['category:id,name', 'author:id,name', 'attachments'])
            ->latest()
            ->take(20)
            ->get();

        EducationalCategory::ensureDefaults();
        $categories = EducationalCategory::orderBy('sort_order')->get(['id', 'name', 'slug']);
        $mythsCount = MythAndFact::count();

        return Inertia::render('Portal/Admin/Review', [
            'healthPersonnel' => $healthPersonnel,
            'hubs' => $hubs,
            'educatorApplications' => $educatorApplications,
            'pendingArticles' => $pendingArticles,
            'approvedArticles' => $approvedArticles,
            'categories' => $categories,
            'mythsCount' => $mythsCount,
            'estudioSummary' => session('estudio_summary'),
        ]);
    }

    /**
     * Review a Specialist's CV & Credentials and assign granular tool permissions
     */
    public function reviewSpecialistCredentials(Request $request, User $user): RedirectResponse
    {
        $validated = $request->validate([
            'decision' => 'required|in:approved,changes_requested,rejected',
            'portal_permissions' => 'nullable|array|max:10',
            'portal_permissions.*' => 'string|in:create_courses,review_approve_content,manage_clinical_care,manage_luna_knowledge,moderate_community,view_research_insights',
            'review_notes' => 'nullable|string|max:1000',
        ]);

        $decision = $validated['decision'];
        $permissions = $decision === 'approved'
            ? array_values(array_unique($validated['portal_permissions'] ?? []))
            : [];

        $updates = [
            'credential_verification_status' => $decision,
            'credential_reviewed_at' => now(),
            'credential_reviewed_by' => $request->user()->id,
            'credential_review_notes' => $validated['review_notes'] ?? null,
            'portal_permissions' => $permissions,
        ];

        if ($decision === 'approved') {
            if (in_array('review_approve_content', $permissions, true) || $user->primary_track === 'clinician_midwife') {
                $updates['hpcz_verification_status'] = 'verified';
                $updates['hpcz_verified_at'] = now();
            }
            if (in_array('create_courses', $permissions, true)) {
                $updates['educator_status'] = 'approved';
                $updates['educator_approved_at'] = now();
                $updates['educator_approved_by'] = $request->user()->id;
            }
        } elseif ($decision === 'rejected') {
            $updates['hpcz_verification_status'] = 'rejected';
        }

        $user->update($updates);

        $msg = match ($decision) {
            'approved' => "Approved {$user->name} with ".count($permissions).' granted tool permission(s).',
            'changes_requested' => "Requested updated documents from {$user->name}.",
            default => "Declined specialist application for {$user->name}.",
        };

        return back()->with('success', $msg);
    }

    /**
     * Grant or revoke E-Studio course creation permission for a Support Organization manager
     */
    public function updateHubManagerPermissions(Request $request, CommunityServiceHub $hub): RedirectResponse
    {
        $manager = $hub->manager;
        if (! $manager) {
            return back()->withErrors(['hub' => 'This hub does not have an assigned manager account yet.']);
        }

        $validated = $request->validate([
            'allow_estudio' => 'required|boolean',
        ]);

        $perms = array_values(array_filter(
            (array) ($manager->portal_permissions ?? []),
            fn ($p) => $p !== 'create_courses'
        ));

        if ($validated['allow_estudio']) {
            $perms[] = 'create_courses';
        }

        $manager->update([
            'portal_permissions' => array_values(array_unique($perms)),
            'educator_status' => $validated['allow_estudio'] ? 'approved' : ($manager->educator_status === 'approved' ? 'none' : $manager->educator_status),
            'educator_approved_at' => $validated['allow_estudio'] ? now() : null,
            'educator_approved_by' => $validated['allow_estudio'] ? $request->user()->id : null,
        ]);

        return back()->with('success', $validated['allow_estudio']
            ? "Granted E-Studio Course Creation access to {$hub->organization_name}."
            : "Revoked E-Studio access for {$hub->organization_name}."
        );
    }

    /**
     * USER MANAGEMENT (Search, Filter by Role, Provision, Edit Roles/Permissions, Reset Password, Delete)
     */
    public function users(Request $request): Response
    {
        $roleFilter = $request->query('role', 'all');
        $search = trim((string) $request->query('search', ''));

        $query = User::query()->latest();

        if ($roleFilter !== 'all' && in_array($roleFilter, ['primary_user', 'trusted_contact', 'community_partner', 'health_reviewer', 'donor_sponsor', 'admin'], true)) {
            $query->where('role', $roleFilter);
        }

        if ($search !== '') {
            $like = '%'.strtolower($search).'%';
            $query->where(function ($q) use ($like) {
                $q->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw("LOWER(COALESCE(email, '')) LIKE ?", [$like])
                    ->orWhereRaw("LOWER(COALESCE(phone, '')) LIKE ?", [$like])
                    ->orWhereRaw("LOWER(COALESCE(username, '')) LIKE ?", [$like])
                    ->orWhereRaw("LOWER(COALESCE(district, '')) LIKE ?", [$like])
                    ->orWhereRaw("LOWER(COALESCE(province, '')) LIKE ?", [$like]);
            });
        }

        $users = $query->take(150)->get([
            'id', 'name', 'username', 'email', 'phone', 'role',
            'province', 'district', 'admin_scope', 'primary_track',
            'credential_verification_status', 'educator_status',
            'portal_permissions', 'created_at',
        ]);

        $counts = [
            'all' => User::count(),
            'primary_user' => User::where('role', 'primary_user')->count(),
            'trusted_contact' => User::where('role', 'trusted_contact')->count(),
            'community_partner' => User::where('role', 'community_partner')->count(),
            'health_reviewer' => User::where('role', 'health_reviewer')->count(),
            'donor_sponsor' => User::where('role', 'donor_sponsor')->count(),
            'admin' => User::where('role', 'admin')->count(),
        ];

        return Inertia::render('Portal/Admin/Users', [
            'users' => $users,
            'counts' => $counts,
            'adminRoleOptions' => AdminRoles::optionsForUi(),
            'filters' => [
                'role' => $roleFilter,
                'search' => $search,
            ],
        ]);
    }

    public function resetUserPassword(Request $request, User $user): RedirectResponse
    {
        $validated = $request->validate([
            'password' => 'required|string|min:8|max:100',
        ]);

        $user->update([
            'password' => Hash::make($validated['password']),
        ]);

        return back()->with('success', "Password updated for {$user->name}.");
    }

    /**
     * E-Studio Builder: Create Course/Module, Interactive Quiz, or Myth Buster from scratch
     */
    public function storeEStudioItem(Request $request): RedirectResponse
    {
        $itemType = $request->input('item_type', 'course');

        if ($itemType === 'myth') {
            $validated = $request->validate([
                'category_id' => 'required|exists:educational_categories,id',
                'myth_statement' => 'required|string|max:500',
                'fact_explanation' => 'required|string|max:2000',
                'locale' => 'nullable|string|max:10',
            ]);

            MythAndFact::create([
                'category_id' => $validated['category_id'],
                'myth_statement' => trim($validated['myth_statement']),
                'fact_explanation' => trim($validated['fact_explanation']),
                'locale' => $validated['locale'] ?: 'en',
                'verified_by_id' => $request->user()->id,
            ]);

            return back()->with('success', 'Myth Buster published to Learn Hub!');
        }

        if ($itemType === 'quiz') {
            $validated = $request->validate([
                'category_id' => 'required|exists:educational_categories,id',
                'title' => 'required|string|max:200',
                'summary' => 'required|string|max:500',
                'course_title' => 'nullable|string|max:200',
                'module_order' => 'nullable|integer|min:1|max:100',
                'read_time_minutes' => 'nullable|integer|min:1|max:120',
                'quiz_questions' => 'required|array|min:1',
                'quiz_questions.*.question' => 'required|string|max:500',
                'quiz_questions.*.options' => 'required|array|min:2|max:4',
                'quiz_questions.*.options.*' => 'required|string|max:300',
                'quiz_questions.*.correct_index' => 'required|integer|min:0|max:3',
                'quiz_questions.*.explanation' => 'nullable|string|max:500',
            ]);

            $courseTitle = ! empty($validated['course_title']) ? trim($validated['course_title']) : null;
            $courseGroupSlug = $this->resolveOrCreateCourseGroupSlug($courseTitle);

            $quiz = EducationalResource::create([
                'category_id' => $validated['category_id'],
                'author_id' => $request->user()->id,
                'reviewed_by_health_pro_id' => $request->user()->id,
                'review_status' => 'approved',
                'format' => 'quiz',
                'title' => $validated['title'],
                'slug' => Str::slug($validated['title']).'-'.strtolower(Str::random(4)),
                'course_group_slug' => $courseGroupSlug,
                'course_title' => $courseTitle,
                'module_order' => $courseGroupSlug ? ($validated['module_order'] ?? 99) : null,
                'summary' => $validated['summary'],
                'body_content' => 'Complete the interactive quiz below to test your knowledge.',
                'quiz_questions' => $validated['quiz_questions'],
                'read_time_minutes' => $validated['read_time_minutes'] ?? 5,
                'is_featured' => false,
                'offline_cacheable' => true,
            ]);

            return back()->with('success', "Interactive quiz '{$quiz->title}' published with ".count($validated['quiz_questions']).' questions!');
        }

        // Default: Course / Lesson / Module from scratch
        $media = app(EStudioMediaService::class);
        $rawVideoUrl = $media->normalizeVideoUrl($request->input('video_url'));
        if ($rawVideoUrl !== null) {
            $request->merge(['video_url' => $rawVideoUrl]);
        }

        $validated = $request->validate([
            'category_id' => 'required|exists:educational_categories,id',
            'title' => 'required|string|max:200',
            'format' => 'required|in:article,step_by_step_guide,checklist,video,infographic,audio_guide,quiz',
            'course_title' => 'nullable|string|max:200',
            'module_order' => 'nullable|integer|min:1|max:100',
            'summary' => 'required|string|max:500',
            'body_content' => 'required_unless:format,video|nullable|string',
            'video_url' => 'nullable|url|max:500',
            'video_file' => 'nullable|file|mimes:mp4,webm,mov,m4v,ogv|max:102400',
            'read_time_minutes' => 'nullable|integer|min:1|max:120',
            'is_featured' => 'nullable|boolean',
            'attachments' => 'nullable|array|max:5',
            'attachments.*' => 'file|mimes:pdf,doc,docx,ppt,pptx,xls,xlsx,csv,txt,png,jpg,jpeg|max:15360',
        ]);

        $resolvedVideoUrl = $validated['video_url'] ?? null;
        if ($request->hasFile('video_file') && empty($resolvedVideoUrl)) {
            $resolvedVideoUrl = $media->storeVideoFile($request->file('video_file'));
        }

        if ($validated['format'] === 'video' && empty($resolvedVideoUrl)) {
            return back()->withErrors([
                'video_url' => 'Please paste a YouTube video link or upload a video file.',
            ])->withInput();
        }

        $courseTitle = ! empty($validated['course_title']) ? trim($validated['course_title']) : null;
        $courseGroupSlug = $this->resolveOrCreateCourseGroupSlug($courseTitle);

        $resource = EducationalResource::create([
            'category_id' => $validated['category_id'],
            'author_id' => $request->user()->id,
            'reviewed_by_health_pro_id' => $request->user()->id,
            'review_status' => 'approved',
            'format' => $validated['format'],
            'title' => $validated['title'],
            'slug' => Str::slug($validated['title']).'-'.strtolower(Str::random(4)),
            'course_group_slug' => $courseGroupSlug,
            'course_title' => $courseTitle,
            'module_order' => $courseGroupSlug ? ($validated['module_order'] ?? 1) : null,
            'summary' => $validated['summary'],
            'body_content' => trim((string) ($validated['body_content'] ?? '')) ?: $validated['summary'],
            'video_url' => $resolvedVideoUrl,
            'read_time_minutes' => $validated['read_time_minutes'] ?? 5,
            'is_featured' => (bool) ($validated['is_featured'] ?? false),
            'offline_cacheable' => true,
        ]);

        if ($request->hasFile('attachments')) {
            $media->storeAttachments($resource, $request->file('attachments'), $request->user()->id);
        }

        return back()->with('success', "Course '{$resource->title}' published in E-Studio!");
    }

    /**
     * E-Studio Smart Upload: Unpack JSON, CSV, or Excel (.xlsx) into linked modules, quizzes, and myth busters
     */
    public function smartUploadEStudio(Request $request, EStudioImportService $importer): RedirectResponse
    {
        $validated = $request->validate([
            'file' => 'required|file|max:15360',
            'category_id' => 'required|exists:educational_categories,id',
            'course_title' => 'nullable|string|max:200',
            'is_featured' => 'nullable|boolean',
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());
        if (! in_array($ext, ['json', 'csv', 'xlsx', 'txt'], true)) {
            return back()->withErrors([
                'file' => 'Please upload a valid Excel (.xlsx), CSV (.csv), or JSON (.json) file.',
            ]);
        }

        try {
            $summary = $importer->unpackAndPublish(
                $file,
                $request->user(),
                (int) $validated['category_id'],
                $validated['course_title'] ?? null,
                (bool) ($validated['is_featured'] ?? false)
            );
        } catch (\Throwable $e) {
            return back()->withErrors(['file' => $e->getMessage()]);
        }

        $parts = [];
        if ($summary['modules_created'] > 0) {
            $parts[] = "{$summary['modules_created']} course module(s)";
        }
        if ($summary['quizzes_created'] > 0) {
            $parts[] = "{$summary['quizzes_created']} interactive quiz(zes)";
        }
        if ($summary['myths_created'] > 0) {
            $parts[] = "{$summary['myths_created']} myth buster(s)";
        }

        $msg = empty($parts)
            ? 'File processed, but no recognized course, quiz, or myth rows were found.'
            : 'Smart Upload unpacked '.implode(', ', $parts).' and published to Learn Hub!';

        return back()->with([
            'success' => $msg,
            'estudio_summary' => $summary,
        ]);
    }

    /**
     * Download E-Studio Smart Upload starter template (JSON or CSV)
     */
    public function downloadEStudioTemplate(string $format)
    {
        if ($format === 'json') {
            $template = [
                'course_title' => 'Menstrual Hygiene Foundations',
                'is_featured' => true,
                'modules' => [
                    [
                        'module_order' => 1,
                        'title' => 'Module 1: Puberty & Body Changes',
                        'format' => 'article',
                        'read_time_minutes' => 4,
                        'summary' => 'Understand the normal physical and mental changes during puberty.',
                        'body_content' => "## What Is Puberty?\nPuberty is the natural transition to an adult body.",
                    ],
                ],
                'quizzes' => [
                    [
                        'title' => 'Menstrual Hygiene Knowledge Check',
                        'summary' => 'Test what you learned across all modules.',
                        'questions' => [
                            [
                                'question' => 'How often should you change a disposable pad?',
                                'options' => ['Once a day', 'Every 3-6 hours', 'Every 12 hours'],
                                'correct_index' => 1,
                                'explanation' => 'Change every 3 to 6 hours or sooner if full.',
                            ],
                        ],
                    ],
                ],
                'myths' => [
                    [
                        'myth_statement' => 'Menstruation is a disease.',
                        'fact_explanation' => 'Menstruation is a normal biological process.',
                        'locale' => 'en',
                    ],
                ],
            ];

            return response(json_encode($template, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES), 200, [
                'Content-Type' => 'application/json',
                'Content-Disposition' => 'attachment; filename="mwezi-estudio-template.json"',
            ]);
        }

        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'type', 'course_title', 'module_order', 'title', 'format', 'summary', 'body_content',
                'read_time_minutes', 'question', 'option_a', 'option_b', 'option_c', 'option_d',
                'correct_index', 'explanation', 'myth_statement', 'fact_explanation', 'locale',
            ]);
            fputcsv($out, [
                'module', 'Menstrual Hygiene Foundations', 1, 'Module 1: Puberty & Body Changes', 'article',
                'Normal physical and mental changes during puberty.', 'Puberty refers to the transition to an adult body.',
                4, '', '', '', '', '', '', '', '', '', 'en',
            ]);
            fputcsv($out, [
                'quiz_question', 'Menstrual Hygiene Foundations', 2, 'Menstrual Hygiene Quiz', 'quiz',
                'Test your knowledge.', '', 5,
                'How often should you change a pad?', 'Once a day', 'Every 3-6 hours', 'Every 12 hours', 'Never',
                1, 'Regular changing every 3-6 hours prevents infection.', '', '', 'en',
            ]);
            fputcsv($out, [
                'myth', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
                'Menstruation is a disease.', 'Menstruation is a normal biological process.', 'en',
            ]);
            fclose($out);
        }, 'mwezi-estudio-template.csv', ['Content-Type' => 'text/csv']);
    }

    protected function resolveOrCreateCourseGroupSlug(?string $courseTitle): ?string
    {
        if (! $courseTitle) {
            return null;
        }
        $existing = EducationalResource::whereRaw('LOWER(course_title) = ?', [strtolower($courseTitle)])
            ->whereNotNull('course_group_slug')
            ->value('course_group_slug');

        return $existing ?: Str::slug($courseTitle).'-'.strtolower(Str::random(4));
    }

    /**
     * Admin direct Learning Content upload (auto-approved)
     */
    public function uploadLearningContent(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'category_id' => 'required|exists:educational_categories,id',
            'title' => 'required|string|max:200',
            'format' => 'required|in:article,step_by_step_guide,video,infographic,quiz',
            'summary' => 'required|string|max:500',
            'body_content' => 'required|string',
            'video_url' => 'nullable|url|max:500',
            'read_time_minutes' => 'nullable|integer|min:1|max:120',
            'is_featured' => 'nullable|boolean',
            'attachments' => 'nullable|array|max:5',
            'attachments.*' => 'file|mimes:pdf,doc,docx,ppt,pptx,xls,xlsx,txt,png,jpg,jpeg|max:15360',
        ]);

        $resource = EducationalResource::create([
            'category_id' => $validated['category_id'],
            'author_id' => $request->user()->id,
            'reviewed_by_health_pro_id' => $request->user()->id,
            'review_status' => 'approved',
            'format' => $validated['format'],
            'title' => $validated['title'],
            'slug' => Str::slug($validated['title']).'-'.strtolower(Str::random(4)),
            'summary' => $validated['summary'],
            'body_content' => $validated['body_content'],
            'video_url' => $validated['video_url'] ?? null,
            'read_time_minutes' => $validated['read_time_minutes'] ?? 5,
            'is_featured' => (bool) ($validated['is_featured'] ?? false),
            'offline_cacheable' => true,
        ]);

        if ($request->hasFile('attachments')) {
            app(EStudioMediaService::class)->storeAttachments($resource, $request->file('attachments'), $request->user()->id);
        }

        return back()->with('success', "Course '{$resource->title}' uploaded and published.");
    }

    /**
     * 4. REPORT (Generate Reports, Managing House Rules, Documentation)
     */
    public function reports(Request $request): Response
    {
        $summary = [
            'total_users' => User::count(),
            'primary_girls' => User::where('role', 'primary_user')->count(),
            'health_reviewers' => User::where('role', 'health_reviewer')->count(),
            'support_orgs' => CommunityServiceHub::count(),
            'verified_orgs' => CommunityServiceHub::where('verification_status', 'verified')->count(),
            'approved_courses' => EducationalResource::where('review_status', 'approved')->count(),
            'course_completions' => UserLearningProgress::whereNotNull('completed_at')->count(),
            'donations_total_zmw' => (float) Donation::where('payment_status', 'completed')->sum('amount_zmw'),
            'donations_count' => Donation::count(),
            'open_tickets' => SupportTicket::where('status', '!=', 'resolved')->count(),
            'impact_events' => MeImpactEvent::count(),
        ];

        app(PlatformGuardrailService::class)->ensureDefaultRules();
        $houseRules = HouseRule::orderBy('category')->orderBy('sort_order')->latest()->get();
        $documents = AdminDocument::with('uploader:id,name')->latest()->get();

        return Inertia::render('Portal/Admin/Reports', [
            'summary' => $summary,
            'houseRules' => $houseRules,
            'documents' => $documents,
            'systemLogs' => $this->collectSystemLogs((string) $request->query('level', 'all')),
            'smsLogs' => SmsAlertLog::latest()->take(40)->get(),
            'impactLogs' => MeImpactEvent::latest('created_at')->take(40)->get(),
            'pushStats' => [
                'active_subscriptions' => PushSubscription::count(),
                'log_file_bytes' => is_file(storage_path('logs/laravel.log')) ? filesize(storage_path('logs/laravel.log')) : 0,
            ],
            'logFilter' => (string) $request->query('level', 'all'),
        ]);
    }

    /**
     * Dedicated System Logs endpoint (renders Reports with logs tab active).
     */
    public function logs(Request $request): Response
    {
        return $this->reports($request);
    }

    public function downloadSystemLog(): HttpResponse
    {
        $logPath = storage_path('logs/laravel.log');
        $content = is_file($logPath) ? file_get_contents($logPath) : "No laravel.log file recorded yet.\n";

        return response($content, 200, [
            'Content-Type' => 'text/plain; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="mwezi-laravel-'.now()->format('Ymd-His').'.log"',
        ]);
    }

    public function clearSystemLog(): RedirectResponse
    {
        $logPath = storage_path('logs/laravel.log');
        if (is_file($logPath)) {
            file_put_contents($logPath, '');
        }

        return back()->with('success', 'System application log cleared.');
    }

    private function collectSystemLogs(string $levelFilter = 'all'): array
    {
        $logPath = storage_path('logs/laravel.log');
        if (! is_file($logPath)) {
            return [];
        }

        $lines = @file($logPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
        $tail = array_slice($lines, -220);
        $entries = [];

        foreach ($tail as $line) {
            if (preg_match('/^\[(\d{4}-\d{2}-\d{2}[^\]]+)\]\s+[^.]+\.([A-Z]+):\s*(.*)$/', $line, $m)) {
                $entries[] = [
                    'timestamp' => $m[1],
                    'level' => strtoupper($m[2]),
                    'message' => mb_strimwidth($m[3], 0, 500, '...'),
                ];
            } elseif (! empty($entries)) {
                $lastIdx = count($entries) - 1;
                if (strlen($entries[$lastIdx]['message']) < 650) {
                    $entries[$lastIdx]['message'] .= ' | '.mb_strimwidth(trim($line), 0, 140, '');
                }
            }
        }

        $entries = array_reverse($entries);
        if ($levelFilter !== '' && $levelFilter !== 'all') {
            $upper = strtoupper($levelFilter);
            $entries = array_values(array_filter($entries, fn ($e) => $e['level'] === $upper));
        }

        return array_slice($entries, 0, 100);
    }

    /**
     * Export report in PDF, Excel (.xlsx), or CSV format
     */
    public function exportReport(Request $request, string $type, ReportExportService $exporter): HttpResponse
    {
        $format = strtolower((string) $request->query('format', 'csv'));
        if (! in_array($format, ['pdf', 'xlsx', 'excel', 'csv'], true)) {
            $format = 'csv';
        }

        if ($type === 'users') {
            $title = 'Users & Roles Report';
            $headers = ['ID', 'Name', 'Role', 'Province', 'District', 'Language', 'Verified/HPCZ', 'Joined'];
            $rows = User::orderBy('id')->get()->map(fn ($u) => [
                $u->id, $u->name, $u->role, $u->province ?? '-', $u->district ?? '-',
                $u->preferred_language ?? 'en', $u->hpcz_verification_status ?? '-',
                optional($u->created_at)->toDateString(),
            ])->all();
        } elseif ($type === 'donations') {
            $title = 'Donations & Resources Report';
            $headers = ['Reference', 'Category', 'Donor', 'Amount (ZMW)', 'Item', 'Qty', 'Unit', 'Girls', 'Status', 'Date'];
            $rows = Donation::orderByDesc('id')->get()->map(fn ($d) => [
                $d->payment_reference, $d->resource_category ?? 'money', $d->donor_name,
                $d->amount_zmw, $d->item_description ?? '-', $d->quantity ?? '-', $d->unit ?? '-',
                $d->girls_supported_count, $d->payment_status, optional($d->created_at)->toDateString(),
            ])->all();
        } elseif ($type === 'hubs') {
            $title = 'Support Organizations & Stock';
            $headers = ['ID', 'Organization', 'Type', 'Province', 'District', 'Status', 'Free Pads', 'Kits', 'Reusable', 'Phone'];
            $rows = CommunityServiceHub::orderBy('organization_name')->get()->map(fn ($h) => [
                $h->id, $h->organization_name, $h->hub_type, $h->province ?? '-', $h->district ?? '-',
                $h->verification_status, $h->free_pads_qty, $h->emergency_kits_qty,
                $h->current_reusable_pads_stock, $h->contact_phone ?? '-',
            ])->all();
        } elseif ($type === 'learning') {
            $title = 'Learning Content & Courses';
            $headers = ['ID', 'Title', 'Course', 'Format', 'Status', 'Mins', 'Featured', 'Created'];
            $rows = EducationalResource::orderByDesc('id')->get()->map(fn ($r) => [
                $r->id, $r->title, $r->course_title ?? '-', $r->format, $r->review_status,
                $r->read_time_minutes, $r->is_featured ? 'Yes' : 'No',
                optional($r->created_at)->toDateString(),
            ])->all();
        } else {
            $title = 'Report Desk & Support Tickets';
            $headers = ['Ticket #', 'Subject', 'Priority', 'Status', 'Channel', 'Created'];
            $rows = SupportTicket::orderByDesc('id')->get()->map(fn ($t) => [
                $t->ticket_number, $t->subject, $t->priority, $t->status,
                $t->channel, optional($t->created_at)->toDateString(),
            ])->all();
        }

        return $exporter->export($title, $type, $headers, $rows, $format);
    }

    public function storeHouseRule(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'category' => 'required|in:app,community,distribution,report_desk',
            'title' => 'required|string|max:180',
            'body' => 'required|string|max:3000',
            'is_active' => 'nullable|boolean',
        ]);

        HouseRule::create([
            'category' => $validated['category'],
            'title' => $validated['title'],
            'body' => $validated['body'],
            'is_active' => $validated['is_active'] ?? true,
            'updated_by' => $request->user()->id,
        ]);

        return back()->with('success', 'House rule added.');
    }

    public function updateHouseRule(Request $request, HouseRule $rule): RedirectResponse
    {
        $validated = $request->validate([
            'category' => 'sometimes|in:app,community,distribution,report_desk',
            'title' => 'sometimes|string|max:180',
            'body' => 'sometimes|string|max:3000',
            'is_active' => 'sometimes|boolean',
        ]);

        $rule->update([
            ...$validated,
            'updated_by' => $request->user()->id,
        ]);

        return back()->with('success', 'House rule updated.');
    }

    public function destroyHouseRule(HouseRule $rule): RedirectResponse
    {
        $rule->delete();

        return back()->with('success', 'House rule removed.');
    }

    public function storeDocument(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:200',
            'category' => 'required|in:sop,safeguarding,partnership,legal,other',
            'description' => 'nullable|string|max:1000',
            'file' => 'required|file|mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,txt,png,jpg,jpeg|max:15360',
        ]);

        $file = $request->file('file');
        $path = $file->store('admin-documents', 'public');

        AdminDocument::create([
            'title' => $validated['title'],
            'category' => $validated['category'],
            'description' => $validated['description'] ?? null,
            'file_path' => $path,
            'file_name' => $file->getClientOriginalName(),
            'file_size' => $file->getSize(),
            'uploaded_by' => $request->user()->id,
        ]);

        return back()->with('success', 'Document uploaded.');
    }

    public function destroyDocument(AdminDocument $document): RedirectResponse
    {
        if ($document->file_path) {
            Storage::disk('public')->delete($document->file_path);
        }
        $document->delete();

        return back()->with('success', 'Document removed.');
    }
}
