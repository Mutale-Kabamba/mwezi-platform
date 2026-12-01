<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use App\Models\CommunityTopic;
use App\Models\CommunityPost;
use App\Models\CommunityComment;
use App\Models\CommunityReaction;

class CommunityController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if ($user && !$user->tierPolicy()['can_access_community']) {
            return redirect()->route('dashboard')
                ->with('info', 'Community forums are disabled for Early Adolescent (10–13) accounts for child safeguarding.');
        }

        CommunityTopic::ensureDefaults();

        $selectedTopicSlug = $request->query('topic');
        $topics = CommunityTopic::orderBy('sort_order')->get();

        $query = CommunityPost::where('moderation_status', 'approved')
            ->with(['topic', 'user:id,name,role', 'comments' => function ($q) {
                $q->where('moderation_status', 'approved')
                  ->with('user:id,name,role')
                  ->latest();
            }, 'reactions']);

        if ($selectedTopicSlug) {
            $query->whereHas('topic', function ($q) use ($selectedTopicSlug) {
                $q->where('slug', $selectedTopicSlug);
            });
        }

        $posts = $query->latest()->get();

        return Inertia::render('Community/Index', [
            'topics' => $topics,
            'posts' => $posts,
            'selectedTopicSlug' => $selectedTopicSlug,
        ]);
    }

    public function storePost(Request $request)
    {
        $validated = $request->validate([
            'topic_id' => 'required|exists:community_topics,id',
            'title' => 'required|string|max:150',
            'body' => 'required|string|max:2000',
            'is_anonymous' => 'nullable|boolean',
            'audience_scope' => 'nullable|in:girls_only,trusted_support_circle,open_community',
            'media' => 'nullable|file|mimes:jpg,jpeg,png,webp,gif,mp4,webm,mov|max:25600',
        ]);

        $user = $request->user();
        if ($user && !$user->tierPolicy()['can_post_community']) {
            abort(403, 'Community forum posting is restricted for this account tier.');
        }

        CommunityTopic::findOrFail($validated['topic_id']);

        $mediaPath = null;
        $mediaType = null;
        $mediaUrl = null;
        if ($request->hasFile('media')) {
            $file = $request->file('media');
            $mediaPath = $file->store('community-media', 'local');
            $ext = strtolower($file->getClientOriginalExtension());
            $mediaType = in_array($ext, ['mp4', 'webm', 'mov'], true) ? 'video' : 'image';
            $mediaUrl = '/community/media/' . basename($mediaPath);
        }

        CommunityPost::create([
            'topic_id' => $validated['topic_id'],
            'user_id' => $user->id,
            'title' => $validated['title'],
            'body' => $validated['body'],
            'media_path' => $mediaPath,
            'media_type' => $mediaType,
            'media_url' => $mediaUrl,
            'is_anonymous' => true,
            'audience_scope' => $validated['audience_scope'] ?? 'open_community',
            'moderation_status' => 'approved',
        ]);

        return back()->with('success', 'Your anonymous post has been published to the community.');
    }

    public function storeComment(Request $request, CommunityPost $post)
    {
        $validated = $request->validate([
            'body' => 'required|string|max:1000',
            'is_anonymous' => 'nullable|boolean',
        ]);

        $user = $request->user();
        if ($user && !$user->tierPolicy()['can_post_community']) {
            abort(403, 'Community forum commenting is restricted for this account tier.');
        }

        CommunityComment::create([
            'post_id' => $post->id,
            'user_id' => $user->id,
            'body' => $validated['body'],
            'is_anonymous' => true,
            'moderation_status' => 'approved',
        ]);

        $post->increment('comments_count');

        return back()->with('success', 'Anonymous reply posted.');
    }

    public function streamMedia(string $filename)
    {
        if (!preg_match('/^[A-Za-z0-9._-]+$/', $filename)) {
            abort(404);
        }

        $relativePath = 'community-media/' . $filename;
        if (!Storage::disk('local')->exists($relativePath)) {
            abort(404, 'Media file not found.');
        }

        return response()->file(Storage::disk('local')->path($relativePath));
    }

    public function react(Request $request, CommunityPost $post)
    {
        $user = $request->user();
        if ($user && !$user->tierPolicy()['can_access_community']) {
            abort(403, 'Community reactions are restricted for this account tier.');
        }
        $reactionType = $request->input('reaction_type', 'heart');

        $existing = CommunityReaction::where('user_id', $user->id)
            ->where('post_id', $post->id)
            ->first();

        if ($existing) {
            $existing->delete();
            $post->decrement('likes_count');
        } else {
            CommunityReaction::create([
                'user_id' => $user->id,
                'post_id' => $post->id,
                'reaction_type' => $reactionType,
            ]);
            $post->increment('likes_count');
        }

        return back();
    }

    /**
     * Update author's community post.
     */
    public function updatePost(Request $request, CommunityPost $post)
    {
        $user = $request->user();
        if ($post->user_id !== $user->id && $user->role !== 'admin') {
            abort(403, 'Unauthorized.');
        }

        $validated = $request->validate([
            'title' => 'required|string|max:150',
            'body' => 'required|string|max:2000',
            'is_anonymous' => 'nullable|boolean',
        ]);

        $post->update($validated);

        return back()->with('success', 'Post updated successfully.');
    }

    /**
     * Delete author's community post.
     */
    public function destroyPost(Request $request, CommunityPost $post)
    {
        $user = $request->user();
        if ($post->user_id !== $user->id && $user->role !== 'admin') {
            abort(403, 'Unauthorized.');
        }

        if ($post->media_path && Storage::disk('local')->exists($post->media_path)) {
            Storage::disk('local')->delete($post->media_path);
        }
        $post->comments()->delete();
        $post->reactions()->delete();
        $post->delete();

        return back()->with('success', 'Post deleted.');
    }

    /**
     * Update author's comment.
     */
    public function updateComment(Request $request, CommunityComment $comment)
    {
        $user = $request->user();
        if ($comment->user_id !== $user->id && $user->role !== 'admin') {
            abort(403, 'Unauthorized.');
        }

        $validated = $request->validate([
            'body' => 'required|string|max:1000',
            'is_anonymous' => 'nullable|boolean',
        ]);

        $comment->update($validated);

        return back()->with('success', 'Reply updated successfully.');
    }

    /**
     * Delete author's comment.
     */
    public function destroyComment(Request $request, CommunityComment $comment)
    {
        $user = $request->user();
        if ($comment->user_id !== $user->id && $user->role !== 'admin') {
            abort(403, 'Unauthorized.');
        }

        $post = $comment->post;
        $comment->delete();
        if ($post && $post->comments_count > 0) {
            $post->decrement('comments_count');
        }

        return back()->with('success', 'Reply deleted.');
    }
}

