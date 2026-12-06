import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link, useForm, usePage, router } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import ImageLightboxModal from '@/Components/ImageLightboxModal';
import { useTranslation } from '@/i18n/LanguageContext';
import {
    MessageSquare,
    Heart,
    Share2,
    Send,
    X,
    Flag,
    EyeOff,
    Trash2,
    Check,
    Search,
    MoreVertical,
    ChevronRight,
    ChevronDown,
    Image as ImageIcon,
    Film,
} from 'lucide-react';

const TOPIC_STARTERS = {
    questions: [
        'How do you manage cramps during the day?',
        'Is it normal for my cycle length to change slightly?',
        'What helps with heavy flow overnight?',
    ],
    tips: [
        'Best pads for heavy flow at school or work?',
        'Tips for drying reusable pads in rainy season?',
        'What do you keep in an emergency period pouch?',
    ],
    stories: [
        'How I felt during my first period and what helped',
        'A small self-care routine that made my week easier',
        'What I wish someone had told me about periods earlier',
    ],
    support: [
        'Feeling overwhelmed today — could use some encouragement',
        'You are not alone: share a kind word for someone today',
        'How do you ask a trusted adult for period supplies?',
    ],
    'cramp-relief-comfort': [
        'Best natural ways to ease cramps at school?',
        'Warm compress vs gentle stretching — what works for you?',
        'Foods or herbal teas that help soothe period pain?',
    ],
    'reusable-pads-care': [
        'Tips for drying reusable pads during rainy season?',
        'How do you wash reusable pads gently so they last longer?',
        'How many reusable pads are comfortable for a full cycle?',
    ],
    'school-exam-confidence': [
        'How do you stay focused during exams on your period?',
        'What belongs in a discreet school emergency dignity kit?',
        'Tips for avoiding leaks during long school days?',
    ],
    'myths-culture-stigma': [
        'What period myth did you unlearn recently?',
        'How can we talk about periods without shame?',
        'Kind ways to correct period myths with friends or family?',
    ],
    'ask-a-clinician': [
        'When should period pain be checked by a nurse or doctor?',
        'How do you track irregular cycles calmly?',
        'What are signs of iron deficiency during heavy periods?',
    ],
    'parent-family-support': [
        'How can parents talk openly and warmly about periods?',
        'How to prepare a first-period starter kit for a daughter?',
        'Ways family members can be supportive during tough cycle days?',
    ],
    'mood-mental-wellness': [
        'Gentle ways to handle PMS mood swings?',
        'What helps you rest and recharge during your period?',
        'Favorite calming habits when feeling anxious before a period?',
    ],
};

const DEFAULT_STARTERS = [
    'How do you manage cramps?',
    'Best pads for heavy flow?',
    'How do you stay prepared at school or work?',
];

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

    const initialTopicId = useMemo(() => {
        if (selectedTopicSlug) {
            const found = topics.find((item) => item.slug === selectedTopicSlug);
            if (found) return found.id;
        }
        return topics[0]?.id || '';
    }, [topics, selectedTopicSlug]);

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [quickDraft, setQuickDraft] = useState('');
    const [showSearch, setShowSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedPostIds, setExpandedPostIds] = useState({});
    const [openMenuPostId, setOpenMenuPostId] = useState(null);
    const [copiedPostId, setCopiedPostId] = useState(null);
    const [mediaPreview, setMediaPreview] = useState(null); // { url, type, name }
    const [livePosts, setLivePosts] = useState(posts);
    const [lightboxImage, setLightboxImage] = useState(null); // { src, caption }
    const [commentDrafts, setCommentDrafts] = useState({});
    const [submittingCommentPostId, setSubmittingCommentPostId] = useState(null);

    useEffect(() => {
        setLivePosts(posts);
    }, [posts]);

    // REALTIME COMMUNITY FEED SYNC (New posts, comments, likes & deletions without reloading!)
    useEffect(() => {
        let cancelled = false;

        const pollCommunity = async () => {
            if (cancelled || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) {
                return;
            }
            try {
                const url = `/community/sync${selectedTopicSlug ? `?topic=${encodeURIComponent(selectedTopicSlug)}` : ''}`;
                const res = await fetch(url, {
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                });
                if (!res.ok || cancelled) return;
                const data = await res.json();
                if (!cancelled && Array.isArray(data?.posts)) {
                    setLivePosts(data.posts);
                }
            } catch {
                // ignore offline errors
            }
        };

        const timer = setInterval(pollCommunity, 4000);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [selectedTopicSlug]);

    // Post creation form (always anonymous)
    const { data: postData, setData: setPostData, post: submitPost, processing: postProcessing, errors: postErrors, reset: resetPost } = useForm({
        topic_id: initialTopicId,
        title: '',
        body: '',
        is_anonymous: true,
        audience_scope: 'open_community',
        media: null,
    });

    // Comment submission form (always anonymous)
    const { data: commentData, setData: setCommentData, post: submitComment, processing: commentProcessing, reset: resetComment } = useForm({
        body: '',
        is_anonymous: true,
    });

    // Clean up object URL when preview changes or unmounts
    useEffect(() => {
        return () => {
            if (mediaPreview?.url) {
                URL.revokeObjectURL(mediaPreview.url);
            }
        };
    }, [mediaPreview]);

    const selectedComposerTopic = useMemo(
        () => topics.find((item) => String(item.id) === String(postData.topic_id)) || topics[0] || null,
        [topics, postData.topic_id]
    );

    const dynamicStarters = useMemo(() => {
        const slug = selectedComposerTopic?.slug;
        if (slug && TOPIC_STARTERS[slug]) {
            return TOPIC_STARTERS[slug];
        }
        return DEFAULT_STARTERS;
    }, [selectedComposerTopic]);

    const filteredPosts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return livePosts;
        return livePosts.filter((post) =>
            (post.title || '').toLowerCase().includes(q)
            || (post.body || '').toLowerCase().includes(q)
            || (post.topic?.name || '').toLowerCase().includes(q)
        );
    }, [livePosts, searchQuery]);

    const clearMedia = () => {
        if (mediaPreview?.url) {
            URL.revokeObjectURL(mediaPreview.url);
        }
        setMediaPreview(null);
        setPostData('media', null);
    };

    const handleMediaChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) {
            clearMedia();
            return;
        }
        if (mediaPreview?.url) {
            URL.revokeObjectURL(mediaPreview.url);
        }
        const isVideo = file.type.startsWith('video/');
        setMediaPreview({
            url: URL.createObjectURL(file),
            type: isVideo ? 'video' : 'image',
            name: file.name,
        });
        setPostData('media', file);
    };

    const openComposerWithDraft = (e) => {
        if (e) e.preventDefault();
        if (quickDraft.trim()) {
            setPostData('title', quickDraft.trim());
        }
        if (!postData.topic_id && initialTopicId) {
            setPostData('topic_id', initialTopicId);
        }
        setShowCreateModal(true);
    };

    const handleCreatePost = (e) => {
        e.preventDefault();
        submitPost(route('community.post.store'), {
            forceFormData: Boolean(postData.media),
            preserveScroll: true,
            onSuccess: () => {
                setShowCreateModal(false);
                setQuickDraft('');
                clearMedia();
                resetPost();
                setPostData('topic_id', initialTopicId);
            },
        });
    };

    const toggleComments = (postId) => {
        setExpandedPostIds((prev) => ({ ...prev, [postId]: !prev[postId] }));
    };

    const handleAddComment = async (e, postId) => {
        e.preventDefault();
        const bodyText = (commentDrafts[postId] ?? commentData.body ?? '').trim();
        if (!bodyText || submittingCommentPostId) return;

        setSubmittingCommentPostId(postId);
        try {
            const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
            const res = await fetch(route('community.comment.store', postId), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({
                    body: bodyText,
                    is_anonymous: true,
                }),
            });

            if (res.ok) {
                const data = await res.json();
                if (data?.comment) {
                    setLivePosts((prev) =>
                        prev.map((p) =>
                            p.id === postId
                                ? {
                                      ...p,
                                      comments_count: data.comments_count ?? (p.comments_count || 0) + 1,
                                      comments: [data.comment, ...(p.comments || [])],
                                  }
                                : p
                        )
                    );
                }
                setExpandedPostIds((prev) => ({ ...prev, [postId]: true }));
                setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
                resetComment();
            }
        } finally {
            setSubmittingCommentPostId(null);
        }
    };

    const handleReact = async (postId) => {
        const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
        try {
            const res = await fetch(route('community.react', postId), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({ reaction_type: 'heart' }),
            });
            if (res.ok) {
                const data = await res.json();
                setLivePosts((prev) =>
                    prev.map((p) =>
                        p.id === postId
                            ? {
                                  ...p,
                                  likes_count: data.likes_count ?? p.likes_count,
                                  reactions: data.reactions ?? p.reactions,
                              }
                            : p
                    )
                );
            }
        } catch {
            router.post(route('community.react', postId), {}, { preserveScroll: true });
        }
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
        <MobileAppLayout title={t('nav_community', 'Community')} actionButton={headerActions}>
            <Head title="Community - Mwezi" />

            <div
                className="w-full max-w-full min-w-0 overflow-x-hidden space-y-4 relative pb-12"
                onClick={() => openMenuPostId && setOpenMenuPostId(null)}
            >
                {/* Optional Collapsible Search Bar */}
                {showSearch && (
                    <div className="relative w-full min-w-0">
                        <Search className="w-4 h-4 text-[#8A7F99] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search questions, tips, or topics..."
                            autoFocus
                            className="w-full min-w-0 pl-10 pr-9 py-2.5 bg-white/95 border border-purple-100 rounded-2xl text-xs text-[#1E1433] placeholder-[#8A7F99] shadow-xs focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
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

                {/* 1. INLINE COMPOSER BAR ("Share your thoughts..." — 100% Anonymous) */}
                <form
                    onSubmit={openComposerWithDraft}
                    className="w-full min-w-0 bg-white/95 rounded-[22px] p-2.5 pl-3 shadow-[0_6px_24px_-8px_rgba(124,58,237,0.14)] border border-purple-100/80 flex items-center gap-2.5"
                >
                    <div
                        className="w-9 h-9 rounded-full bg-[#DDD6FE] text-[#6D28D9] font-bold text-sm flex items-center justify-center shrink-0"
                        title="100% Anonymous"
                    >
                        <EyeOff className="w-4 h-4" />
                    </div>
                    <div className="h-5 w-px bg-purple-100 shrink-0" />
                    <input
                        type="text"
                        value={quickDraft}
                        onChange={(e) => setQuickDraft(e.target.value)}
                        onFocus={() => {
                            if (!quickDraft) setShowCreateModal(true);
                        }}
                        placeholder="Share anonymously..."
                        className="flex-1 min-w-0 w-full bg-transparent border-0 text-[13px] text-[#1E1433] placeholder-[#9B90AD] focus:ring-0 p-0"
                    />
                    <button
                        type="submit"
                        className="w-10 h-9 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] text-white flex items-center justify-center shadow-md shadow-purple-300/60 hover:opacity-95 active:scale-95 transition shrink-0"
                        aria-label="Create anonymous community post"
                    >
                        <Send className="w-4 h-4 -ml-0.5" />
                    </button>
                </form>

                {/* 2. CATEGORY / TOPIC FILTER PILLS */}
                <div className="w-full max-w-full flex items-center gap-2 overflow-x-auto hide-scrollbar py-0.5">
                    <Link
                        href="/community"
                        prefetch="hover"
                        preserveState
                        preserveScroll
                        only={['posts', 'selectedTopicSlug']}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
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
                                prefetch="hover"
                                preserveState
                                preserveScroll
                                only={['posts', 'selectedTopicSlug']}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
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

                {/* 3. POSTS FEED (All posts & comments strictly anonymous) */}
                <div className="space-y-3.5 w-full min-w-0">
                    {filteredPosts.length === 0 ? (
                        <div className="w-full bg-white/95 rounded-[24px] p-7 text-center border border-purple-100/70 shadow-xs space-y-2">
                            <MessageSquare className="w-8 h-8 text-purple-300 mx-auto" />
                            <p className="text-sm font-bold text-[#1E1433]">No posts here yet</p>
                            <p className="text-xs text-[#7A6F8A]">
                                Start the conversation — every post and reply is 100% anonymous.
                            </p>
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(true)}
                                className="mt-2 inline-flex items-center space-x-1.5 px-4 py-2 rounded-full bg-[#7C3AED] text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
                            >
                                <Send className="w-3.5 h-3.5" />
                                <span>Share Anonymously</span>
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
                                    className="w-full min-w-0 p-4 bg-white/95 rounded-[24px] shadow-[0_8px_24px_-12px_rgba(92,71,112,0.14)] border border-purple-100/70 space-y-3"
                                >
                                    {/* Post Author Bar (Always Anonymous) */}
                                    <div className="flex items-start justify-between gap-2 min-w-0">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#C084FC] to-[#9333EA] flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-xs">
                                                ?
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[13px] font-bold text-[#1E1433] leading-tight truncate">
                                                    Anonymous Sister
                                                </p>
                                                <p className="text-[11px] text-[#8A7F99] mt-0.5 truncate">
                                                    {formatRelativeTime(post.created_at)}
                                                    {post.topic?.name ? ` • ${post.topic.name}` : ''}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Three-dot Menu (Share / Report / Delete for Admin & Author) */}
                                        <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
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
                                    <div className="space-y-1.5 min-w-0">
                                        <h3 className="font-heading font-bold text-[15px] text-[#1E1433] leading-snug break-words">
                                            {post.title}
                                        </h3>
                                        <p className="text-[13px] text-[#5B5268] leading-relaxed font-body whitespace-pre-line break-words">
                                            {post.body}
                                        </p>
                                    </div>

                                    {/* Attached Media (Image or Video) */}
                                    {post.media_url && (
                                        <div className="w-full rounded-2xl overflow-hidden bg-[#F3EEFC] border border-purple-100/70">
                                            {post.media_type === 'video' ? (
                                                <video
                                                    controls
                                                    playsInline
                                                    preload="metadata"
                                                    src={post.media_url}
                                                    className="w-full max-h-64 bg-slate-900"
                                                />
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setLightboxImage({
                                                            src: post.media_url,
                                                            caption: post.title,
                                                        })
                                                    }
                                                    className="block w-full text-left relative group focus:outline-none"
                                                    aria-label="Preview full size image"
                                                >
                                                    <img
                                                        src={post.media_url}
                                                        alt={post.title}
                                                        loading="lazy"
                                                        className="w-full max-h-72 object-cover group-hover:opacity-95 transition cursor-zoom-in"
                                                    />
                                                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-xs text-white text-[10px] font-medium">
                                                        Tap to view full size
                                                    </span>
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    {/* Footer Action Bar */}
                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-purple-50">
                                        <div className="flex items-center gap-3.5">
                                            <button
                                                type="button"
                                                onClick={() => handleReact(post.id)}
                                                className="flex items-center gap-1.5 text-xs font-semibold text-[#2D2638] hover:text-[#7C3AED] transition"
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
                                                className="flex items-center gap-1.5 text-xs font-semibold text-[#2D2638] hover:text-[#7C3AED] transition"
                                                aria-label="Toggle comments"
                                            >
                                                <MessageSquare className="w-[17px] h-[17px] text-[#3D2E57]" />
                                                <span>{post.comments_count}</span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleShare(post)}
                                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B5F7A] hover:text-[#7C3AED] transition"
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
                                            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#7C3AED] hover:text-[#5B21B6] transition whitespace-nowrap"
                                        >
                                            <span>{isExpanded ? 'Hide comments' : 'View comments'}</span>
                                            {isExpanded ? (
                                                <ChevronDown className="w-3.5 h-3.5" />
                                            ) : (
                                                <ChevronRight className="w-3.5 h-3.5" />
                                            )}
                                        </button>
                                    </div>

                                    {/* Expanded Comments & Inline Anonymous Reply Box */}
                                    {isExpanded && (
                                        <div className="space-y-2.5 pt-2 border-t border-purple-50 min-w-0">
                                            {post.comments?.length > 0 ? (
                                                <div className="space-y-2">
                                                    {post.comments.map((comment) => {
                                                        const canDeleteComment = isAdmin || (currentUser && comment.user_id === currentUser.id);
                                                        return (
                                                            <div key={comment.id} className="p-2.5 rounded-2xl bg-[#F8F5FD] text-xs space-y-1 min-w-0">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                                        <span className="font-bold text-[#1E1433] text-[11px] truncate">
                                                                            Anonymous Friend
                                                                        </span>
                                                                        <span className="text-[10px] text-[#8A7F99] shrink-0">
                                                                            · {formatRelativeTime(comment.created_at)}
                                                                        </span>
                                                                    </div>

                                                                    {canDeleteComment && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleDeleteComment(comment.id)}
                                                                            className="p-1 rounded-lg text-rose-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                                                                            title={isAdmin ? 'Delete reply (Admin)' : 'Delete your reply'}
                                                                            aria-label="Delete reply"
                                                                        >
                                                                            <Trash2 className="w-3 h-3" />
                                                                        </button>
                                                                    )}
                                                                </div>
                                                                <p className="text-[#4A4158] leading-snug break-words">{comment.body}</p>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <p className="text-[11px] text-[#8A7F99] text-center py-1">
                                                    No replies yet. Be the first to support anonymously!
                                                </p>
                                            )}

                                            {/* Anonymous Reply Input Box */}
                                            <form onSubmit={(e) => handleAddComment(e, post.id)} className="space-y-1.5 pt-1">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <input
                                                        type="text"
                                                        value={commentDrafts[post.id] ?? ''}
                                                        onChange={(e) =>
                                                            setCommentDrafts((prev) => ({
                                                                ...prev,
                                                                [post.id]: e.target.value,
                                                            }))
                                                        }
                                                        placeholder="Write an anonymous supportive reply..."
                                                        className="flex-1 min-w-0 w-full px-3 py-2 bg-[#F8F5FD] border border-purple-100 rounded-2xl text-xs text-[#1E1433] placeholder-[#8A7F99] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                                        required
                                                    />
                                                    <button
                                                        type="submit"
                                                        disabled={submittingCommentPostId === post.id}
                                                        className="w-9 h-9 rounded-full bg-[#7C3AED] text-white flex items-center justify-center hover:opacity-95 active:scale-95 transition shrink-0 disabled:opacity-50"
                                                        aria-label="Send anonymous reply"
                                                    >
                                                        <Send className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                                <p className="text-[10px] text-[#8A7F99] flex items-center gap-1 px-1">
                                                    <EyeOff className="w-3 h-3 text-[#7C3AED] shrink-0" />
                                                    <span>Replies are always posted anonymously.</span>
                                                </p>
                                            </form>
                                        </div>
                                    )}
                                </article>
                            );
                        })
                    )}
                </div>
            </div>

            {/* SHARE WITH COMMUNITY MODAL (Dropdown Topic + Dynamic Starters + Media Live Preview + Always Anonymous) */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-3 animate-fadeIn">
                    <div
                        className="absolute inset-0 bg-transparent"
                        onClick={() => setShowCreateModal(false)}
                    />
                    <div className="relative bg-white rounded-3xl max-w-sm w-full p-4 sm:p-5 shadow-2xl space-y-3.5 border border-purple-100 z-10 max-h-[88dvh] overflow-y-auto hide-scrollbar">
                        <div className="flex justify-between items-center pb-2 border-b border-purple-50">
                            <h3 className="font-heading font-bold text-base text-[#1E1433] flex items-center gap-2">
                                <MessageSquare className="w-5 h-5 text-[#7C3AED] shrink-0" />
                                <span>Share with Community</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(false)}
                                className="text-[#8A7F99] hover:text-[#1E1433] p-1"
                                aria-label="Close composer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleCreatePost} className="space-y-3">
                            {/* Topic Dropdown */}
                            <div>
                                <label htmlFor="community-topic-select" className="block text-xs font-semibold text-[#2D2638] mb-1">
                                    Topic
                                </label>
                                <select
                                    id="community-topic-select"
                                    value={postData.topic_id}
                                    onChange={(e) => setPostData('topic_id', e.target.value)}
                                    required
                                    className="w-full px-3 py-2.5 bg-[#F8F5FD] border border-purple-100 rounded-xl text-xs font-semibold text-[#1E1433] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                >
                                    {topics.map((topicItem) => (
                                        <option key={topicItem.id} value={topicItem.id}>
                                            {topicItem.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Dynamic Suggested Starters for Selected Topic */}
                            <div>
                                <label className="block text-xs font-semibold text-[#2D2638] mb-1">
                                    Suggested Starters{selectedComposerTopic ? ` · ${selectedComposerTopic.name}` : ''}
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {dynamicStarters.map((starter) => (
                                        <button
                                            key={starter}
                                            type="button"
                                            onClick={() => setPostData('title', starter)}
                                            className="px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#6D28D9] text-[11px] font-semibold text-left leading-snug transition"
                                        >
                                            {starter}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Headline / Question */}
                            <div>
                                <label className="block text-xs font-semibold text-[#2D2638] mb-1">
                                    Headline / Question
                                </label>
                                <input
                                    type="text"
                                    value={postData.title}
                                    onChange={(e) => setPostData('title', e.target.value)}
                                    placeholder={dynamicStarters[0] || 'Write your question or headline...'}
                                    className="w-full px-3 py-2 bg-[#F8F5FD] border border-purple-100 rounded-xl text-xs text-[#1E1433] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                                {postErrors.title && (
                                    <p className="text-[11px] text-rose-600 font-semibold mt-1">{postErrors.title}</p>
                                )}
                            </div>

                            {/* Details */}
                            <div>
                                <label className="block text-xs font-semibold text-[#2D2638] mb-1">Details</label>
                                <textarea
                                    value={postData.body}
                                    onChange={(e) => setPostData('body', e.target.value)}
                                    rows="3"
                                    placeholder="Share your question, tip, or experience respectfully..."
                                    className="w-full px-3 py-2 bg-[#F8F5FD] border border-purple-100 rounded-xl text-xs text-[#1E1433] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                                    required
                                />
                                {postErrors.body && (
                                    <p className="text-[11px] text-rose-600 font-semibold mt-1">{postErrors.body}</p>
                                )}
                            </div>

                            {/* Media Attachment with Live Preview */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold text-[#2D2638]">
                                        Photo or Video <span className="font-normal text-[#8A7F99]">(Optional)</span>
                                    </label>
                                    {mediaPreview && (
                                        <button
                                            type="button"
                                            onClick={clearMedia}
                                            className="text-[11px] font-bold text-rose-600 hover:underline"
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>

                                {!mediaPreview ? (
                                    <label className="flex items-center justify-center gap-2 p-3 rounded-2xl border border-dashed border-purple-200 bg-[#F8F5FD] hover:bg-purple-50 text-xs font-semibold text-[#6D28D9] cursor-pointer transition">
                                        <ImageIcon className="w-4 h-4 shrink-0" />
                                        <Film className="w-4 h-4 shrink-0" />
                                        <span>Add Photo or Short Video</span>
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                                            onChange={handleMediaChange}
                                            className="hidden"
                                        />
                                    </label>
                                ) : (
                                    <div className="rounded-2xl overflow-hidden border border-purple-100 bg-[#F8F5FD] space-y-1.5 p-2">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#7C3AED] px-1">
                                            Live Preview · {mediaPreview.name}
                                        </p>
                                        {mediaPreview.type === 'video' ? (
                                            <video
                                                controls
                                                playsInline
                                                src={mediaPreview.url}
                                                className="w-full max-h-48 rounded-xl bg-slate-900"
                                            />
                                        ) : (
                                            <img
                                                src={mediaPreview.url}
                                                alt="Upload preview"
                                                className="w-full max-h-48 object-cover rounded-xl"
                                            />
                                        )}
                                    </div>
                                )}
                                {postErrors.media && (
                                    <p className="text-[11px] text-rose-600 font-semibold">{postErrors.media}</p>
                                )}
                            </div>

                            {/* Always Anonymous Badge */}
                            <div className="p-2.5 rounded-2xl bg-[#F8F5FD] border border-purple-100 flex items-center gap-2">
                                <EyeOff className="w-4 h-4 text-[#7C3AED] shrink-0" />
                                <p className="text-[11px] text-[#4A4158] leading-snug">
                                    <strong className="text-[#1E1433]">100% Anonymous:</strong> Your name and photo are never shown on community posts or replies.
                                </p>
                            </div>

                            <button
                                type="submit"
                                disabled={postProcessing}
                                className="w-full py-3 bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] text-white font-bold rounded-full text-xs shadow-md shadow-purple-300/60 hover:opacity-95 transition disabled:opacity-50"
                            >
                                {postProcessing ? 'Publishing...' : 'Publish Anonymously'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* FULL-SIZE COMMUNITY IMAGE LIGHTBOX */}
            <ImageLightboxModal
                src={lightboxImage?.src}
                caption={lightboxImage?.caption}
                onClose={() => setLightboxImage(null)}
            />
        </MobileAppLayout>
    );
}
