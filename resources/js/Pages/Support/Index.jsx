import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import PartnerLogo from '@/Components/PartnerLogo';
import PartnerDetailsModal from '@/Components/PartnerDetailsModal';
import { useTranslation } from '@/i18n/LanguageContext';
import * as Accordion from '@radix-ui/react-accordion';
import {
    BriefcaseMedical,
    ChevronDown,
    ChevronRight,
    HelpCircle,
    LifeBuoy,
    MapPin,
    MessageSquare,
    X,
} from 'lucide-react';

// Below this many partners the strip stays still (duplicating a short list looks repetitive)
const MIN_PARTNERS_TO_SLIDE = 4;

export default function SupportIndex({ faqs = [], activeRequests = [], partners = [] }) {
    const { t } = useTranslation();
    const [showTicketModal, setShowTicketModal] = useState(false);
    const [selectedPartner, setSelectedPartner] = useState(null);
    const isPartnerStripSliding = partners.length >= MIN_PARTNERS_TO_SLIDE;

    const { data, setData, post, processing, reset } = useForm({
        subject: '',
        description: '',
        channel: 'live_chat',
        priority: 'normal',
    });

    const submitTicket = (e) => {
        e.preventDefault();
        post(route('support.ticket.store'), {
            onSuccess: () => {
                setShowTicketModal(false);
                reset();
            },
        });
    };

    const quickLinks = [
        { href: '/support/request', icon: BriefcaseMedical, label: t('support_request_btn', 'Request Emergency Supplies') },
        { href: '/support/map', icon: MapPin, label: t('support_map_btn', 'Find Free Pad Hubs & Clinics') },
    ];

    const renderPartnerRow = (isClone = false) => (
        <ul
            className={`flex shrink-0 items-start gap-6 pr-6 ${isClone ? 'mwezi-marquee-clone' : ''}`}
            aria-hidden={isClone || undefined}
        >
            {partners.map((partner) => (
                <li key={partner.id} className="w-24 shrink-0">
                    <PartnerLogo
                        partner={partner}
                        onSelect={setSelectedPartner}
                        className="w-full"
                        {...(isClone ? { tabIndex: -1 } : {})}
                    />
                </li>
            ))}
        </ul>
    );

    return (
        <MobileAppLayout title={t('support_title', 'Support & Hubs')}>
            <Head title="Get Support & FAQ - Mwezi" />

            <div className="space-y-6">
                {/* 1. VERIFIED PARTNERS: borderless sliding logos */}
                <section aria-labelledby="verified-partners-heading" className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                        <h2 id="verified-partners-heading" className="text-m3-title-s text-m3-on-surface">
                            Verified Partners
                        </h2>
                        {partners.length > 0 && (
                            <Link
                                href={route('support.partners')}
                                className="inline-flex items-center min-h-10 px-3 -mr-3 rounded-full text-m3-label-l text-m3-primary hover:bg-m3-primary/[0.08] transition"
                            >
                                View All
                            </Link>
                        )}
                    </div>

                    {partners.length === 0 ? (
                        <p className="px-1 text-m3-body-s text-m3-on-surface-variant">
                            Verified partners will appear here once approved by the Mwezi team.
                        </p>
                    ) : isPartnerStripSliding ? (
                        <div
                            className="mwezi-marquee"
                            style={{ '--marquee-duration': `${Math.max(20, partners.length * 5)}s` }}
                        >
                            <div className="mwezi-marquee-track flex w-max">
                                {renderPartnerRow()}
                                {renderPartnerRow(true)}
                            </div>
                        </div>
                    ) : (
                        <div className="overflow-x-auto hide-scrollbar">{renderPartnerRow()}</div>
                    )}
                </section>

                {/* 2. MINIMAL QUICK LINKS */}
                <nav aria-label="Supplies and hubs">
                    <ul className="divide-y divide-m3-outline-variant border-y border-m3-outline-variant">
                        {quickLinks.map(({ href, icon: Icon, label }) => (
                            <li key={href}>
                                <Link
                                    href={href}
                                    prefetch="hover"
                                    className="flex items-center gap-3 min-h-14 px-1 text-m3-body-l text-m3-on-surface hover:bg-m3-on-surface/[0.04] transition"
                                >
                                    <Icon className="w-5 h-5 text-m3-primary shrink-0" />
                                    <span className="flex-1">{label}</span>
                                    <ChevronRight className="w-5 h-5 text-m3-on-surface-variant shrink-0" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>

                {/* 3. FAQ: whole section collapsed by default, one question open at a time inside */}
                <Accordion.Root type="single" collapsible>
                    <Accordion.Item value="faq-section" className="border-b border-m3-outline-variant">
                        <Accordion.Header asChild>
                            <h2>
                                <Accordion.Trigger className="group w-full flex items-center gap-3 min-h-14 px-1 text-left text-m3-title-s text-m3-on-surface">
                                    <HelpCircle className="w-5 h-5 text-m3-primary shrink-0" />
                                    <span className="flex-1">
                                        Frequently asked questions
                                        {faqs.length > 0 && <span className="text-m3-on-surface-variant font-normal"> ({faqs.length})</span>}
                                    </span>
                                    <ChevronDown className="w-5 h-5 text-m3-on-surface-variant shrink-0 transition-transform duration-m3-short group-data-[state=open]:rotate-180" />
                                </Accordion.Trigger>
                            </h2>
                        </Accordion.Header>
                        <Accordion.Content className="pb-3">
                            {faqs.length === 0 ? (
                                <p className="px-1 pb-2 text-m3-body-m text-m3-on-surface-variant">No questions yet.</p>
                            ) : (
                                <Accordion.Root type="single" collapsible className="divide-y divide-m3-outline-variant/60">
                                    {faqs.map((faq) => (
                                        <Accordion.Item key={faq.id} value={`faq-${faq.id}`}>
                                            <Accordion.Header>
                                                <Accordion.Trigger className="group w-full flex items-center justify-between gap-3 min-h-12 py-2 pl-9 pr-1 text-left text-m3-body-m font-medium text-m3-on-surface">
                                                    <span>{faq.question}</span>
                                                    <ChevronDown className="w-4 h-4 text-m3-on-surface-variant shrink-0 transition-transform duration-m3-short group-data-[state=open]:rotate-180" />
                                                </Accordion.Trigger>
                                            </Accordion.Header>
                                            <Accordion.Content className="pl-9 pr-1 pb-3 text-m3-body-m text-m3-on-surface-variant leading-relaxed">
                                                {faq.answer}
                                            </Accordion.Content>
                                        </Accordion.Item>
                                    ))}
                                </Accordion.Root>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowTicketModal(true)}
                                className="mt-2 ml-7 inline-flex items-center gap-1.5 min-h-10 px-3 rounded-full text-m3-label-l text-m3-primary hover:bg-m3-primary/[0.08] transition"
                            >
                                <LifeBuoy className="w-4 h-4" />
                                <span>Still need help? Contact helpdesk</span>
                            </button>
                        </Accordion.Content>
                    </Accordion.Item>
                </Accordion.Root>

                {/* 4. MY RECENT REQUESTS */}
                {activeRequests.length > 0 && (
                    <section aria-labelledby="recent-requests-heading" className="space-y-1">
                        <h2 id="recent-requests-heading" className="px-1 text-m3-title-s text-m3-on-surface">
                            My recent requests
                        </h2>
                        <ul className="divide-y divide-m3-outline-variant">
                            {activeRequests.map((req) => (
                                <li key={req.id} className="flex items-center justify-between gap-3 py-3 px-1">
                                    <div className="min-w-0">
                                        <p className="text-m3-body-m font-medium text-m3-on-surface capitalize">
                                            {req.request_type.replace('_', ' ')}
                                        </p>
                                        <p className="text-m3-body-s text-m3-on-surface-variant leading-snug break-words">
                                            <span className="font-mono">{req.request_code}</span> · {req.hub?.organization_name || 'Community Hub'}
                                        </p>
                                    </div>
                                    <span className="shrink-0 px-2.5 py-1 rounded-full bg-m3-secondary-container text-m3-on-secondary-container text-m3-label-s capitalize">
                                        {req.status.replace('_', ' ')}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>

            <PartnerDetailsModal partner={selectedPartner} onClose={() => setSelectedPartner(null)} />

            {/* HELPDESK TICKET MODAL */}
            {showTicketModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-[24px] max-w-sm w-full p-5 shadow-2xl space-y-4">
                        <div className="flex justify-between items-center pb-2 border-b">
                            <h3 className="font-heading font-bold text-base text-mwezi-tertiary flex items-center space-x-2">
                                <MessageSquare className="w-5 h-5 text-mwezi-accent" />
                                <span>Mwezi Support Helpdesk</span>
                            </h3>
                            <button onClick={() => setShowTicketModal(false)} className="text-gray-400">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={submitTicket} className="space-y-3">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Subject</label>
                                <input
                                    type="text"
                                    value={data.subject}
                                    onChange={(e) => setData('subject', e.target.value)}
                                    placeholder="e.g. Free pad availability query"
                                    className="w-full p-2 bg-gray-50 border rounded-xl text-xs focus:ring-2 focus:ring-mwezi-accent"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">Support Channel</label>
                                <select
                                    value={data.channel}
                                    onChange={(e) => setData('channel', e.target.value)}
                                    className="w-full p-2 bg-gray-50 border rounded-xl text-xs font-medium"
                                >
                                    <option value="live_chat">In-App Live Chat Response</option>
                                    <option value="email_support">Email Response</option>
                                    <option value="helpline_callback">Phone Helpline Callback</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">How can we assist you?</label>
                                <textarea
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                    rows="3"
                                    placeholder="Describe what you need support with..."
                                    className="w-full p-2 bg-gray-50 border rounded-xl text-xs focus:ring-2 focus:ring-mwezi-accent"
                                    required
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full py-2.5 bg-mwezi-accent text-white font-bold rounded-[20px] text-xs shadow-md transition disabled:opacity-50"
                            >
                                {processing ? 'Submitting...' : 'Submit Support Ticket'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </MobileAppLayout>
    );
}

