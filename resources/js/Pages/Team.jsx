import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    Building2,
    ChevronLeft,
    Code2,
    GraduationCap,
    LayoutDashboard,
    Moon,
    Palette,
    Sparkles,
} from 'lucide-react';

const LEADERSHIP = [
    {
        name: 'Play it Forward',
        role: 'Lead Organization',
        badge: 'Organization',
        icon: Building2,
        tint: 'bg-purple-100 text-[#7C3AED]',
    },
    {
        name: 'Kabamba Mutale',
        role: 'Instructor (Overall Supervisor)',
        badge: 'Supervisor',
        icon: GraduationCap,
        tint: 'bg-rose-100 text-rose-600',
    },
];

const TEAM_GROUPS = [
    {
        id: 'pm',
        title: 'Project Management',
        icon: LayoutDashboard,
        accent: 'bg-purple-50 text-[#7C3AED]',
        avatarBg: 'from-[#8B5CF6] to-[#7C3AED]',
        members: [
            {
                name: 'Tiffany Sibambo',
                role: 'Project Management Lead & Spokesperson',
            },
            {
                name: 'Elina Banda',
                role: 'Project Management Supervisor & PM–UX/UI Communicator',
            },
        ],
    },
    {
        id: 'uxui',
        title: 'UX/UI Design',
        icon: Palette,
        accent: 'bg-rose-50 text-rose-600',
        avatarBg: 'from-[#EC4899] to-[#F43F5E]',
        members: [
            {
                name: 'Natasha Mano Chileshe',
                role: 'UX/UI Lead & Developer',
            },
            {
                name: 'Taonga Ethel Ngoma',
                role: 'UX/UI Designer',
            },
            {
                name: 'Rashid Nchimunya',
                role: 'UX/UI Designer & Developer',
            },
        ],
    },
    {
        id: 'dev',
        title: 'Development',
        icon: Code2,
        accent: 'bg-indigo-50 text-indigo-600',
        avatarBg: 'from-[#6366F1] to-[#7C3AED]',
        members: [
            {
                name: 'Diana Mungala',
                role: 'Development Lead & Supervisor',
            },
            {
                name: 'Wendy Chilundu',
                role: 'Developer',
            },
            {
                name: 'Henry Museka',
                role: 'Developer',
            },
        ],
    },
];

function getInitials(name) {
    return (name || '?')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase();
}

function TeamContent() {
    return (
        <div className="space-y-5 pb-8">
            {/* Hero Intro Card */}
            <section className="rounded-[26px] bg-gradient-to-br from-[#7C3AED] via-[#8B5CF6] to-[#EC4899] p-5 text-white shadow-md space-y-2.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-bold">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Built with care in Zambia</span>
                </div>
                <h1 className="font-heading text-xl sm:text-2xl font-extrabold leading-tight">
                    Meet the Mwezi Team
                </h1>
                <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
                    The project managers, designers, developers, supervisor, and lead organization behind Mwezi&apos;s menstrual health &amp; dignity platform.
                </p>
            </section>

            {/* Lead Organization & Overall Supervision */}
            <section aria-labelledby="team-leadership-heading" className="space-y-2.5">
                <h2
                    id="team-leadership-heading"
                    className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]"
                >
                    Lead Organization &amp; Supervision
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {LEADERSHIP.map((item) => {
                        const Icon = item.icon;
                        return (
                            <div
                                key={item.name}
                                className="bg-white/90 backdrop-blur-xl rounded-[22px] p-4 border border-purple-100/80 shadow-2xs flex items-start gap-3"
                            >
                                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${item.tint}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#7C3AED] mb-0.5">
                                        {item.badge}
                                    </span>
                                    <h3 className="text-sm font-extrabold text-[#2D2638] leading-snug break-words">
                                        {item.name}
                                    </h3>
                                    <p className="text-xs text-[#6E637C] leading-snug mt-0.5">
                                        {item.role}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* Core Team Groups */}
            {TEAM_GROUPS.map((group) => {
                const GroupIcon = group.icon;
                return (
                    <section key={group.id} aria-labelledby={`team-group-${group.id}`} className="space-y-2.5">
                        <div className="flex items-center gap-2 px-1">
                            <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${group.accent}`}>
                                <GroupIcon className="w-4 h-4" />
                            </span>
                            <h2
                                id={`team-group-${group.id}`}
                                className="text-xs font-extrabold uppercase tracking-wider text-[#2D2638]"
                            >
                                {group.title}
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {group.members.map((member) => (
                                <div
                                    key={member.name}
                                    className="bg-white/90 backdrop-blur-xl rounded-[22px] p-3.5 border border-white shadow-2xs flex items-center gap-3"
                                >
                                    <div
                                        aria-hidden="true"
                                        className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${group.avatarBg} text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs`}
                                    >
                                        {getInitials(member.name)}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-sm font-bold text-[#2D2638] leading-snug break-words">
                                            {member.name}
                                        </h3>
                                        <p className="text-xs text-[#6E637C] leading-snug mt-0.5">
                                            {member.role}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}

export default function Team() {
    const { auth } = usePage().props;
    const isAuthenticated = Boolean(auth?.user);

    if (isAuthenticated) {
        return (
            <MobileAppLayout
                title="Mwezi Team"
                subtitle="Play it Forward & Builders"
                backUrl="/dashboard"
            >
                <Head title="Mwezi Team - Mwezi" />
                <TeamContent />
            </MobileAppLayout>
        );
    }

    return (
        <div className="min-h-[100dvh] bg-gradient-to-b from-[#F8F5FD] via-[#FDFBFF] to-[#F3ECFF] text-[#2D2638]">
            <Head title="Mwezi Team - Mwezi" />

            <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-purple-100/70 px-4 py-3 safe-top">
                <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5E546B] hover:text-[#7C3AED] transition"
                    >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Back</span>
                    </Link>
                    <div className="inline-flex items-center gap-2">
                        <span className="w-7 h-7 rounded-full bg-gradient-to-tr from-rose-400 via-pink-400 to-purple-500 flex items-center justify-center text-white">
                            <Moon className="w-4 h-4 fill-white/20" />
                        </span>
                        <span className="font-heading font-bold text-sm text-[#2D2638]">Mwezi Team</span>
                    </div>
                    <Link
                        href="/login"
                        className="px-3 py-1.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] transition"
                    >
                        Sign In
                    </Link>
                </div>
            </header>

            <main className="max-w-3xl mx-auto px-4 pt-5 pb-10 safe-bottom">
                <TeamContent />
            </main>
        </div>
    );
}
