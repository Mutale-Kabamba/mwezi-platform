<?php

namespace App\Http\Controllers;

use App\Models\AdminDocument;
use App\Models\CommunityServiceHub;
use App\Models\Donation;
use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\EducationalResourceAttachment;
use App\Models\HouseRule;
use App\Models\MeImpactEvent;
use App\Models\MythAndFact;
use App\Models\PartnerCommunication;
use App\Models\PartnerMou;
use App\Models\ProductAndEmergencyRequest;
use App\Models\SponsorshipCampaign;
use App\Models\SupportTicket;
use App\Models\User;
use App\Models\UserLearningProgress;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminPortalController extends Controller
{
    /**
     * 1. HOME -> OVERVIEW (KPIs, Campaigns Setup, Donations Tracking)
     */
    public function overview(Request $request): Response
    {
        $pendingHealthCount = User::where('role', 'health_reviewer')
            ->where('hpcz_verification_status', '!=', 'verified')
            ->count();
        $pendingHubsCount = CommunityServiceHub::where('verification_status', 'pending')->count();
        $pendingCoursesCount = EducationalResource::where('review_status', 'pending_medical_review')->count();
        $pendingEducatorsCount = User::where('educator_status', 'pending')->count();

        $totalRequests = ProductAndEmergencyRequest::count();
        $fulfilledRequests = ProductAndEmergencyRequest::where('status', 'fulfilled')->count();

        $kpis = [
            'primary_girls' => User::where('role', 'primary_user')->count(),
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
            'payment_reference' => 'MWZ-ADM-' . strtoupper(Str::random(8)),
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

        return Inertia::render('Portal/Admin/Partners', [
            'hubs' => $hubs,
            'mous' => $mous,
            'communications' => $communications,
        ]);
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
            ->latest()
            ->get([
                'id', 'name', 'email', 'phone', 'clinical_specialty',
                'hpcz_registration_number', 'hpcz_verification_status',
                'hpcz_verified_at', 'province', 'district', 'created_at',
            ]);

        $hubs = CommunityServiceHub::with('manager:id,name,email,phone')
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

        $categories = EducationalCategory::orderBy('sort_order')->get(['id', 'name', 'slug']);

        return Inertia::render('Portal/Admin/Review', [
            'healthPersonnel' => $healthPersonnel,
            'hubs' => $hubs,
            'educatorApplications' => $educatorApplications,
            'pendingArticles' => $pendingArticles,
            'approvedArticles' => $approvedArticles,
            'categories' => $categories,
        ]);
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
            'slug' => Str::slug($validated['title']) . '-' . strtolower(Str::random(4)),
            'summary' => $validated['summary'],
            'body_content' => $validated['body_content'],
            'video_url' => $validated['video_url'] ?? null,
            'read_time_minutes' => $validated['read_time_minutes'] ?? 5,
            'is_featured' => (bool) ($validated['is_featured'] ?? false),
            'offline_cacheable' => true,
        ]);

        if ($request->hasFile('attachments')) {
            foreach ($request->file('attachments') as $file) {
                $path = $file->store('learning-materials', 'public');
                EducationalResourceAttachment::create([
                    'resource_id' => $resource->id,
                    'title' => pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME),
                    'file_name' => $file->getClientOriginalName(),
                    'file_path' => $path,
                    'mime_type' => $file->getMimeType(),
                    'file_size' => $file->getSize(),
                ]);
            }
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

        $houseRules = HouseRule::orderBy('category')->orderBy('sort_order')->latest()->get();
        $documents = AdminDocument::with('uploader:id,name')->latest()->get();

        return Inertia::render('Portal/Admin/Reports', [
            'summary' => $summary,
            'houseRules' => $houseRules,
            'documents' => $documents,
        ]);
    }

    /**
     * Stream CSV report download
     */
    public function exportReport(string $type): StreamedResponse
    {
        $filename = "mwezi-{$type}-report-" . now()->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($type) {
            $out = fopen('php://output', 'w');

            if ($type === 'users') {
                fputcsv($out, ['ID', 'Name', 'Role', 'Province', 'District', 'Language', 'Verified/HPCZ', 'Joined']);
                User::orderBy('id')->chunk(200, function ($rows) use ($out) {
                    foreach ($rows as $u) {
                        fputcsv($out, [
                            $u->id, $u->name, $u->role, $u->province, $u->district,
                            $u->preferred_language, $u->hpcz_verification_status ?? '-',
                            optional($u->created_at)->toDateString(),
                        ]);
                    }
                });
            } elseif ($type === 'donations') {
                fputcsv($out, ['Reference', 'Category', 'Donor', 'Amount (ZMW)', 'Item', 'Qty', 'Unit', 'Girls Supported', 'Status', 'Date']);
                Donation::orderByDesc('id')->chunk(200, function ($rows) use ($out) {
                    foreach ($rows as $d) {
                        fputcsv($out, [
                            $d->payment_reference, $d->resource_category ?? 'money', $d->donor_name,
                            $d->amount_zmw, $d->item_description, $d->quantity, $d->unit,
                            $d->girls_supported_count, $d->payment_status, optional($d->created_at)->toDateString(),
                        ]);
                    }
                });
            } elseif ($type === 'hubs') {
                fputcsv($out, ['ID', 'Organization', 'Type', 'Province', 'District', 'Status', 'Free Pads', 'Emergency Kits', 'Reusable Pads', 'Coordinator Phone', 'Coordinator Email']);
                CommunityServiceHub::orderBy('organization_name')->chunk(200, function ($rows) use ($out) {
                    foreach ($rows as $h) {
                        fputcsv($out, [
                            $h->id, $h->organization_name, $h->hub_type, $h->province, $h->district,
                            $h->verification_status, $h->free_pads_qty, $h->emergency_kits_qty,
                            $h->current_reusable_pads_stock, $h->contact_phone, $h->coordinator_email,
                        ]);
                    }
                });
            } elseif ($type === 'learning') {
                fputcsv($out, ['ID', 'Title', 'Format', 'Status', 'Read Time (min)', 'Featured', 'Created']);
                EducationalResource::orderByDesc('id')->chunk(200, function ($rows) use ($out) {
                    foreach ($rows as $r) {
                        fputcsv($out, [
                            $r->id, $r->title, $r->format, $r->review_status,
                            $r->read_time_minutes, $r->is_featured ? 'Yes' : 'No',
                            optional($r->created_at)->toDateString(),
                        ]);
                    }
                });
            } else {
                fputcsv($out, ['Ticket #', 'Subject', 'Priority', 'Status', 'Channel', 'Created']);
                SupportTicket::orderByDesc('id')->chunk(200, function ($rows) use ($out) {
                    foreach ($rows as $t) {
                        fputcsv($out, [
                            $t->ticket_number, $t->subject, $t->priority, $t->status,
                            $t->channel, optional($t->created_at)->toDateString(),
                        ]);
                    }
                });
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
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
