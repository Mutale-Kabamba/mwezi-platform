import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { ChevronLeft, ShieldCheck, Lock, FileText } from 'lucide-react';
import { LunaFloralBackdrop, MweziMoonIcon } from '@/Components/LunaSideDrawer';

const DOCS = {
    terms: {
        title: 'Terms & Conditions',
        shortTitle: 'T&Cs',
        updated: 'Effective November 2026',
        icon: FileText,
        sections: [
            {
                heading: '1. Purpose of Mwezi',
                body: 'Mwezi is a menstrual health education, cycle tracking, Luna AI guidance, and community supply-access platform designed for dignity and safety. Information provided through guides and Luna AI is for educational and supportive purposes and does not replace emergency or clinical medical diagnosis.',
            },
            {
                heading: '2. Eligibility & Age-Tiered Access',
                body: 'Accounts are structured by age tier and role. Early-teen learners (ages 10–13) receive age-appropriate educational content with enhanced safeguarding controls. Minors do not have access to commercial checkout or external sharing features.',
            },
            {
                heading: '3. Community Standards & Safeguarding',
                body: 'Users agree to treat community spaces with respect, refrain from harassment or medical misinformation, and protect the privacy of others. Verified healthcare reviewers and administrators moderate published guides and community spaces.',
            },
            {
                heading: '4. Supply Requests & Hub Pickups',
                body: 'Emergency dignity kits and free sanitary supplies are fulfilled by verified school, NGO, and community distribution hubs subject to local stock availability.',
            },
        ],
    },
    privacy: {
        title: 'Privacy Policy',
        shortTitle: 'Privacy',
        updated: 'Effective November 2026',
        icon: Lock,
        sections: [
            {
                heading: '1. Confidential Health Information',
                body: 'Your cycle logs, symptom entries, moods, and Luna AI consultations are strictly private. We never sell personal health data or share identifiable cycle records with advertisers or third parties.',
            },
            {
                heading: '2. Consent-Based Trusted Circle',
                body: 'Parents, guardians, or partners can only view shared readiness summaries if you explicitly invite them and grant permission. You can modify or revoke Trusted Circle permissions at any time.',
            },
            {
                heading: '3. Discreet Mode & Quick Exit',
                body: 'Mwezi includes a 1-tap Discreet Study Mode (ESC) and optional 4-digit PIN lock to protect your screen privacy on shared family or school devices.',
            },
            {
                heading: '4. Your Rights & Account Deletion',
                body: 'You may update your profile, clear Luna AI chat history, reset learning progress, or permanently delete your account and associated personal logs from Profile & Privacy Settings.',
            },
        ],
    },
    'data-protection': {
        title: 'Data Protection',
        shortTitle: 'Data Protection',
        updated: 'Zambia Data Protection Act No. 3 of 2021',
        icon: ShieldCheck,
        sections: [
            {
                heading: '1. Zero Data Leakage Architecture',
                body: 'Monitoring & Evaluation (M&E) impact dashboards only aggregate anonymized, district-level metrics (such as educational module completions and hub supply fulfillment rates) with zero personally identifiable information.',
            },
            {
                heading: '2. Encryption & Secure Storage',
                body: 'Sensitive health records, PIN codes, and private communications are protected using industry-standard hashing, TLS transport security, and strict role-based access controls.',
            },
            {
                heading: '3. Purpose Limitation & Minimization',
                body: 'We collect only the minimum information required to deliver cycle predictions, localized health guidance, and discreet hub supply pickup codes.',
            },
            {
                heading: '4. Regulatory Alignment & Contact',
                body: 'Mwezi aligns with the Zambia Data Protection Act No. 3 of 2021 and adolescent health safeguarding best practices. For data protection inquiries or removal requests, contact our safeguarding desk via the in-app Support Hub.',
            },
        ],
    },
};

export default function LegalDocument({ type = 'terms' }) {
    const doc = DOCS[type] || DOCS.terms;
    const Icon = doc.icon;

    return (
        <div className="relative min-h-app-screen w-full overflow-hidden bg-[#F8EAE6] flex items-center justify-center p-0 xl:p-6 font-sans selection:bg-purple-200/60 selection:text-[#2D2638]">
            <Head title={`${doc.title} - Mwezi`} />

            {/* Ambient Soft Pastel Mesh Background */}
            <div className="pointer-events-none fixed inset-0 overflow-hidden">
                <div className="absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full bg-[#FADCD3] opacity-90 blur-3xl" />
                <div className="absolute top-1/4 -right-28 h-[460px] w-[460px] rounded-full bg-[#D8C2FA] opacity-75 blur-3xl" />
                <div className="absolute -bottom-32 left-1/4 h-[440px] w-[440px] rounded-full bg-[#F3D2E5] opacity-85 blur-3xl" />
                <div className="absolute bottom-10 right-10 h-[300px] w-[300px] rounded-full bg-[#E5D4FC] opacity-70 blur-3xl" />
            </div>

            <div className="relative z-10 w-full xl:max-w-[440px] h-app-screen xl:h-auto xl:max-h-[90dvh] rounded-none xl:rounded-[36px] bg-white/60 backdrop-blur-2xl border-0 xl:border xl:border-white/85 shadow-none xl:shadow-[0_24px_60px_-15px_rgba(92,71,112,0.16)] flex flex-col overflow-hidden">
                <LunaFloralBackdrop />

                {/* Top Header */}
                <div className="relative z-10 flex items-center justify-between px-5 safe-top pb-3 border-b border-white/80 shrink-0">
                    <Link
                        href="/"
                        className="w-9 h-9 rounded-full bg-white/85 hover:bg-white border border-white flex items-center justify-center text-[#5E546B] hover:text-[#2D2638] transition active:scale-95"
                        aria-label="Back"
                    >
                        <ChevronLeft className="w-5 h-5" />
                    </Link>

                    <div className="inline-flex items-center space-x-1.5">
                        <MweziMoonIcon className="w-5 h-5" />
                        <span className="text-sm font-bold text-[#2D2638]">Mwezi Legal</span>
                    </div>

                    <div className="w-9" />
                </div>

                {/* Switcher Tabs */}
                <div className="relative z-10 px-5 pt-3 pb-2 shrink-0">
                    <div className="grid grid-cols-3 gap-1.5 bg-white/60 p-1 rounded-full border border-white">
                        {[
                            { key: 'terms', label: 'T&Cs', href: '/terms' },
                            { key: 'privacy', label: 'Privacy', href: '/privacy' },
                            { key: 'data-protection', label: 'Data Protection', href: '/data-protection' },
                        ].map((tab) => (
                            <Link
                                key={tab.key}
                                href={tab.href}
                                className={`py-1.5 px-2 rounded-full text-center text-[10.5px] font-semibold leading-tight flex items-center justify-center transition ${
                                    type === tab.key
                                        ? 'bg-[#7C3AED] text-white shadow-2xs'
                                        : 'text-[#6E637C] hover:text-[#2D2638]'
                                }`}
                            >
                                {tab.label}
                            </Link>
                        ))}
                    </div>
                </div>

                {/* Scrollable Legal Content */}
                <div className="relative z-10 flex-1 overflow-y-auto px-5 py-4 space-y-4 hide-scrollbar">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-2xl bg-purple-100/80 text-[#7C3AED] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-base font-bold text-[#2D2638] leading-tight">
                                {doc.title}
                            </h1>
                            <p className="text-[11px] text-[#7A6F8A] mt-0.5">{doc.updated}</p>
                        </div>
                    </div>

                    <div className="space-y-3">
                        {doc.sections.map((section, idx) => (
                            <div
                                key={idx}
                                className="p-4 rounded-2xl bg-white/80 border border-white shadow-2xs space-y-1.5"
                            >
                                <h2 className="text-xs font-bold text-[#2D2638]">
                                    {section.heading}
                                </h2>
                                <p className="text-xs text-[#5E546B] leading-relaxed">
                                    {section.body}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
