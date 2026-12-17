<?php

namespace App\Http\Controllers;

use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\EducationalResourceAttachment;
use App\Models\MeImpactEvent;
use App\Models\MythAndFact;
use App\Models\UserLearningProgress;
use App\Services\ParentEducationCatalog;
use App\Services\SponsorEducationCatalog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class LearnController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $selectedCategory = $request->query('category');
        $selectedPersona = $request->query('persona');
        $search = $request->query('search');
        $locale = $request->query('locale', $user?->preferred_language ?? 'en');

        $isTier1 = $user ? ($user->tierPolicy()['is_tier_1'] ?? false) : false;
        $parentPersona = $user ? ($user->tierPolicy()['parent_persona'] ?? null) : null;

        if ($user?->role === 'trusted_contact') {
            ParentEducationCatalog::ensureSeeded();
        } elseif ($user?->role === 'donor_sponsor') {
            SponsorEducationCatalog::ensureSeeded();
        }

        if (EducationalCategory::count() === 0) {
            EducationalCategory::ensureDefaults();
        }

        $categoriesQuery = EducationalCategory::withCount('resources')->orderBy('sort_order');
        if ($isTier1) {
            $categoriesQuery->whereNotIn('slug', ['srhr', 'contraception', 'stis', 'family-planning', 'reproductive-rights']);
        }
        $categories = $categoriesQuery->get();

        $query = EducationalResource::where('review_status', 'approved')
            ->with(['category', 'reviewer', 'translations' => function ($q) use ($locale) {
                $q->where('locale', $locale);
            }]);

        if ($isTier1) {
            $query->whereHas('category', function ($q) {
                $q->whereNotIn('slug', ['srhr', 'contraception', 'stis', 'family-planning', 'reproductive-rights']);
            })->where(function ($q) {
                $q->where('title', 'not like', '%contracept%')
                    ->where('title', 'not like', '%family planning%')
                    ->where('title', 'not like', '%STI%');
            })->where(function ($q) {
                $q->whereNull('audience_persona')
                    ->orWhereNotIn('audience_persona', ['mother_guardian', 'father_guardian']);
            });
        }

        if ($selectedPersona) {
            $query->where('audience_persona', $selectedPersona);
        } elseif ($user?->role === 'donor_sponsor') {
            $query->where(function ($q) {
                $q->where('audience_persona', 'donor_sponsor')
                    ->orWhereNull('audience_persona')
                    ->orWhereNotIn('audience_persona', ['mother_guardian', 'father_guardian']);
            })->orderByRaw("CASE WHEN audience_persona = 'donor_sponsor' THEN 0 ELSE 1 END");
        } elseif (! $user || $user->role === 'primary_user') {
            $query->where(function ($q) {
                $q->whereNull('audience_persona')
                    ->orWhereNotIn('audience_persona', ['mother_guardian', 'father_guardian', 'donor_sponsor']);
            });
        }

        if ($selectedCategory) {
            $query->whereHas('category', function ($q) use ($selectedCategory) {
                $q->where('slug', $selectedCategory);
            });
        }

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('summary', 'like', "%{$search}%")
                    ->orWhere('body_content', 'like', "%{$search}%");
            });
        }

        $resources = $query->orderBy('is_featured', 'desc')->latest()->get();

        // User learning bookmarks and progress map (empty for guest users)
        $userProgress = $user
            ? UserLearningProgress::where('user_id', $user->id)
                ->get()
                ->keyBy('resource_id')
            : collect([]);

        $mythsCount = MythAndFact::count();

        return Inertia::render('Learn/Index', [
            'categories' => $categories,
            'resources' => $resources,
            'userProgress' => $userProgress,
            'selectedCategory' => $selectedCategory,
            'selectedPersona' => $selectedPersona,
            'parentPersona' => $parentPersona,
            'search' => $search,
            'currentLocale' => $locale,
            'mythsCount' => $mythsCount,
        ]);
    }

    public function show(Request $request, string $slug): Response
    {
        $user = $request->user();
        $locale = $request->query('locale', $user?->preferred_language ?? 'en');

        $resource = EducationalResource::where('slug', $slug)
            ->where('review_status', 'approved')
            ->with(['category', 'author', 'reviewer', 'attachments', 'translations' => function ($q) use ($locale) {
                $q->where('locale', $locale);
            }])
            ->firstOrFail();

        $progress = $user
            ? UserLearningProgress::where('user_id', $user->id)
                ->where('resource_id', $resource->id)
                ->first()
            : null;

        // Linked Course Modules (if part of a multi-module course unpacked via E-Studio)
        $courseModules = $resource->course_group_slug
            ? EducationalResource::where('course_group_slug', $resource->course_group_slug)
                ->where('review_status', 'approved')
                ->orderBy('module_order')
                ->orderBy('id')
                ->get(['id', 'title', 'slug', 'format', 'module_order', 'read_time_minutes'])
            : collect([]);

        // Related articles
        $related = EducationalResource::where('category_id', $resource->category_id)
            ->where('id', '!=', $resource->id)
            ->where('review_status', 'approved')
            ->take(3)
            ->get();

        return Inertia::render('Learn/Show', [
            'resource' => $resource,
            'progress' => $progress,
            'courseModules' => $courseModules,
            'related' => $related,
            'currentLocale' => $locale,
        ]);
    }

    public function mythsFacts(Request $request): Response
    {
        $locale = $request->query('locale', 'en');
        $myths = MythAndFact::with(['category', 'verifiedBy'])
            ->where('locale', $locale)
            ->orWhere('locale', 'en')
            ->get();

        return Inertia::render('Learn/MythsFacts', [
            'myths' => $myths,
            'currentLocale' => $locale,
        ]);
    }

    public function updateProgress(Request $request)
    {
        $validated = $request->validate([
            'resource_id' => 'required|exists:educational_resources,id',
            'progress_percent' => 'required|integer|min:0|max:100',
            'quiz_score' => 'nullable|integer|min:0|max:100',
        ]);

        $user = $request->user();

        $progress = UserLearningProgress::updateOrCreate(
            [
                'user_id' => $user->id,
                'resource_id' => $validated['resource_id'],
            ],
            [
                'progress_percent' => $validated['progress_percent'],
                'quiz_score' => $validated['quiz_score'] ?? null,
                'completed_at' => ($validated['progress_percent'] >= 100) ? now() : null,
            ]
        );

        if ($validated['progress_percent'] >= 100) {
            MeImpactEvent::create([
                'event_type' => 'education_module_completed',
                'province' => 'Lusaka',
                'district' => 'Lusaka',
                'anonymized_cohort' => 'Youth-Learner',
                'metadata' => [
                    'resource_id' => $validated['resource_id'],
                    'quiz_score' => $validated['quiz_score'] ?? null,
                ],
                'created_at' => now(),
            ]);
        }

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['success' => true, 'progress' => $progress]);
        }

        return back()->with('success', 'Progress updated.');
    }

    public function toggleBookmark(Request $request)
    {
        $validated = $request->validate([
            'resource_id' => 'required|exists:educational_resources,id',
        ]);

        $user = $request->user();
        $progress = UserLearningProgress::firstOrCreate(
            [
                'user_id' => $user->id,
                'resource_id' => $validated['resource_id'],
            ],
            ['progress_percent' => 0]
        );

        $progress->bookmarked = ! $progress->bookmarked;
        $progress->save();

        return back()->with('success', $progress->bookmarked ? 'Bookmarked.' : 'Bookmark removed.');
    }

    /**
     * Reset learning progress and quiz scores for a guide.
     */
    public function destroyProgress(Request $request, EducationalResource $resource)
    {
        UserLearningProgress::where('user_id', $request->user()->id)
            ->where('resource_id', $resource->id)
            ->delete();

        return back()->with('success', 'Learning progress and quiz scores reset.');
    }

    /**
     * Download an attached document material for a lesson.
     */
    public function downloadAttachment(Request $request, EducationalResourceAttachment $attachment)
    {
        $user = $request->user();
        $resource = $attachment->resource;

        if (! $resource) {
            abort(404);
        }

        $canAccessUnapproved = $user && (
            in_array($user->role, ['admin', 'health_reviewer'], true)
            || $resource->author_id === $user->id
        );

        if ($resource->review_status !== 'approved' && ! $canAccessUnapproved) {
            abort(403);
        }

        if (! Storage::disk('local')->exists($attachment->file_path)) {
            abort(404, 'Material file not found.');
        }

        return Storage::disk('local')->download($attachment->file_path, $attachment->original_name);
    }

    /**
     * Stream an uploaded E-Studio lesson video file (supports HTTP Range seeking).
     */
    public function streamVideo(string $filename)
    {
        if (! preg_match('/^[A-Za-z0-9._-]+$/', $filename)) {
            abort(404);
        }

        $relativePath = 'lesson-videos/'.$filename;
        if (! Storage::disk('local')->exists($relativePath)) {
            abort(404, 'Video file not found.');
        }

        return response()->file(Storage::disk('local')->path($relativePath));
    }
}
