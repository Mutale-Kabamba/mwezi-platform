<?php

namespace App\Http\Controllers;

use App\Models\CommunityComment;
use App\Models\CommunityPost;
use App\Models\CommunityReaction;
use App\Models\CommunityTopic;
use App\Models\PushSubscription;
use App\Models\User;
use App\Services\PlatformGuardrailService;
use App\Services\WebPushService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;

class CommunityController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if ($user && ! $user->tierPolicy()['can_access_community']) {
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
        $houseRules = app(PlatformGuardrailService::class)
            ->getActiveRules(['community', 'app']);

        return Inertia::render('Community/Index', [
            'topics' => $topics,
            'posts' => $posts,
            'selectedTopicSlug' => $selectedTopicSlug,
            'houseRules' => $houseRules,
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
        if ($user && ! $user->tierPolicy()['can_post_community']) {
            abort(403, 'Community forum posting is restricted for this account tier.');
        }

        $topic = CommunityTopic::findOrFail($validated['topic_id']);

        $guardrail = app(PlatformGuardrailService::class)
            ->evaluateContent($validated['title']."\n".$validated['body'], 'community');
        if ($guardrail['status'] === 'blocked') {
            if ($request->expectsJson() && ! $request->header('X-Inertia')) {
                return response()->json(['message' => $guardrail['reason']], 422);
            }

            return back()->withErrors(['body' => $guardrail['reason']]);
        }

        $mediaPath = null;
        $mediaType = null;
        $mediaUrl = null;
        if ($request->hasFile('media')) {
            $file = $request->file('media');
            $mediaPath = $file->store('community-media', 'local');
            $ext = strtolower($file->getClientOriginalExtension());
            $mediaType = in_array($ext, ['mp4', 'webm', 'mov'], true) ? 'video' : 'image';
            $mediaUrl = '/community/media/'.basename($mediaPath);
        }

        $post = CommunityPost::create([
            'topic_id' => $validated['topic_id'],
            'user_id' => $user->id,
            'title' => $validated['title'],
            'body' => $validated['body'],
            'media_path' => $mediaPath,
            'media_type' => $mediaType,
            'media_url' => $mediaUrl,
            'is_anonymous' => true,
            'audience_scope' => $validated['audience_scope'] ?? 'open_community',
            'moderation_status' => $guardrail['status'] === 'flagged' ? 'flagged' : 'approved',
        ]);

        if ($post->moderation_status === 'approved') {
            $this->notifyCommunityNewPost($post, $topic, $user);
        }

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            $post->load(['topic', 'user:id,name,role', 'comments.user:id,name,role', 'reactions']);

            return response()->json(['success' => true, 'post' => $post]);
        }

        return back()->with('success', 'Your anonymous post has been published to the community.');
    }

    public function storeComment(Request $request, CommunityPost $post)
    {
        $validated = $request->validate([
            'body' => 'required|string|max:1000',
            'is_anonymous' => 'nullable|boolean',
        ]);

        $user = $request->user();
        if ($user && ! $user->tierPolicy()['can_post_community']) {
            abort(403, 'Community forum commenting is restricted for this account tier.');
        }

        $guardrail = app(PlatformGuardrailService::class)
            ->evaluateContent($validated['body'], 'community');
        if ($guardrail['status'] === 'blocked') {
            if ($request->expectsJson() && ! $request->header('X-Inertia')) {
                return response()->json(['message' => $guardrail['reason']], 422);
            }

            return back()->withErrors(['body' => $guardrail['reason']]);
        }

        $comment = CommunityComment::create([
            'post_id' => $post->id,
            'user_id' => $user->id,
            'body' => $validated['body'],
            'is_anonymous' => true,
            'moderation_status' => $guardrail['status'] === 'flagged' ? 'flagged' : 'approved',
        ]);

        $post->increment('comments_count');

        if ($comment->moderation_status === 'approved') {
            $this->notifyCommunityComment($post, $comment, $user);
        }

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            $comment->load('user:id,name,role');

            return response()->json([
                'success' => true,
                'comment' => $comment,
                'comments_count' => $post->fresh()->comments_count,
            ]);
        }

        return back()->with('success', 'Anonymous reply posted.');
    }

    public function streamMedia(string $filename)
    {
        if (! preg_match('/^[A-Za-z0-9._-]+$/', $filename)) {
            abort(404);
        }

        $relativePath = 'community-media/'.$filename;
        if (! Storage::disk('local')->exists($relativePath)) {
            abort(404, 'Media file not found.');
        }

        return response()->file(Storage::disk('local')->path($relativePath));
    }

    public function react(Request $request, CommunityPost $post)
    {
        $user = $request->user();
        if ($user && ! $user->tierPolicy()['can_access_community']) {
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

            $this->notifyCommunityReaction($post, $reactionType, $user);
        }

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            $freshPost = $post->fresh()->load('reactions');

            return response()->json([
                'success' => true,
                'likes_count' => $freshPost->likes_count,
                'reactions' => $freshPost->reactions,
            ]);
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

    /**
     * Realtime JSON sync endpoint for Community feed (new posts, comments, likes & deletions without reload).
     */
    public function sync(Request $request)
    {
        $user = $request->user();
        if ($user && ! $user->tierPolicy()['can_access_community']) {
            return response()->json(['posts' => []]);
        }

        $selectedTopicSlug = $request->query('topic');
        $query = CommunityPost::where('moderation_status', 'approved')
            ->with([
                'topic',
                'user:id,name,role',
                'comments' => function ($q) {
                    $q->where('moderation_status', 'approved')
                        ->with('user:id,name,role')
                        ->latest();
                },
                'reactions',
            ]);

        if ($selectedTopicSlug) {
            $query->whereHas('topic', function ($q) use ($selectedTopicSlug) {
                $q->where('slug', $selectedTopicSlug);
            });
        }

        $posts = $query->latest()->take(40)->get();

        return response()->json([
            'posts' => $posts,
            'server_time' => now()->toIso8601String(),
        ]);
    }

    /**
     * Send Web Push & live in-app notifications to community-eligible users when a new post is published.
     */
    protected function notifyCommunityNewPost(CommunityPost $post, CommunityTopic $topic, User $author): void
    {
        $subscribedUserIds = PushSubscription::query()
            ->where('user_id', '!=', $author->id)
            ->distinct()
            ->pluck('user_id');

        $recentActiveUserIds = User::query()
            ->where('id', '!=', $author->id)
            ->latest('updated_at')
            ->limit(200)
            ->pluck('id');

        $targetUserIds = $subscribedUserIds
            ->merge($recentActiveUserIds)
            ->unique()
            ->values();

        if ($targetUserIds->isEmpty()) {
            return;
        }

        $recipients = User::with(['privacySettings', 'cycleProfile'])
            ->whereIn('id', $targetUserIds)
            ->get();

        $shortTitle = Str::limit(trim($post->title), 90);
        $url = '/community?topic='.$topic->slug.'#post-'.$post->id;

        foreach ($recipients as $recipient) {
            if (! $this->canReceiveCommunityPush($recipient)) {
                continue;
            }

            WebPushService::notifyUser(
                $recipient,
                "New in {$topic->name}",
                "Someone shared a post: \"{$shortTitle}\"",
                $url,
                "mwezi-community-post-{$post->id}",
                'community_post'
            );
        }
    }

    /**
     * Send Web Push notifications to the post author and prior thread commenters when a reply is added.
     */
    protected function notifyCommunityComment(CommunityPost $post, CommunityComment $comment, User $commenter): void
    {
        $shortTitle = Str::limit(trim($post->title), 70);
        $shortReply = Str::limit(trim($comment->body), 90);
        $url = "/community#post-{$post->id}";

        $recipientIds = collect([$post->user_id])
            ->merge(
                CommunityComment::where('post_id', $post->id)
                    ->where('moderation_status', 'approved')
                    ->distinct()
                    ->pluck('user_id')
            )
            ->filter(fn ($id) => $id && (int) $id !== (int) $commenter->id)
            ->unique()
            ->values();

        if ($recipientIds->isEmpty()) {
            return;
        }

        $recipients = User::with(['privacySettings', 'cycleProfile'])
            ->whereIn('id', $recipientIds)
            ->get();

        foreach ($recipients as $recipient) {
            if (! $this->canReceiveCommunityPush($recipient)) {
                continue;
            }

            $isPostAuthor = (int) $recipient->id === (int) $post->user_id;
            $body = $isPostAuthor
                ? "Someone replied to your post \"{$shortTitle}\": \"{$shortReply}\""
                : "New reply on \"{$shortTitle}\": \"{$shortReply}\"";

            WebPushService::notifyUser(
                $recipient,
                'New Community Reply',
                $body,
                $url,
                "mwezi-community-comment-{$post->id}-{$comment->id}",
                'community_comment'
            );
        }
    }

    /**
     * Send a Web Push notification to the post author when someone likes or reacts to their post.
     */
    protected function notifyCommunityReaction(CommunityPost $post, string $reactionType, User $reactor): void
    {
        if ((int) $post->user_id === (int) $reactor->id) {
            return;
        }

        $author = User::with(['privacySettings', 'cycleProfile'])->find($post->user_id);
        if (! $author || ! $this->canReceiveCommunityPush($author)) {
            return;
        }

        $shortTitle = Str::limit(trim($post->title), 80);
        $verb = match ($reactionType) {
            'hug' => 'sent a hug to',
            'support' => 'supported',
            default => 'liked',
        };

        WebPushService::notifyUser(
            $author,
            'New Community Reaction',
            "Someone {$verb} your post \"{$shortTitle}\".",
            "/community#post-{$post->id}",
            "mwezi-community-like-{$post->id}",
            'community_like'
        );
    }

    /**
     * Ensure community push notifications respect age-tier safeguarding and user notification preferences.
     */
    protected function canReceiveCommunityPush(User $recipient): bool
    {
        if (! ($recipient->tierPolicy()['can_access_community'] ?? false)) {
            return false;
        }

        $prefs = $recipient->privacySettings?->notification_preferences;
        if (is_array($prefs) && array_key_exists('community', $prefs) && ! $prefs['community']) {
            return false;
        }

        return true;
    }
}
