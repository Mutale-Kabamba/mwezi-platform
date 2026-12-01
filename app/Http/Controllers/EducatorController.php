<?php

namespace App\Http\Controllers;

use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\EducationalResourceAttachment;
use App\Models\MythAndFact;
use App\Services\EStudioImportService;
use App\Services\EStudioMediaService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class EducatorController extends Controller
{
    public function studio(Request $request): Response
    {
        EducationalCategory::ensureDefaults();

        $user = $request->user();
        $isApproved = $user->isApprovedEducator();

        $resources = $isApproved
            ? EducationalResource::where('author_id', $user->id)
                ->with(['category', 'attachments', 'reviewer:id,name'])
                ->latest()
                ->get()
            : collect();

        return Inertia::render('Educator/Studio', [
            'educatorStatus' => $isApproved ? 'approved' : ($user->educator_status ?? 'none'),
            'educatorBio' => $user->educator_bio,
            'resources' => $resources,
            'categories' => EducationalCategory::orderBy('sort_order')->get(),
            'mythsCount' => MythAndFact::count(),
            'estudioSummary' => session('estudio_summary'),
        ]);
    }

    public function storeEStudioItem(Request $request)
    {
        $user = $request->user();
        if (!$user->isApprovedEducator()) {
            abort(403, 'Approved educator access is required to use E-Studio.');
        }

        $isAdmin = $user->role === 'admin';
        $reviewStatus = $isAdmin ? 'approved' : 'pending_medical_review';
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

            return back()->with('success', 'Myth Buster created in E-Studio!');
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
                'reviewed_by_health_pro_id' => $isAdmin ? $user->id : null,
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

            return back()->with('success', $isAdmin ? 'Interactive quiz published!' : 'Interactive quiz submitted for review!');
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

        $courseTitle = !empty($validated['course_title']) ? trim($validated['course_title']) : null;
        $courseGroupSlug = $this->resolveOrCreateCourseGroupSlug($courseTitle);

        $resource = EducationalResource::create([
            'category_id' => $validated['category_id'],
            'author_id' => $user->id,
            'reviewed_by_health_pro_id' => $isAdmin ? $user->id : null,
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
            'is_featured' => $isAdmin ? (bool) ($validated['is_featured'] ?? false) : false,
            'offline_cacheable' => true,
        ]);

        if ($request->hasFile('attachments')) {
            $media->storeAttachments($resource, $request->file('attachments'), $user->id);
        }

        return back()->with('success', $isAdmin ? "Course '{$resource->title}' published in E-Studio!" : "Course '{$resource->title}' submitted for Admin / Clinician review!");
    }

    public function smartUploadEStudio(Request $request, EStudioImportService $importer)
    {
        $user = $request->user();
        if (!$user->isApprovedEducator()) {
            abort(403, 'Approved educator access is required for Smart Upload.');
        }

        $validated = $request->validate([
            'file' => 'required|file|max:15360',
            'category_id' => 'required|exists:educational_categories,id',
            'course_title' => 'nullable|string|max:200',
            'is_featured' => 'nullable|boolean',
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());
        if (!in_array($ext, ['json', 'csv', 'xlsx', 'txt'], true)) {
            return back()->withErrors([
                'file' => 'Please upload a valid Excel (.xlsx), CSV (.csv), or JSON (.json) file.',
            ]);
        }

        $isAdmin = $user->role === 'admin';

        try {
            $summary = $importer->unpackAndPublish(
                $file,
                $user,
                (int) $validated['category_id'],
                $validated['course_title'] ?? null,
                $isAdmin ? (bool) ($validated['is_featured'] ?? false) : false,
                $isAdmin ? 'approved' : 'pending_medical_review'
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

        $suffix = $isAdmin ? 'and published to Learn Hub!' : 'and queued for review!';
        $msg = empty($parts)
            ? 'File processed, but no recognized course, quiz, or myth rows were found.'
            : 'Smart Upload unpacked ' . implode(', ', $parts) . ' ' . $suffix;

        return back()->with([
            'success' => $msg,
            'estudio_summary' => $summary,
        ]);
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

    public function apply(Request $request)
    {
        $user = $request->user();

        if ($user->isApprovedEducator()) {
            return back()->with('info', 'You already have approved educator access.');
        }

        $validated = $request->validate([
            'educator_bio' => 'required|string|min:15|max:1000',
        ]);

        $user->update([
            'educator_status' => 'pending',
            'educator_bio' => $validated['educator_bio'],
            'educator_applied_at' => now(),
        ]);

        return back()->with('success', 'Educator application submitted! An Admin or verified Clinician will review it shortly.');
    }

    public function storeResource(Request $request)
    {
        $user = $request->user();
        if (!$user->isApprovedEducator()) {
            abort(403, 'Approved educator access is required to create learning materials.');
        }

        $validated = $request->validate([
            'category_id' => 'required|exists:educational_categories,id',
            'title' => 'required|string|max:200',
            'summary' => 'required|string|max:500',
            'body_content' => 'required|string',
            'format' => 'required|in:article,checklist,infographic,audio_guide,video',
            'video_url' => 'required_if:format,video|nullable|url|max:500',
            'thumbnail_url' => 'nullable|url|max:500',
            'read_time_minutes' => 'nullable|integer|min:1|max:180',
            'quiz_questions' => 'nullable|array',
            'quiz_questions.*.question' => 'required|string|max:500',
            'quiz_questions.*.options' => 'required|array|min:2|max:6',
            'quiz_questions.*.options.*' => 'required|string|max:250',
            'quiz_questions.*.correct_index' => 'required|integer|min:0',
            'quiz_questions.*.explanation' => 'nullable|string|max:500',
            'attachments' => 'nullable|array',
            'attachments.*' => 'file|mimes:pdf,doc,docx,ppt,pptx,xls,xlsx,csv,txt,odt,ods,odp,png,jpg,jpeg,webp,mp3,wav,m4a|max:20480',
        ]);

        $resource = EducationalResource::create([
            'category_id' => $validated['category_id'],
            'author_id' => $user->id,
            'title' => $validated['title'],
            'slug' => Str::slug($validated['title']) . '-' . rand(100, 999),
            'summary' => $validated['summary'],
            'body_content' => $validated['body_content'],
            'format' => $validated['format'],
            'video_url' => $validated['format'] === 'video' ? ($validated['video_url'] ?? null) : null,
            'thumbnail_url' => $validated['thumbnail_url'] ?? null,
            'quiz_questions' => $validated['quiz_questions'] ?? null,
            'read_time_minutes' => $validated['read_time_minutes'] ?? 4,
            'review_status' => 'pending_medical_review',
        ]);

        if ($request->hasFile('attachments')) {
            foreach ($request->file('attachments') as $file) {
                $path = $file->store('lesson-materials', 'local');
                $resource->attachments()->create([
                    'uploaded_by' => $user->id,
                    'title' => pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME),
                    'original_name' => $file->getClientOriginalName(),
                    'file_path' => $path,
                    'file_extension' => strtolower($file->getClientOriginalExtension()),
                    'mime_type' => $file->getClientMimeType(),
                    'file_size' => $file->getSize(),
                ]);
            }
        }

        return back()->with('success', 'Learning material created and sent for Admin / Clinician approval before publishing.');
    }

    public function updateResource(Request $request, EducationalResource $resource)
    {
        $user = $request->user();
        if (!$user->isApprovedEducator() || ($resource->author_id !== $user->id && $user->role !== 'admin')) {
            abort(403);
        }

        $validated = $request->validate([
            'category_id' => 'required|exists:educational_categories,id',
            'title' => 'required|string|max:200',
            'summary' => 'required|string|max:500',
            'body_content' => 'required|string',
            'format' => 'required|in:article,checklist,infographic,audio_guide,video',
            'video_url' => 'required_if:format,video|nullable|url|max:500',
            'thumbnail_url' => 'nullable|url|max:500',
            'read_time_minutes' => 'nullable|integer|min:1|max:180',
            'quiz_questions' => 'nullable|array',
            'quiz_questions.*.question' => 'required|string|max:500',
            'quiz_questions.*.options' => 'required|array|min:2|max:6',
            'quiz_questions.*.options.*' => 'required|string|max:250',
            'quiz_questions.*.correct_index' => 'required|integer|min:0',
            'quiz_questions.*.explanation' => 'nullable|string|max:500',
        ]);

        $resource->update([
            ...$validated,
            'video_url' => $validated['format'] === 'video' ? ($validated['video_url'] ?? null) : null,
            'review_status' => $user->role === 'admin' ? $resource->review_status : 'pending_medical_review',
        ]);

        return back()->with('success', 'Learning material updated and queued for approval.');
    }

    public function destroyResource(Request $request, EducationalResource $resource)
    {
        $user = $request->user();
        if (!$user->isApprovedEducator() || ($resource->author_id !== $user->id && $user->role !== 'admin')) {
            abort(403);
        }

        foreach ($resource->attachments as $attachment) {
            Storage::disk('local')->delete($attachment->file_path);
        }
        $resource->delete();

        return back()->with('success', 'Learning material deleted.');
    }

    public function storeAttachment(Request $request, EducationalResource $resource)
    {
        $user = $request->user();
        if (!$user->isApprovedEducator() || ($resource->author_id !== $user->id && $user->role !== 'admin')) {
            abort(403);
        }

        $validated = $request->validate([
            'title' => 'nullable|string|max:200',
            'file' => 'required|file|mimes:pdf,doc,docx,ppt,pptx,xls,xlsx,csv,txt,odt,ods,odp,png,jpg,jpeg,webp,mp3,wav,m4a|max:20480',
        ]);

        $file = $request->file('file');
        $path = $file->store('lesson-materials', 'local');

        $resource->attachments()->create([
            'uploaded_by' => $user->id,
            'title' => $validated['title'] ?: pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME),
            'original_name' => $file->getClientOriginalName(),
            'file_path' => $path,
            'file_extension' => strtolower($file->getClientOriginalExtension()),
            'mime_type' => $file->getClientMimeType(),
            'file_size' => $file->getSize(),
        ]);

        return back()->with('success', 'Document material attached.');
    }

    public function destroyAttachment(Request $request, EducationalResourceAttachment $attachment)
    {
        $user = $request->user();
        $resource = $attachment->resource;
        if (!$user->isApprovedEducator() || !$resource || ($resource->author_id !== $user->id && $user->role !== 'admin')) {
            abort(403);
        }

        Storage::disk('local')->delete($attachment->file_path);
        $attachment->delete();

        return back()->with('success', 'Document material removed.');
    }
}
