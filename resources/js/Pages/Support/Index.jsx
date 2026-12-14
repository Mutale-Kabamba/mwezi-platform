import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import AppModal from '@/Components/AppModal';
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
} from 'lucide-react';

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
        {
            href: '/support/request',
            icon: BriefcaseMedical,
            label: t('support_request_btn', 'Request Emergency Supplies'),
            sub: 'Free pads & discreet vouchers',
            tone: 'bg-m3-primary-container text-m3-on-primary-container',
        },
        {
            href: '/support/map',
            icon: MapPin,
            label: t('support_map_btn', 'Find Free Pad Hubs & Clinics'),
            sub: 'Live stock across Zambia',
            tone: 'bg-m3-tertiary-container text-m3-on-tertiary-container',
        },
    ];

    const renderPartnerRow = (isClone = false) => (
        <ul
            className={`flex shrink-0 items-start gap-5 pr-5 ${isClone ? 'mwezi-marquee-clone' : ''}`}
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
        <MobileAppLayout title={t('support_title', 'Support & Hubs')} subtitle="Free supplies, hubs & helpdesk">
            <Head title="Get Support & FAQ - Mwezi" />

            <div className="space-y-4 pb-6">
                {/* 1. COMPACT M3 EXPRESSIVE ACTION TILES */}
                <nav aria-label="Supplies and hubs" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {quickLinks.map(({ href, icon: Icon, label, sub, tone }) => (
                        <Link
                            key={href}
                            href={href}
                            prefetch="hover"
                            className={`rounded-m3-xl p-3.5 flex items-center gap-3 transition-transform duration-m3-short ease-m3-spatial active:scale-[0.98] ${tone}`}
                        >
                            <span className="w-10 h-10 rounded-m3-md bg-m3-surface-container-lowest/80 flex items-center justify-center shrink-0">
                                <Icon className="w-5 h-5" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-m3-title-s leading-snug">{label}</p>
                                <p className="text-m3-body-s opacity-80 leading-snug">{sub}</p>
                            </div>
                            <ChevronRight className="w-4 h-4 shrink-0 opacity-75" />
                        </Link>
                    ))}
                </nav>

                {/* 2. VERIFIED PARTNERS */}
                <section aria-labelledby="verified-partners-heading" className="rounded-m3-xl bg-m3-surface-container-low border border-m3-outline-variant/60 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                        <h2 id="verified-partners-heading" className="text-m3-title-s text-m3-on-surface">
                            Verified Partners
                        </h2>
                        {partners.length > 0 && (
                            <Link
                                href={route('support.partners')}
                                className="inline-flex items-center min-h-8 px-3 -mr-1.5 rounded-full text-m3-label-m text-m3-primary hover:bg-m3-primary/[0.08] transition"
                            >
                                View all
                            </Link>
                        )}
                    </div>

                    {partners.length === 0 ? (
                        <p className="text-m3-body-s text-m3-on-surface-variant">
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

                {/* 3. COMPACT FAQ ACCORDION & HELPDESK */}
                <div className="rounded-m3-xl bg-m3-surface-container-low border border-m3-outline-variant/60 px-3.5">
                    <Accordion.Root type="single" collapsible>
                        <Accordion.Item value="faq-section">
                            <Accordion.Header asChild>
                                <h2>
                                    <Accordion.Trigger className="group w-full flex items-center gap-2.5 min-h-12 py-2.5 text-left text-m3-title-s text-m3-on-surface">
                                        <HelpCircle className="w-4 h-4 text-m3-primary shrink-0" />
                                        <span className="flex-1">
                                            Frequently asked questions
                                            {faqs.length > 0 && (
                                                <span className="text-m3-on-surface-variant font-normal"> ({faqs.length})</span>
                                            )}
                                        </span>
                                        <ChevronDown className="w-4 h-4 text-m3-on-surface-variant shrink-0 transition-transform duration-m3-short group-data-[state=open]:rotate-180" />
                                    </Accordion.Trigger>
                                </h2>
                            </Accordion.Header>
                            <Accordion.Content className="pb-3">
                                {faqs.length === 0 ? (
                                    <p className="pb-2 text-m3-body-s text-m3-on-surface-variant">No questions yet.</p>
                                ) : (
                                    <Accordion.Root type="single" collapsible className="divide-y divide-m3-outline-variant/60">
                                        {faqs.map((faq) => (
                                            <Accordion.Item key={faq.id} value={`faq-${faq.id}`}>
                                                <Accordion.Header>
                                                    <Accordion.Trigger className="group w-full flex items-center justify-between gap-2 min-h-10 py-2 text-left text-m3-body-m font-medium text-m3-on-surface">
                                                        <span>{faq.question}</span>
                                                        <ChevronDown className="w-4 h-4 text-m3-on-surface-variant shrink-0 transition-transform duration-m3-short group-data-[state=open]:rotate-180" />
                                                    </Accordion.Trigger>
                                                </Accordion.Header>
                                                <Accordion.Content className="pb-2.5 text-m3-body-s text-m3-on-surface-variant leading-relaxed">
                                                    {faq.answer}
                                                </Accordion.Content>
                                            </Accordion.Item>
                                        ))}
                                    </Accordion.Root>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setShowTicketModal(true)}
                                    className="mt-2 inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-full bg-m3-secondary-container text-m3-on-secondary-container text-m3-label-m active:scale-95 transition"
                                >
                                    <LifeBuoy className="w-3.5 h-3.5" />
                                    <span>Contact helpdesk</span>
                                </button>
                            </Accordion.Content>
                        </Accordion.Item>
                    </Accordion.Root>
                </div>

                {/* 4. MY RECENT REQUESTS */}
                {activeRequests.length > 0 && (
                    <section aria-labelledby="recent-requests-heading" className="rounded-m3-xl bg-m3-surface-container-low border border-m3-outline-variant/60 p-3.5 space-y-2">
                        <h2 id="recent-requests-heading" className="text-m3-title-s text-m3-on-surface">
                            My recent requests
                        </h2>
                        <ul className="divide-y divide-m3-outline-variant/60">
                            {activeRequests.map((req) => (
                                <li key={req.id} className="flex items-center justify-between gap-2.5 py-2.5 first:pt-0.5 last:pb-0">
                                    <div className="min-w-0">
                                        <p className="text-m3-body-m font-medium text-m3-on-surface capitalize leading-snug">
                                            {req.request_type.replace(/_/g, ' ')}
                                        </p>
                                        <p className="text-m3-body-s text-m3-on-surface-variant leading-snug break-words">
                                            <span className="font-mono">{req.request_code}</span> · {req.hub?.organization_name || 'Community Hub'}
                                        </p>
                                    </div>
                                    <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-m3-secondary-container text-m3-on-secondary-container text-m3-label-s capitalize">
                                        {req.status.replace(/_/g, ' ')}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>

            <PartnerDetailsModal partner={selectedPartner} onClose={() => setSelectedPartner(null)} />

            {/* M3 PORTALED HELPDESK TICKET MODAL */}
            <AppModal
                open={showTicketModal}
                onClose={() => setShowTicketModal(false)}
                title="Mwezi Support Helpdesk"
            >
                <form onSubmit={submitTicket} className="space-y-3">
                    <div>
                        <label htmlFor="ticket-subject" className="block text-m3-label-m text-m3-on-surface-variant mb-1">
                            Subject
                        </label>
                        <input
                            id="ticket-subject"
                            type="text"
                            value={data.subject}
                            onChange={(e) => setData('subject', e.target.value)}
                            placeholder="e.g. Free pad availability query"
                            className="w-full px-3 py-2 bg-m3-surface border border-m3-outline-variant rounded-m3-md text-m3-body-m text-m3-on-surface focus:border-m3-primary focus:ring-2 focus:ring-m3-primary/20"
                            required
                        />
                    </div>

                    <div>
                        <label htmlFor="ticket-channel" className="block text-m3-label-m text-m3-on-surface-variant mb-1">
                            Support channel
                        </label>
                        <select
                            id="ticket-channel"
                            value={data.channel}
                            onChange={(e) => setData('channel', e.target.value)}
                            className="w-full px-3 py-2 bg-m3-surface border border-m3-outline-variant rounded-m3-md text-m3-body-m text-m3-on-surface focus:border-m3-primary focus:ring-2 focus:ring-m3-primary/20"
                        >
                            <option value="live_chat">In-App Live Chat Response</option>
                            <option value="email_support">Email Response</option>
                            <option value="helpline_callback">Phone Helpline Callback</option>
                        </select>
                    </div>

                    <div>
                        <label htmlFor="ticket-desc" className="block text-m3-label-m text-m3-on-surface-variant mb-1">
                            How can we assist you?
                        </label>
                        <textarea
                            id="ticket-desc"
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            rows="3"
                            placeholder="Describe what you need support with..."
                            className="w-full px-3 py-2 bg-m3-surface border border-m3-outline-variant rounded-m3-md text-m3-body-m text-m3-on-surface focus:border-m3-primary focus:ring-2 focus:ring-m3-primary/20"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full min-h-11 rounded-full bg-m3-primary text-m3-on-primary text-m3-label-l hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50"
                    >
                        {processing ? 'Submitting...' : 'Submit Support Ticket'}
                    </button>
                </form>
            </AppModal>
        </MobileAppLayout>
    );
}
