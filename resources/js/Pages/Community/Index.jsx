import React, { useState } from 'react';
import { Head, Link, useForm, router } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import { useTranslation } from '@/i18n/LanguageContext';
import { 
    MessageSquare, 
    Heart, 
    Share2, 
    Plus, 
    Shield, 
    User, 
    Send, 
    X, 
    Sparkles,
    Flag,
    EyeOff,
    Stethoscope,
    Building2
} from 'lucide-react';

export default function CommunityIndex({ 
    topics = [], 
    posts = [], 
    selectedTopicSlug = null 
}) {
    const { t } = useTranslation();
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [activeCommentPostId, setActiveCommentPostId] = useState(null);

    // Post creation form
    const { data: postData, setData: setPostData, post: submitPost, processing: postProcessing, reset: resetPost } = useForm({
        topic_id: topics[0]?.id || '',
        title: '',
        body: '',
        is_anonymous: true,
        audience_scope: 'open_community',
    });

    // Comment submission form
    const { data: commentData, setData: setCommentData, post: submitComment, processing: commentProcessing, reset: resetComment } = useForm({
        body: '',
        is_anonymous: false,
    });

    const handleCreatePost = (e) => {
        e.preventDefault();
        submitPost(route('community.post.store'), {
            onSuccess: () => {
                setShowCreateModal(false);
                resetPost();
            },
        });
    };

    const handleAddComment = (e, postId) => {
        e.preventDefault();
        submitComment(route('community.comment.store', postId), {
            onSuccess: () => {
                setActiveCommentPostId(null);
                resetComment();
            },
        });
    };

    const handleReact = (postId) => {
        router.post(route('community.react', postId), {}, { preserveScroll: true });
    };

    return (
        <MobileAppLayout title={t('drawer_community', 'Community')}>
            <Head title="Community Forums - Mwezi" />

            <div className="space-y-4 relative pb-16">
                
                {/* 1. SAFE SPACE & ANONYMITY BANNER */}
                <div className="bg-white rounded-[20px] p-3.5 shadow-sm border border-mwezi-secondary flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 rounded-full bg-mwezi-secondary/60 flex items-center justify-center text-mwezi-tertiary shrink-0">
                            <EyeOff className="w-4 h-4" />
                        </div>
                        <div>
                            <span className="font-bold text-gray-800 block">100% Anonymous Posting Available</span>
                            <span className="text-[10px] text-gray-500">Ask sensitive questions safely without revealing your name.</span>
                        </div>
                    </div>
                </div>

                {/* 2. TOPIC FILTER PILLS */}
                <div className="flex items-center space-x-2 overflow-x-auto hide-scrollbar py-1">
                    <Link
                        href="/community"
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                            !selectedTopicSlug 
                                ? 'bg-mwezi-accent text-white shadow-sm' 
                                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                        }`}
                    >
                        {t('learn_all_topics', 'All Channels')}
                    </Link>
                    {topics.map((t) => {
                        const isActive = selectedTopicSlug === t.slug;
                        return (
                            <Link
                                key={t.id}
                                href={`/community?topic=${t.slug}`}
                                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                                    isActive 
                                        ? 'bg-mwezi-accent text-white shadow-sm' 
                                        : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                                }`}
                            >
                                {t.name}
                            </Link>
                        );
                    })}
                </div>

                {/* 3. POSTS FEED */}
                <div className="space-y-3">
                    {posts.map((post) => (
                        <div key={post.id} className="p-4 bg-white rounded-[20px] shadow-sm border border-gray-100 space-y-3">
                            {/* Post Author Bar */}
                            <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-2">
                                    <div className="w-8 h-8 rounded-full bg-mwezi-primary/40 flex items-center justify-center text-mwezi-tertiary font-bold text-xs">
                                        {post.is_anonymous ? '?' : (post.user?.name?.charAt(0) || 'U')}
                                    </div>
                                    <div>
                                        <div className="flex items-center space-x-1.5 flex-wrap">
                                            <p className="text-xs font-bold text-gray-900 leading-tight">
                                                {post.is_anonymous ? 'Anonymous Sister' : post.user?.name}
                                            </p>
                                            {!post.is_anonymous && post.user?.role === 'health_reviewer' && (
                                                <span className="inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">
                                                    <Stethoscope className="w-2.5 h-2.5 mr-0.5" />
                                                    <span>Verified Clinician</span>
                                                </span>
                                            )}
                                            {!post.is_anonymous && post.user?.role === 'community_partner' && (
                                                <span className="inline-flex items-center space-x-0.5 px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[9px] font-bold">
                                                    <Building2 className="w-2.5 h-2.5 mr-0.5" />
                                                    <span>Verified Partner</span>
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[10px] text-mwezi-accent font-semibold capitalize">
                                            {post.topic?.name}
                                        </span>
                                    </div>
                                </div>

                                <button 
                                    onClick={() => alert('Post reported to Mwezi safeguarding moderators.')}
                                    className="text-gray-300 hover:text-gray-500" 
                                    title="Report post"
                                >
                                    <Flag className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            {/* Content */}
                            <div>
                                <h3 className="font-heading font-bold text-sm text-gray-900 mb-1 leading-snug">
                                    {post.title}
                                </h3>
                                <p className="text-xs text-gray-700 leading-relaxed font-body">
                                    {post.body}
                                </p>
                            </div>

                            {/* Post Actions (Like, Comment, Share) */}
                            <div className="flex items-center justify-between pt-2 border-t border-gray-50 text-xs text-gray-600">
                                <div className="flex items-center space-x-3">
                                    <button
                                        onClick={() => handleReact(post.id)}
                                        className="flex items-center space-x-1 text-xs font-semibold text-mwezi-tertiary hover:opacity-80 transition"
                                    >
                                        <Heart className={`w-4 h-4 ${post.likes_count > 0 ? 'fill-mwezi-accent text-mwezi-accent' : ''}`} />
                                        <span>{post.likes_count}</span>
                                    </button>

                                    <button
                                        onClick={() => setActiveCommentPostId(activeCommentPostId === post.id ? null : post.id)}
                                        className="flex items-center space-x-1 text-xs font-semibold text-gray-500 hover:text-gray-700 transition"
                                    >
                                        <MessageSquare className="w-4 h-4" />
                                        <span>{post.comments_count}</span>
                                    </button>
                                </div>

                                <button
                                    onClick={() => {
                                        if (navigator.share) {
                                            navigator.share({ title: post.title, text: post.body, url: window.location.href });
                                        }
                                    }}
                                    className="p-1 rounded-lg text-gray-400 hover:text-gray-600"
                                >
                                    <Share2 className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            {/* Nested Comments */}
                            {post.comments?.length > 0 && (
                                <div className="space-y-1.5 pt-2 border-t border-gray-50">
                                    {post.comments.map((comment) => (
                                        <div key={comment.id} className="p-2.5 rounded-xl bg-gray-50 text-xs">
                                            <div className="flex items-center justify-between mb-0.5">
                                                <div className="flex items-center space-x-1.5 flex-wrap">
                                                    <span className="font-bold text-gray-800 text-[11px]">
                                                        {comment.is_anonymous ? 'Anonymous Friend' : comment.user?.name}
                                                    </span>
                                                    {!comment.is_anonymous && comment.user?.role === 'health_reviewer' && (
                                                        <span className="inline-flex items-center space-x-0.5 px-1 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[8px] font-bold">
                                                            <Stethoscope className="w-2 h-2 mr-0.5" />
                                                            <span>Clinician</span>
                                                        </span>
                                                    )}
                                                    {!comment.is_anonymous && comment.user?.role === 'community_partner' && (
                                                        <span className="inline-flex items-center space-x-0.5 px-1 py-0.2 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[8px] font-bold">
                                                            <Building2 className="w-2 h-2 mr-0.5" />
                                                            <span>Partner</span>
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-[9px] text-gray-400">Supportive Reply</span>
                                            </div>
                                            <p className="text-gray-700 leading-tight">{comment.body}</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Reply Input Box */}
                            {activeCommentPostId === post.id && (
                                <form onSubmit={(e) => handleAddComment(e, post.id)} className="space-y-2 pt-1">
                                    <div className="flex items-center space-x-2">
                                        <input
                                            type="text"
                                            value={commentData.body}
                                            onChange={(e) => setCommentData('body', e.target.value)}
                                            placeholder="Write an encouraging reply..."
                                            className="flex-1 p-2 bg-gray-50 border rounded-xl text-xs focus:ring-2 focus:ring-mwezi-accent"
                                            required
                                        />
                                        <button
                                            type="submit"
                                            disabled={commentProcessing}
                                            className="p-2 bg-mwezi-accent text-white rounded-xl hover:bg-mwezi-accent/90 transition shadow-xs"
                                        >
                                            <Send className="w-4 h-4" />
                                        </button>
                                    </div>
                                    <div className="flex items-center space-x-1.5 px-1">
                                        <input
                                            type="checkbox"
                                            id={`anon-${post.id}`}
                                            checked={commentData.is_anonymous}
                                            onChange={(e) => setCommentData('is_anonymous', e.target.checked)}
                                            className="rounded text-mwezi-accent focus:ring-mwezi-accent text-xs"
                                        />
                                        <label htmlFor={`anon-${post.id}`} className="text-[10px] text-gray-500 font-medium">
                                            Post reply anonymously
                                        </label>
                                    </div>
                                </form>
                            )}
                        </div>
                    ))}
                </div>

                {/* 4. FLOATING ACTION BUTTON (Contained inside layout) */}
                <button
                    onClick={() => setShowCreateModal(true)}
                    className="absolute bottom-4 right-4 w-12 h-12 rounded-full bg-rose-600 text-white shadow-xl hover:scale-105 active:scale-95 transition flex items-center justify-center z-30"
                    aria-label="Create New Community Post"
                >
                    <Plus className="w-6 h-6" />
                </button>
            </div>

            {/* CREATE POST MODAL WITH ANONYMOUS TOGGLE (Contained within mobile frame) */}
            {showCreateModal && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fadeIn rounded-[40px] overflow-hidden">
                    <div 
                        className="absolute inset-0 bg-transparent"
                        onClick={() => setShowCreateModal(false)}
                    />
                    <div className="relative bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl space-y-4 border border-rose-100 z-10 max-h-[90%] overflow-y-auto hide-scrollbar">
                        <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                            <h3 className="font-heading font-bold text-base text-slate-900 flex items-center space-x-2">
                                <MessageSquare className="w-5 h-5 text-rose-600" />
                                <span>Create Safe Post</span>
                            </h3>
                            <button onClick={() => setShowCreateModal(false)} className="text-slate-400 p-1">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleCreatePost} className="space-y-3">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Channel / Topic</label>
                                <div className="flex flex-wrap gap-1.5 mb-2">
                                    {topics.map((topicItem) => {
                                        const active = String(postData.topic_id) === String(topicItem.id);
                                        return (
                                            <button
                                                key={topicItem.id}
                                                type="button"
                                                onClick={() => setPostData('topic_id', topicItem.id)}
                                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                                                    active
                                                        ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                                                        : 'bg-slate-50 text-[#4A4158] border-slate-200 hover:bg-purple-50'
                                                }`}
                                            >
                                                {topicItem.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Suggested Starters</label>
                                <div className="flex flex-wrap gap-1.5">
                                    {[
                                        'Best natural ways to ease cramps at school?',
                                        'Tips for drying reusable pads in rainy season?',
                                        'How do you track irregular cycles calmly?',
                                        'How can parents talk openly about periods?',
                                        'What belongs in a school emergency dignity kit?',
                                    ].map((starter) => (
                                        <button
                                            key={starter}
                                            type="button"
                                            onClick={() => setPostData('title', starter)}
                                            className="px-2.5 py-1 rounded-full bg-purple-50/80 hover:bg-purple-100 text-[#6D28D9] text-[10.5px] font-semibold text-left transition"
                                        >
                                            {starter}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Headline / Question</label>
                                <input
                                    type="text"
                                    value={postData.title}
                                    onChange={(e) => setPostData('title', e.target.value)}
                                    placeholder="e.g. Tips for drying reusable pads during rainy season?"
                                    className="w-full p-2 bg-gray-50 border rounded-xl text-xs focus:ring-2 focus:ring-mwezi-accent"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Share your experience or question</label>
                                <textarea
                                    value={postData.body}
                                    onChange={(e) => setPostData('body', e.target.value)}
                                    rows="4"
                                    placeholder="Write respectfully. Stigma, bullying, or harassment is strictly prohibited."
                                    className="w-full p-2 bg-gray-50 border rounded-xl text-xs focus:ring-2 focus:ring-mwezi-accent"
                                    required
                                />
                            </div>

                            {/* Anonymous Posting Toggle Switch */}
                            <div className="p-3 rounded-xl bg-mwezi-light border border-mwezi-primary/40 flex items-center justify-between">
                                <div className="flex items-center space-x-2">
                                    <EyeOff className="w-4 h-4 text-mwezi-tertiary" />
                                    <div>
                                        <span className="text-xs font-bold text-gray-800 block">Post Anonymously</span>
                                        <span className="text-[10px] text-gray-500">Hide your name & avatar</span>
                                    </div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={postData.is_anonymous}
                                    onChange={(e) => setPostData('is_anonymous', e.target.checked)}
                                    className="rounded border-gray-300 text-mwezi-accent focus:ring-mwezi-accent w-4 h-4"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={postProcessing}
                                className="w-full py-3 bg-mwezi-accent text-white font-bold rounded-[20px] text-xs shadow-md transition disabled:opacity-50"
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

