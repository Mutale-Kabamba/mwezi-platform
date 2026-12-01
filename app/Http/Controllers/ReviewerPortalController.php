<?php

namespace App\Http\Controllers;

use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\HealthReferral;
use App\Models\LunaKnowledgeChunk;
use App\Models\MythAndFact;
use App\Models\User;
use App\Models\UserDocument;
use App\Services\EStudioImportService;
use App\Services\EStudioMediaService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReviewerPortalController extends Controller
{
    /**
     * 1. HOME -> SPECIALIST OVERVIEW (or Credential Verification Dossier if unapproved)
     */
    public function overview(Request $request): Response
    {
        $user = $request->user();
        $grantedPermissions = $user->effectivePortalPermissions();
        $canReview = $user->hasPortalPermission('review_approve_content');
        $canCare = $user->hasPortalPermission('manage_clinical_care');

        $pendingArticles = $canReview
            ? EducationalResource::where('review_status', 'pending_medical_review')
                ->with(['category:id,name', 'author:id,name'])
                ->latest()
                ->take(4)
                ->get()
            : collect();

        $urgentReferrals = $canCare
            ? HealthReferral::where('status', '!=', 'completed')
                ->with(['user:id,name,phone', 'hub:id,organization_name,district'])
                ->orderByRaw("CASE WHEN referral_reason_category = 'clinical_escalation_severe_symptoms' THEN 0 ELSE 1 END")
                ->latest()
                ->take(4)
                ->get()
                ->map(fn ($r) => $this->serializeReferral($r))
            : collect();

        $documents = $user->documents()
            ->latest()
            ->get(['id', 'title', 'document_type', 'file_name', 'mime_type', 'file_size', 'created_at']);

        $kpis = [
            'pending_courses' => EducationalResource::where('review_status', 'pending_medical_review')->count(),
            'open_referrals' => HealthReferral::where('status', '!=', 'completed')->count(),
            'verified_myths' => MythAndFact::count(),
            'approved_courses' => EducationalResource::where('review_status', 'approved')->count(),
            'pending_educators' => User::where('educator_status', 'pending')->count(),
        ];

        return Inertia::render('Portal/Reviewer/Overview', [
            'kpis' => $kpis,
            'pendingArticles' => $pendingArticles,
            'urgentReferrals' => $urgentReferrals,
            'documents' => $documents,
            'grantedPermissions' => $grantedPermissions,
        ]);
    }

    /**
     * Upload a private credential document (CV, practicing license, certificate, reference, ID)
     */
    public function storeCredentialDocument(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'document_type' => 'required|in:cv,license,certificate,reference,id_doc,other',
            'title' => 'nullable|string|max:150',
            'file' => 'required|file|mimes:pdf,doc,docx,jpg,jpeg,png|max:10240',
        ]);

        $file = $request->file('file');
        $path = $file->store("credentials/user-{$user->id}", 'local');

        $typeLabels = [
            'cv' => 'Curriculum Vitae (CV)',
            'license' => 'Practicing License',
            'certificate' => 'Qualification Certificate',
            'reference' => 'Reference / Endorsement Letter',
            'id_doc' => 'Identity Document',
            'other' => 'Supporting Document',
        ];

        $user->documents()->create([
            'title' => trim((string) ($validated['title'] ?? '')) ?: ($typeLabels[$validated['document_type']] ?? 'Document'),
            'document_type' => $validated['document_type'],
            'file_name' => $file->getClientOriginalName(),
            'file_path' => $path,
            'storage_disk' => 'local',
            'mime_type' => $file->getClientMimeType(),
            'file_size' => $file->getSize(),
        ]);

        return back()->with('success', 'Document uploaded privately for Admin review.');
    }

    public function destroyCredentialDocument(Request $request, UserDocument $document): RedirectResponse
    {
        $user = $request->user();
        if ($document->user_id !== $user->id && $user->role !== 'admin') {
            abort(403, 'Unauthorized.');
        }

        $disk = $document->storage_disk ?: 'local';
        if ($document->file_path && Storage::disk($disk)->exists($document->file_path)) {
            Storage::disk($disk)->delete($document->file_path);
        }

        $document->delete();

        return back()->with('success', 'Document removed.');
    }

    public function submitCredentials(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'primary_track' => 'required|in:clinician_midwife,educator,counselor,peer_coach,researcher,activist',
            'professional_tracks' => 'nullable|array|max:6',
            'professional_tracks.*' => 'string|in:clinician_midwife,educator,counselor,peer_coach,researcher,activist',
            'clinical_specialty' => 'nullable|string|max:120',
            'hpcz_registration_number' => 'nullable|string|max:50',
            'bio' => 'nullable|string|max:1000',
        ]);

        $hasCv = $user->documents()->where('document_type', 'cv')->exists();
        if (!$hasCv) {
            return back()->withErrors([
                'cv' => 'Please upload your CV / Resume before submitting for Admin verification.',
            ]);
        }

        $tracks = array_values(array_unique(array_merge(
            [$validated['primary_track']],
            $validated['professional_tracks'] ?? []
        )));

        $user->update([
            'primary_track' => $validated['primary_track'],
            'professional_tracks' => $tracks,
            'clinical_specialty' => $validated['clinical_specialty'] ?? $user->clinical_specialty,
            'hpcz_registration_number' => $validated['hpcz_registration_number'] ?? $user->hpcz_registration_number,
            'bio' => $validated['bio'] ?? $user->bio,
            'credential_verification_status' => 'submitted',
            'credential_submitted_at' => now(),
        ]);

        return back()->with('success', 'Your CV & credentials have been submitted for Admin review.');
    }

    public function downloadCredentialDocument(Request $request, UserDocument $document): StreamedResponse
    {
        $user = $request->user();
        if ($document->user_id !== $user->id && $user->role !== 'admin') {
            abort(403, 'You do not have permission to view this credential document.');
        }

        $disk = $document->storage_disk ?: 'local';
        if (!$document->file_path || !Storage::disk($disk)->exists($document->file_path)) {
            abort(404, 'Credential file not found.');
        }

        return Storage::disk($disk)->download($document->file_path, $document->file_name);
    }

    /**
     * 2. REVIEW QUEUE (Courses, Educators, Approved Translations)
     */
    public function queue(Request $request): Response
    {
        if (!$request->user()->hasPortalPermission('review_approve_content')) {
            abort(403, 'Your account does not have Review & Approve access yet.');
        }

        $pendingArticles = EducationalResource::where('review_status', 'pending_medical_review')
            ->with(['category:id,name', 'author:id,name', 'attachments'])
            ->latest()
            ->get();

        $approvedArticles = EducationalResource::where('review_status', 'approved')
            ->with(['category:id,name', 'author:id,name', 'translations'])
            ->latest()
            ->take(25)
            ->get();

        $educatorApplications = User::whereIn('educator_status', ['pending', 'approved'])
            ->latest('educator_applied_at')
            ->get(['id', 'name', 'email', 'role', 'educator_status', 'educator_bio', 'educator_applied_at']);

        return Inertia::render('Portal/Reviewer/Queue', [
            'pendingArticles' => $pendingArticles,
            'approvedArticles' => $approvedArticles,
            'educatorApplications' => $educatorApplications,
        ]);
    }

    /**
     * 3. CARE (Clinical Referral Vouchers & Triage Escalations)
     */
    public function care(Request $request): Response
    {
        if (!$request->user()->hasPortalPermission('manage_clinical_care')) {
            abort(403, 'Your account does not have Clinical Care access yet.');
        }

        $referrals = HealthReferral::with(['user:id,name,phone', 'hub:id,organization_name,district,province'])
            ->orderByRaw("CASE WHEN status = 'completed' THEN 1 ELSE 0 END")
            ->latest()
            ->get()
            ->map(fn ($r) => $this->serializeReferral($r));

        return Inertia::render('Portal/Reviewer/Care', [
            'referrals' => $referrals,
        ]);
    }

    /**
     * 4. E-STUDIO & LUNA AI KNOWLEDGE CHUNKS
     */
    public function estudio(Request $request): Response
    {
        $user = $request->user();
        if (!$user->hasPortalPermission('create_courses') && !$user->hasPortalPermission('manage_luna_knowledge')) {
            abort(403, 'Your account does not have E-Studio or Luna Knowledge access yet.');
        }

        EducationalCategory::ensureDefaults();

        $categories = EducationalCategory::orderBy('sort_order')->get(['id', 'name', 'slug']);
        $chunks = $user->hasPortalPermission('manage_luna_knowledge')
            ? LunaKnowledgeChunk::latest()->take(40)->get()
            : collect();

        return Inertia::render('Portal/Reviewer/EStudio', [
            'categories' => $categories,
            'lessonsCount' => EducationalResource::where('review_status', 'approved')->count(),
            'mythsCount' => MythAndFact::count(),
            'chunks' => $chunks,
            'canCreateCourses' => $user->hasPortalPermission('create_courses'),
            'canManageLuna' => $user->hasPortalPermission('manage_luna_knowledge'),
            'canAutoApprove' => $user->hasPortalPermission('review_approve_content'),
            'estudioSummary' => session('estudio_summary'),
        ]);
    }

    public function storeEStudioItem(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (!$user->hasPortalPermission('create_courses')) {
            abort(403, 'You do not have Course Creation access.');
        }

        $canAutoApprove = $user->hasPortalPermission('review_approve_content');
        $reviewStatus = $canAutoApprove ? 'approved' : 'pending_medical_review';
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
                'verified_by_id' => $user->id,
            ]);

            return back()->with('success', 'Verified Myth Buster published to Learn Hub!');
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

            $courseTitle = !empty($validated['course_title']) ? trim($validated['course_title']) : null;
            $courseGroupSlug = $this->resolveOrCreateCourseGroupSlug($courseTitle);

            EducationalResource::create([
                'category_id' => $validated['category_id'],
                'author_id' => $user->id,
                'reviewed_by_health_pro_id' => $canAutoApprove ? $user->id : null,
                'review_status' => $reviewStatus,
                'format' => 'quiz',
                'title' => $validated['title'],
                'slug' => Str::slug($validated['title']) . '-' . strtolower(Str::random(4)),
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

            return back()->with('success', $canAutoApprove ? 'Clinical quiz published!' : 'Quiz submitted for HPCZ verification.');
        }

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

        $courseTitle = !empty($validated['course_title']) ? trim($validated['course_title']) : null;
        $courseGroupSlug = $this->resolveOrCreateCourseGroupSlug($courseTitle);

        $resource = EducationalResource::create([
            'category_id' => $validated['category_id'],
            'author_id' => $user->id,
            'reviewed_by_health_pro_id' => $canAutoApprove ? $user->id : null,
            'review_status' => $reviewStatus,
            'format' => $validated['format'],
            'title' => $validated['title'],
            'slug' => Str::slug($validated['title']) . '-' . strtolower(Str::random(4)),
            'course_group_slug' => $courseGroupSlug,
            'course_title' => $courseTitle,
            'module_order' => $courseGroupSlug ? ($validated['module_order'] ?? 1) : null,
            'summary' => $validated['summary'],
            'body_content' => trim((string) ($validated['body_content'] ?? '')) ?: $validated['summary'],
            'video_url' => $resolvedVideoUrl,
            'read_time_minutes' => $validated['read_time_minutes'] ?? 5,
            'is_featured' => false,
            'offline_cacheable' => true,
        ]);

        if ($request->hasFile('attachments')) {
            $media->storeAttachments($resource, $request->file('attachments'), $user->id);
        }

        return back()->with('success', $canAutoApprove ? 'Clinical learning material published!' : 'Material queued for verification.');
    }

    public function smartUploadEStudio(Request $request, EStudioImportService $importer): RedirectResponse
    {
        $user = $request->user();
        if (!$user->hasPortalPermission('create_courses')) {
            abort(403, 'You do not have Course Creation access.');
        }

        $canAutoApprove = $user->hasPortalPermission('review_approve_content');

        $validated = $request->validate([
            'file' => 'required|file|max:15360',
            'category_id' => 'required|exists:educational_categories,id',
            'course_title' => 'nullable|string|max:200',
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());
        if (!in_array($ext, ['json', 'csv', 'xlsx', 'txt'], true)) {
            return back()->withErrors(['file' => 'Please upload a valid Excel (.xlsx), CSV (.csv), or JSON (.json) file.']);
        }

        try {
            $summary = $importer->unpackAndPublish(
                $file,
                $user,
                (int) $validated['category_id'],
                $validated['course_title'] ?? null,
                false,
                $canAutoApprove ? 'approved' : 'pending_medical_review'
            );
        } catch (\Throwable $e) {
            return back()->withErrors(['file' => $e->getMessage()]);
        }

        return back()->with([
            'success' => $canAutoApprove
                ? 'Smart Upload unpacked and published to Learn Hub!'
                : 'Smart Upload unpacked and queued for review!',
            'estudio_summary' => $summary,
        ]);
    }

    protected function serializeReferral(HealthReferral $referral): array
    {
        return [
            'id' => $referral->id,
            'voucher_code' => 'MWZ-CLINIC-' . str_pad((string) $referral->id, 4, '0', STR_PAD_LEFT),
            'referral_reason_category' => $referral->referral_reason_category,
            'notes' => $referral->notes,
            'status' => $referral->status,
            'is_anonymous_voucher' => (bool) $referral->is_anonymous_voucher,
            'patient_name' => $referral->is_anonymous_voucher ? 'Anonymous Voucher' : ($referral->user?->name ?? 'Member'),
            'patient_phone' => $referral->is_anonymous_voucher ? null : $referral->user?->phone,
            'hub_name' => $referral->hub?->organization_name,
            'hub_location' => $referral->hub ? trim(($referral->hub->district ?? '') . ', ' . ($referral->hub->province ?? ''), ', ') : null,
            'created_at' => optional($referral->created_at)->diffForHumans(),
        ];
    }

    protected function resolveOrCreateCourseGroupSlug(?string $courseTitle): ?string
    {
        if (!$courseTitle) {
            return null;
        }
        $existing = EducationalResource::whereRaw('LOWER(course_title) = ?', [strtolower($courseTitle)])
            ->whereNotNull('course_group_slug')
            ->value('course_group_slug');

        return $existing ?: Str::slug($courseTitle) . '-' . strtolower(Str::random(4));
    }
}
