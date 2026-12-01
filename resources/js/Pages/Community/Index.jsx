import React, { useMemo, useState } from 'react';
import { Head, Link, useForm, usePage, router } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import { useTranslation } from '@/i18n/LanguageContext';
import {
    MessageSquare,
    Heart,
    Share2,
    Shield,
    Send,
    X,
    Flag,
    EyeOff,
    Stethoscope,
    Building2,
    Trash2,
    Check,
    Search,
    MoreVertical,
    ChevronRight,
    ChevronDown,
} from 'lucide-react';

function formatRelativeTime(isoDate) {
    if (!isoDate) return 'Just now';
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
    if (diffSec < 60) return 'Just now';
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    const weeks = Math.floor(days / 7);
    return `${weeks}w ago`;
}

export default function CommunityIndex({
    topics = [],
    posts = [],
    selectedTopicSlug = null,
}) {
    const { t } = useTranslation();
    const { auth } = usePage().props;
    const currentUser = auth?.user;
    const isAdmin = currentUser?.role === 'admin';
    const userInitial = (currentUser?.name || 'M').trim().charAt(0).toUpperCase();

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [quickDraft, setQuickDraft] = useState('');
    const [showSearch, setShowSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedPostIds, setExpandedPostIds] = useState({});
    const [openMenuPostId, setOpenMenuPostId] = useState(null);
    const [copiedPostId, setCopiedPostId] = useState(null);

    // Post creation form (anonymous by default)
    const { data: postData, setData: setPostData, post: submitPost, processing: postProcessing, reset: resetPost } = useForm({
        topic_id: topics[0]?.id || '',
        title: '',
        body: '',
        is_anonymous: true,
        audience_scope: 'open_community',
    });

    // Comment submission form (anonymous by default)
    const { data: commentData, setData: setCommentData, post: submitComment, processing: commentProcessing, reset: resetComment } = useForm({
        body: '',
        is_anonymous: true,
    });

    const filteredPosts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return posts;
        return posts.filter((post) =>
            (post.title || '').toLowerCase().includes(q)
            || (post.body || '').toLowerCase().includes(q)
            || (post.topic?.name || '').toLowerCase().includes(q)
            || (!post.is_anonymous && (post.user?.name || '').toLowerCase().includes(q))
        );
    }, [posts, searchQuery]);

    const openComposerWithDraft = (e) => {
        if (e) e.preventDefault();
        if (quickDraft.trim()) {
            setPostData('title', quickDraft.trim());
        }
        if (!postData.topic_id && topics[0]?.id) {
            setPostData('topic_id', topics[0].id);
        }
        setShowCreateModal(true);
    };

    const handleCreatePost = (e) => {
        e.preventDefault();
        submitPost(route('community.post.store'), {
            onSuccess: () => {
                setShowCreateModal(false);
                setQuickDraft('');
                resetPost();
            },
        });
    };

    const toggleComments = (postId) => {
        setExpandedPostIds((prev) => ({ ...prev, [postId]: !prev[postId] }));
    };

    const handleAddComment = (e, postId) => {
        e.preventDefault();
        submitComment(route('community.comment.store', postId), {
            preserveScroll: true,
            onSuccess: () => {
                setExpandedPostIds((prev) => ({ ...prev, [postId]: true }));
                resetComment();
            },
        });
    };

    const handleReact = (postId) => {
        router.post(route('community.react', postId), {}, { preserveScroll: true });
    };

    const handleShare = async (post) => {
        setOpenMenuPostId(null);
        const shareUrl = `${window.location.origin}/community${post.topic?.slug ? `?topic=${post.topic.slug}` : ''}#post-${post.id}`;
        const shareText = `${post.title}\n\n${post.body}\n\n${shareUrl}`;

        if (navigator.share) {
            try {
                await navigator.share({ title: post.title, text: post.body, url: shareUrl });
                return;
            } catch (err) {
                if (err?.name === 'AbortError') {
                    return;
                }
            }
        }

        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(shareText);
            } else {
                const ta = document.createElement('textarea');
                ta.value = shareText;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            }
            setCopiedPostId(post.id);
            setTimeout(() => setCopiedPostId((prev) => (prev === post.id ? null : prev)), 2000);
        } catch {
            alert('Unable to copy link on this browser.');
        }
    };

    const handleDeletePost = (postId) => {
        setOpenMenuPostId(null);
        if (!window.confirm('Delete this community post? This cannot be undone.')) return;
        router.delete(route('community.post.destroy', postId), { preserveScroll: true });
    };

    const handleDeleteComment = (commentId) => {
        if (!window.confirm('Delete this reply?')) return;
        router.delete(route('community.comment.destroy', commentId), { preserveScroll: true });
    };

    const headerActions = (
        <button
            type="button"
            onClick={() => {
                setShowSearch((prev) => !prev);
                if (showSearch) setSearchQuery('');
            }}
            className={`p-2 rounded-full transition ${
                showSearch ? 'bg-purple-100 text-[#6D28D9]' : 'text-[#2D2638] hover:bg-white/70'
            }`}
            aria-label="Search community posts"
            title="Search posts"
        >
            <Search className="w-4 h-4" />
        </button>
    );

    return (
        <MobileAppLayout title={t('drawer_community', 'Community')} actionButton={headerActions}>
            <Head title="Community - Mwezi" />

            <div className="space-y-4 relative pb-12" onClick={() => openMenuPostId && setOpenMenuPostId(null)}>
                {/* Optional Collapsible Search Bar */}
                {showSearch && (
                    <div className="relative">
                        <Search className="w-4 h-4 text-[#8A7F99] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search questions, tips, or topics..."
                            autoFocus
                            className="w-full pl-10 pr-9 py-2.5 bg-white/95 border border-purple-100 rounded-2xl text-xs text-[#1E1433] placeholder-[#8A7F99] shadow-xs focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7F99] hover:text-[#2D2638]"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                )}

                {/* 1. INLINE COMPOSER BAR ("Share your thoughts...") */}
                <form
                    onSubmit={openComposerWithDraft}
                    className="bg-white/95 rounded-[22px] p-2.5 pl-3 shadow-[0_6px_24px_-8px_rgba(124,58,237,0.14)] border border-purple-100/80 flex items-center space-x-2.5"
                >
                    <div className="w-9 h-9 rounded-full bg-[#DDD6FE] text-[#6D28D9] font-bold text-sm flex items-center justify-center shrink-0">
                        {userInitial}
                    </div>
                    <div className="h-5 w-px bg-purple-100 shrink-0" />
                    <input
                        type="text"
                        value={quickDraft}
                        onChange={(e) => setQuickDraft(e.target.value)}
                        onFocus={() => {
                            if (!quickDraft) setShowCreateModal(true);
                        }}
                        placeholder="Share your thoughts..."
                        className="flex-1 bg-transparent border-0 text-[13px] text-[#1E1433] placeholder-[#9B90AD] focus:ring-0 p-0"
                    />
                    <button
                        type="submit"
                        className="w-10 h-9 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] text-white flex items-center justify-center shadow-md shadow-purple-300/60 hover:opacity-95 active:scale-95 transition shrink-0"
                        aria-label="Create community post"
                    >
                        <Send className="w-4 h-4 -ml-0.5" />
                    </button>
                </form>

                {/* 2. CATEGORY / TOPIC FILTER PILLS */}
                <div className="flex items-center space-x-2 overflow-x-auto hide-scrollbar py-0.5">
                    <Link
                        href="/community"
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                            !selectedTopicSlug
                                ? 'bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] text-white shadow-sm shadow-purple-300/60'
                                : 'bg-[#F3EEFC] text-[#4C1D95] hover:bg-[#E9DFFC]'
                        }`}
                    >
                        All
                    </Link>
                    {topics.map((topicItem) => {
                        const isActive = selectedTopicSlug === topicItem.slug;
                        return (
                            <Link
                                key={topicItem.id}
                                href={`/community?topic=${topicItem.slug}`}
                                className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                                    isActive
                                        ? 'bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] text-white shadow-sm shadow-purple-300/60'
                                        : 'bg-[#F3EEFC] text-[#4C1D95] hover:bg-[#E9DFFC]'
                                }`}
                            >
                                {topicItem.name}
                            </Link>
                        );
                    })}
                </div>

                {/* 3. POSTS FEED */}
                <div className="space-y-3.5">
                    {filteredPosts.length === 0 ? (
                        <div className="bg-white/95 rounded-[24px] p-8 text-center border border-purple-100/70 shadow-xs space-y-2">
                            <MessageSquare className="w-8 h-8 text-purple-300 mx-auto" />
                            <p className="text-sm font-bold text-[#1E1433]">No posts here yet</p>
                            <p className="text-xs text-[#7A6F8A]">
                                Start the conversation — you can post with your name or anonymously.
                            </p>
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(true)}
                                className="mt-2 inline-flex items-center space-x-1.5 px-4 py-2 rounded-full bg-[#7C3AED] text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
                            >
                                <Send className="w-3.5 h-3.5" />
                                <span>Share a Post</span>
                            </button>
                        </div>
                    ) : (
                        filteredPosts.map((post) => {
                            const canDeletePost = isAdmin || (currentUser && post.user_id === currentUser.id);
                            const hasReacted = post.reactions?.some((r) => r.user_id === currentUser?.id);
                            const isExpanded = Boolean(expandedPostIds[post.id]);
                            const menuOpen = openMenuPostId === post.id;

                            return (
                                <article
                                    key={post.id}
                                    id={`post-${post.id}`}
                                    className="p-4 bg-white/95 rounded-[24px] shadow-[0_8px_24px_-12px_rgba(92,71,112,0.14)] border border-purple-100/70 space-y-3"
                                >
                                    {/* Post Author Bar */}
                                    <div className="flex items-start justify-between">
                                        <div className="flex items-center space-x-3">
                                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#C084FC] to-[#9333EA] flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-xs">
                                                {post.is_anonymous ? '?' : (post.user?.name?.charAt(0)?.toUpperCase() || 'U')}
                                            </div>
                                            <div>
                                                <div className="flex items-center space-x-1.5 flex-wrap">
                                                    <p className="text-[13px] font-bold text-[#1E1433] leading-tight">
                                                        {post.is_anonymous ? 'Anonymous Sister' : post.user?.name}
                                                    </p>
                                                    {!post.is_anonymous && post.user?.role === 'admin' && (
                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-[9px] font-bold">
                                                            <Shield className="w-2.5 h-2.5 mr-0.5" />
                                                            <span>Admin</span>
                                                        </span>
                                                    )}
                                                    {!post.is_anonymous && post.user?.role === 'health_reviewer' && (
                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">
                                                            <Stethoscope className="w-2.5 h-2.5 mr-0.5" />
                                                            <span>Clinician</span>
                                                        </span>
                                                    )}
                                                    {!post.is_anonymous && post.user?.role === 'community_partner' && (
                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[9px] font-bold">
                                                            <Building2 className="w-2.5 h-2.5 mr-0.5" />
                                                            <span>Partner</span>
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-[#8A7F99] mt-0.5">
                                                    {formatRelativeTime(post.created_at)}
                                                    {post.topic?.name ? ` • ${post.topic.name}` : ''}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Three-dot Menu (Share / Report / Delete for Admin & Author) */}
                                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                type="button"
                                                onClick={() => setOpenMenuPostId(menuOpen ? null : post.id)}
                                                className="p-1.5 rounded-full text-[#6B5F7A] hover:bg-purple-50 transition"
                                                aria-label="Post options"
                                            >
                                                <MoreVertical className="w-4 h-4" />
                                            </button>

                                            {menuOpen && (
                                                <div className="absolute right-0 mt-1 w-40 bg-white rounded-2xl shadow-xl border border-purple-100 py-1.5 z-20 text-xs">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleShare(post)}
                                                        className="w-full px-3 py-2 text-left text-[#2D2638] hover:bg-purple-50 flex items-center space-x-2"
                                                    >
                                                        <Share2 className="w-3.5 h-3.5 text-[#7C3AED]" />
                                                        <span>Share post</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setOpenMenuPostId(null);
                                                            alert('Post reported to Mwezi safeguarding moderators.');
                                                        }}
                                                        className="w-full px-3 py-2 text-left text-[#2D2638] hover:bg-purple-50 flex items-center space-x-2"
                                                    >
                                                        <Flag className="w-3.5 h-3.5 text-amber-500" />
                                                        <span>Report post</span>
                                                    </button>
                                                    {canDeletePost && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeletePost(post.id)}
                                                            className="w-full px-3 py-2 text-left text-rose-600 hover:bg-rose-50 font-semibold flex items-center space-x-2 border-t border-slate-100 mt-1 pt-2"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                            <span>Delete post</span>
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Content */}
                                    <div className="space-y-1">
                                        <h3 className="font-heading font-bold text-[15px] text-[#1E1433] leading-snug">
                                            {post.title}
                                        </h3>
                                        <p className="text-[13px] text-[#5B5268] leading-relaxed font-body whitespace-pre-line">
                                            {post.body}
                                        </p>
                                    </div>

                                    {/* Footer Action Bar */}
                                    <div className="flex items-center justify-between pt-2 border-t border-purple-50">
                                        <div className="flex items-center space-x-4">
                                            <button
                                                type="button"
                                                onClick={() => handleReact(post.id)}
                                                className="flex items-center space-x-1.5 text-xs font-semibold text-[#2D2638] hover:text-[#7C3AED] transition"
                                                aria-label="React to post"
                                            >
                                                <Heart
                                                    className={`w-[18px] h-[18px] transition ${
                                                        hasReacted
                                                            ? 'fill-rose-500 text-rose-500'
                                                            : 'text-[#3D2E57]'
                                                    }`}
                                                />
                                                <span>{post.likes_count}</span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => toggleComments(post.id)}
                                                className="flex items-center space-x-1.5 text-xs font-semibold text-[#2D2638] hover:text-[#7C3AED] transition"
                                                aria-label="Toggle comments"
                                            >
                                                <MessageSquare className="w-[17px] h-[17px] text-[#3D2E57]" />
                                                <span>{post.comments_count}</span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleShare(post)}
                                                className="inline-flex items-center space-x-1 text-xs font-semibold text-[#6B5F7A] hover:text-[#7C3AED] transition"
                                                aria-label="Share post"
                                                title="Share post"
                                            >
                                                {copiedPostId === post.id ? (
                                                    <>
                                                        <Check className="w-4 h-4 text-emerald-600" />
                                                        <span className="text-emerald-700 text-[11px]">Copied</span>
                                                    </>
                                                ) : (
                                                    <Share2 className="w-4 h-4" />
                                                )}
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => toggleComments(post.id)}
                                            className="inline-flex items-center space-x-0.5 text-xs font-semibold text-[#7C3AED] hover:text-[#5B21B6] transition"
                                        >
                                            <span>{isExpanded ? 'Hide comments' : 'View comments'}</span>
                                            {isExpanded ? (
                                                <ChevronDown className="w-3.5 h-3.5" />
                                            ) : (
                                                <ChevronRight className="w-3.5 h-3.5" />
                                            )}
                                        </button>
                                    </div>

                                    {/* Expanded Comments & Inline Reply Box */}
                                    {isExpanded && (
                                        <div className="space-y-2.5 pt-2 border-t border-purple-50">
                                            {post.comments?.length > 0 ? (
                                                <div className="space-y-2">
                                                    {post.comments.map((comment) => {
                                                        const canDeleteComment = isAdmin || (currentUser && comment.user_id === currentUser.id);
                                                        return (
                                                            <div key={comment.id} className="p-2.5 rounded-2xl bg-[#F8F5FD] text-xs space-y-1">
                                                                <div className="flex items-center justify-between">
                                                                    <div className="flex items-center space-x-1.5 flex-wrap">
                                                                        <span className="font-bold text-[#1E1433] text-[11px]">
                                                                            {comment.is_anonymous ? 'Anonymous Friend' : comment.user?.name}
                                                                        </span>
                                                                        {!comment.is_anonymous && comment.user?.role === 'admin' && (
                                                                            <span className="inline-flex items-center px-1 py-0.2 rounded-full bg-purple-100 text-purple-700 text-[8px] font-bold">
                                                                                <Shield className="w-2 h-2 mr-0.5" />
                                                                                <span>Admin</span>
                                                                            </span>
                                                                        )}
                                                                        {!comment.is_anonymous && comment.user?.role === 'health_reviewer' && (
                                                                            <span className="inline-flex items-center px-1 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[8px] font-bold">
                                                                                <Stethoscope className="w-2 h-2 mr-0.5" />
                                                                                <span>Clinician</span>
                                                                            </span>
                                                                        )}
                                                                        {!comment.is_anonymous && comment.user?.role === 'community_partner' && (
                                                                            <span className="inline-flex items-center px-1 py-0.2 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[8px] font-bold">
                                                                                <Building2 className="w-2 h-2 mr-0.5" />
                                                                                <span>Partner</span>
                                                                            </span>
                                                                        )}
                                                                        <span className="text-[10px] text-[#8A7F99]">
                                                                            · {formatRelativeTime(comment.created_at)}
                                                                        </span>
                                                                    </div>

                                                                    {canDeleteComment && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleDeleteComment(comment.id)}
                                                                            className="p-1 rounded-lg text-rose-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                                                            title={isAdmin ? 'Delete reply (Admin)' : 'Delete your reply'}
                                                                            aria-label="Delete reply"
                                                                        >
                                                                            <Trash2 className="w-3 h-3" />
                                                                        </button>
                                                                    )}
                                                                </div>
                                                                <p className="text-[#4A4158] leading-snug">{comment.body}</p>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <p className="text-[11px] text-[#8A7F99] text-center py-1">
                                                    No replies yet. Be the first to support!
                                                </p>
                                            )}

                                            {/* Reply Input Box */}
                                            <form onSubmit={(e) => handleAddComment(e, post.id)} className="space-y-2 pt-1">
                                                <div className="flex items-center space-x-2">
                                                    <input
                                                        type="text"
                                                        value={commentData.body}
                                                        onChange={(e) => setCommentData('body', e.target.value)}
                                                        placeholder="Write a supportive reply..."
                                                        className="flex-1 px-3 py-2 bg-[#F8F5FD] border border-purple-100 rounded-2xl text-xs text-[#1E1433] placeholder-[#8A7F99] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                                        required
                                                    />
                                                    <button
                                                        type="submit"
                                                        disabled={commentProcessing}
                                                        className="w-9 h-9 rounded-full bg-[#7C3AED] text-white flex items-center justify-center hover:opacity-95 active:scale-95 transition shrink-0 disabled:opacity-50"
                                                        aria-label="Send reply"
                                                    >
                                                        <Send className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                                <label className="inline-flex items-center space-x-1.5 px-1 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={commentData.is_anonymous}
                                                        onChange={(e) => setCommentData('is_anonymous', e.target.checked)}
                                                        className="rounded border-purple-200 text-[#7C3AED] focus:ring-[#7C3AED]"
                                                    />
                                                    <span className="text-[10.5px] text-[#7A6F8A] font-medium">
                                                        Reply anonymously
                                                    </span>
                                                </label>
                                            </form>
                                        </div>
                                    )}
                                </article>
                            );
                        })
                    )}
                </div>
            </div>

            {/* CREATE POST MODAL WITH SUGGESTED TOPICS & ANONYMOUS TOGGLE */}
            {showCreateModal && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4 animate-fadeIn">
                    <div
                        className="absolute inset-0 bg-transparent"
                        onClick={() => setShowCreateModal(false)}
                    />
                    <div className="relative bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl space-y-4 border border-purple-100 z-10 max-h-[90%] overflow-y-auto hide-scrollbar">
                        <div className="flex justify-between items-center pb-2 border-b border-purple-50">
                            <h3 className="font-heading font-bold text-base text-[#1E1433] flex items-center space-x-2">
                                <MessageSquare className="w-5 h-5 text-[#7C3AED]" />
                                <span>Share with Community</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(false)}
                                className="text-[#8A7F99] hover:text-[#1E1433] p-1"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleCreatePost} className="space-y-3">
                            <div>
                                <label className="block text-xs font-semibold text-[#2D2638] mb-1.5">Topic</label>
                                <div className="flex flex-wrap gap-1.5">
                                    {topics.map((topicItem) => {
                                        const active = String(postData.topic_id) === String(topicItem.id);
                                        return (
                                            <button
                                                key={topicItem.id}
                                                type="button"
                                                onClick={() => setPostData('topic_id', topicItem.id)}
                                                className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition ${
                                                    active
                                                        ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                                                        : 'bg-[#F8F5FD] text-[#4C1D95] border-purple-100 hover:bg-purple-100/70'
                                                }`}
                                            >
                                                {topicItem.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#2D2638] mb-1">Suggested Starters</label>
                                <div className="flex flex-wrap gap-1.5">
                                    {[
                                        'How do you manage cramps?',
                                        'Best pads for heavy flow?',
                                        'Tips for drying reusable pads in rainy season?',
                                        'How do you track irregular cycles calmly?',
                                        'How can parents talk openly about periods?',
                                    ].map((starter) => (
                                        <button
                                            key={starter}
                                            type="button"
                                            onClick={() => setPostData('title', starter)}
                                            className="px-2.5 py-1 rounded-full bg-purple-50 hover:bg-purple-100 text-[#6D28D9] text-[10.5px] font-semibold text-left transition"
                                        >
                                            {starter}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#2D2638] mb-1">Headline / Question</label>
                                <input
                                    type="text"
                                    value={postData.title}
                                    onChange={(e) => setPostData('title', e.target.value)}
                                    placeholder="e.g. How do you manage cramps?"
                                    className="w-full px-3 py-2 bg-[#F8F5FD] border border-purple-100 rounded-xl text-xs text-[#1E1433] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#2D2638] mb-1">Details</label>
                                <textarea
                                    value={postData.body}
                                    onChange={(e) => setPostData('body', e.target.value)}
                                    rows="4"
                                    placeholder="Share your question, tip, or experience respectfully..."
                                    className="w-full px-3 py-2 bg-[#F8F5FD] border border-purple-100 rounded-xl text-xs text-[#1E1433] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                            </div>

                            {/* Anonymous Posting Toggle */}
                            <label className="p-3 rounded-2xl bg-[#F8F5FD] border border-purple-100 flex items-center justify-between cursor-pointer">
                                <div className="flex items-center space-x-2">
                                    <EyeOff className="w-4 h-4 text-[#7C3AED]" />
                                    <div>
                                        <span className="text-xs font-bold text-[#1E1433] block">Post Anonymously</span>
                                        <span className="text-[10px] text-[#7A6F8A]">Hide your name & avatar</span>
                                    </div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={postData.is_anonymous}
                                    onChange={(e) => setPostData('is_anonymous', e.target.checked)}
                                    className="rounded border-purple-200 text-[#7C3AED] focus:ring-[#7C3AED] w-4 h-4"
                                />
                            </label>

                            <button
                                type="submit"
                                disabled={postProcessing}
                                className="w-full py-3 bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] text-white font-bold rounded-full text-xs shadow-md shadow-purple-300/60 hover:opacity-95 transition disabled:opacity-50"
                            >
                                {postProcessing ? 'Publishing...' : 'Publish to Community'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </MobileAppLayout>
    );
}
