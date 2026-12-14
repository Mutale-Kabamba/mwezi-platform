import React, { useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    Building2,
    Check,
    ChevronLeft,
    Code2,
    GraduationCap,
    LayoutDashboard,
    Moon,
    Palette,
    Sparkles,
} from 'lucide-react';

const ALL_GROUPS = 'all';

const LEADERSHIP = [
    {
        name: 'Play it Forward',
        role: 'Lead Organization',
        badge: 'Lead Organization',
        icon: Building2,
        cardTone: 'bg-m3-secondary-container text-m3-on-secondary-container',
        iconTone: 'bg-m3-surface-container-lowest text-m3-secondary',
    },
    {
        name: 'Kabamba Mutale',
        role: 'Instructor (Overall Supervisor)',
        badge: 'Overall Supervisor',
        icon: GraduationCap,
        cardTone: 'bg-m3-tertiary-container text-m3-on-tertiary-container',
        iconTone: 'bg-m3-surface-container-lowest text-m3-tertiary',
    },
];

const TEAM_GROUPS = [
    {
        id: 'pm',
        title: 'Project Management',
        icon: LayoutDashboard,
        badgeTone: 'bg-m3-primary-container text-m3-on-primary-container',
        avatarTone: 'bg-m3-primary-container text-m3-on-primary-container',
        avatarShape: 'rounded-full',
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
        badgeTone: 'bg-m3-secondary-container text-m3-on-secondary-container',
        avatarTone: 'bg-m3-secondary-container text-m3-on-secondary-container',
        avatarShape: 'rounded-m3-lg-inc',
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
        badgeTone: 'bg-m3-tertiary-container text-m3-on-tertiary-container',
        avatarTone: 'bg-m3-tertiary-container text-m3-on-tertiary-container',
        avatarShape: 'rounded-m3-md',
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
    const [activeGroup, setActiveGroup] = useState(ALL_GROUPS);

    const totalMembers = TEAM_GROUPS.reduce((sum, group) => sum + group.members.length, 0);
    const visibleGroups = activeGroup === ALL_GROUPS
        ? TEAM_GROUPS
        : TEAM_GROUPS.filter((group) => group.id === activeGroup);

    const filterChips = [
        { id: ALL_GROUPS, label: 'All', count: totalMembers },
        ...TEAM_GROUPS.map((group) => ({
            id: group.id,
            label: group.title,
            count: group.members.length,
        })),
    ];

    return (
        <div className="space-y-6 pb-8">
            {/* M3 Expressive Hero Surface (solid tonal primary container, zero gradient) */}
            <section
                aria-labelledby="mwezi-team-hero"
                className="rounded-m3-xl-inc bg-m3-primary-container text-m3-on-primary-container p-6 space-y-3"
            >
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-m3-surface-container-lowest text-m3-primary text-m3-label-m">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Built with care in Zambia</span>
                </span>
                <h1 id="mwezi-team-hero" className="text-m3-headline-m text-m3-on-primary-container">
                    Meet the Mwezi Team
                </h1>
                <p className="text-m3-body-m text-m3-on-primary-container/85 max-w-xl">
                    The project managers, designers, developers, overall supervisor, and lead organization behind Mwezi&apos;s menstrual health &amp; dignity platform.
                </p>
            </section>

            {/* Lead Organization & Overall Supervision (M3 Expressive tonal cards) */}
            <section aria-labelledby="team-leadership-heading" className="space-y-3">
                <h2
                    id="team-leadership-heading"
                    className="px-1 text-m3-title-s text-m3-on-surface-variant"
                >
                    Lead Organization &amp; Supervision
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {LEADERSHIP.map((item) => {
                        const Icon = item.icon;
                        return (
                            <div
                                key={item.name}
                                className={`rounded-m3-xl p-4 flex items-start gap-3.5 ${item.cardTone}`}
                            >
                                <div
                                    className={`w-12 h-12 rounded-m3-lg-inc flex items-center justify-center shrink-0 ${item.iconTone}`}
                                    aria-hidden="true"
                                >
                                    <Icon className="w-5 h-5" />
                                </div>
                                <div className="min-w-0 flex-1 space-y-0.5">
                                    <span className="text-m3-label-m opacity-80 block">
                                        {item.badge}
                                    </span>
                                    <h3 className="text-m3-title-m font-bold break-words">
                                        {item.name}
                                    </h3>
                                    <p className="text-m3-body-s opacity-85">
                                        {item.role}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* M3 Expressive Filter Chips (shape-morph from m3-sm to full pill when selected) */}
            <div
                role="group"
                aria-label="Filter team by discipline"
                className="-mx-1 px-1 flex gap-2 overflow-x-auto hide-scrollbar"
            >
                {filterChips.map((chip) => {
                    const isSelected = activeGroup === chip.id;
                    return (
                        <button
                            key={chip.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setActiveGroup(chip.id)}
                            className={`shrink-0 inline-flex items-center gap-1.5 min-h-10 px-4 text-m3-label-l whitespace-nowrap transition-all duration-m3-short ease-m3-spatial active:scale-95 ${
                                isSelected
                                    ? 'rounded-full bg-m3-secondary-container text-m3-on-secondary-container'
                                    : 'rounded-m3-sm border border-m3-outline text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08]'
                            }`}
                        >
                            {isSelected && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                            <span>{chip.label}</span>
                            <span className="opacity-70">{chip.count}</span>
                        </button>
                    );
                })}
            </div>

            {/* Core Team Groups */}
            <div className="space-y-6">
                {visibleGroups.map((group) => {
                    const GroupIcon = group.icon;
                    return (
                        <section
                            key={group.id}
                            aria-labelledby={`team-group-${group.id}`}
                            className="space-y-3"
                        >
                            <div className="flex items-center gap-2.5 px-1">
                                <span
                                    className={`w-8 h-8 ${group.avatarShape} flex items-center justify-center shrink-0 ${group.badgeTone}`}
                                    aria-hidden="true"
                                >
                                    <GroupIcon className="w-4 h-4" />
                                </span>
                                <h2
                                    id={`team-group-${group.id}`}
                                    className="text-m3-title-m text-m3-on-surface"
                                >
                                    {group.title}
                                </h2>
                                <span className="text-m3-label-m text-m3-on-surface-variant">
                                    {group.members.length}
                                </span>
                            </div>

                            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {group.members.map((member) => (
                                    <li
                                        key={member.name}
                                        className="rounded-m3-xl bg-m3-surface-container-low border border-m3-outline-variant/60 p-4 flex items-center gap-3.5 transition-colors duration-m3-short ease-m3-standard hover:bg-m3-surface-container"
                                    >
                                        <div
                                            aria-hidden="true"
                                            className={`w-12 h-12 ${group.avatarShape} ${group.avatarTone} font-bold text-m3-title-s flex items-center justify-center shrink-0`}
                                        >
                                            {getInitials(member.name)}
                                        </div>
                                        <div className="min-w-0 flex-1 space-y-0.5">
                                            <h3 className="text-m3-title-m text-m3-on-surface break-words">
                                                {member.name}
                                            </h3>
                                            <p className="text-m3-body-s text-m3-on-surface-variant">
                                                {member.role}
                                            </p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    );
                })}
            </div>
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
        <div className="min-h-[100dvh] bg-m3-surface text-m3-on-surface">
            <Head title="Mwezi Team - Mwezi" />

            <header className="sticky top-0 z-30 bg-m3-surface/95 backdrop-blur-md border-b border-m3-outline-variant/70 px-4 py-3 safe-top">
                <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1 min-h-10 px-2 -ml-2 rounded-full text-m3-label-l text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08] hover:text-m3-on-surface transition-colors duration-m3-short"
                    >
                        <ChevronLeft className="w-5 h-5" />
                        <span>Back</span>
                    </Link>
                    <div className="inline-flex items-center gap-2">
                        <span className="w-8 h-8 rounded-full bg-m3-primary-container text-m3-primary flex items-center justify-center">
                            <Moon className="w-4 h-4 fill-current/15" />
                        </span>
                        <span className="text-m3-title-m text-m3-on-surface">Mwezi Team</span>
                    </div>
                    <Link
                        href="/login"
                        className="inline-flex items-center justify-center min-h-10 px-4 rounded-full bg-m3-primary text-m3-on-primary text-m3-label-l hover:opacity-95 active:scale-95 transition"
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
