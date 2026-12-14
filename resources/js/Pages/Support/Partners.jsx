import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import PartnerLogo from '@/Components/PartnerLogo';
import PartnerDetailsModal from '@/Components/PartnerDetailsModal';

const ALL_CATEGORIES = 'all';

export default function SupportPartners({ categories = [] }) {
    const [activeCategory, setActiveCategory] = useState(ALL_CATEGORIES);
    const [selectedPartner, setSelectedPartner] = useState(null);

    const totalPartners = categories.reduce((sum, category) => sum + category.partners.length, 0);
    const visibleCategories = activeCategory === ALL_CATEGORIES
        ? categories
        : categories.filter((category) => category.key === activeCategory);

    const filterChips = [
        { key: ALL_CATEGORIES, label: 'All', count: totalPartners },
        ...categories.map((category) => ({ key: category.key, label: category.label, count: category.partners.length })),
    ];

    return (
        <MobileAppLayout title="Verified Partners" subtitle="Approved by the Mwezi team" backUrl="/support">
            <Head title="Verified Partners - Mwezi" />

            {totalPartners === 0 ? (
                <p className="px-1 py-10 text-center text-m3-body-m text-m3-on-surface-variant">
                    Verified partners will appear here once approved by the Mwezi team.
                </p>
            ) : (
                <div className="space-y-6">
                    {/* Category filter chips (M3 filter chips) */}
                    {categories.length > 1 && (
                        <div role="group" aria-label="Filter by category" className="-mx-1 px-1 flex gap-2 overflow-x-auto hide-scrollbar">
                            {filterChips.map((chip) => {
                                const isSelected = activeCategory === chip.key;
                                return (
                                    <button
                                        key={chip.key}
                                        type="button"
                                        aria-pressed={isSelected}
                                        onClick={() => setActiveCategory(chip.key)}
                                        className={`shrink-0 min-h-9 px-4 rounded-m3-sm text-m3-label-l whitespace-nowrap transition-colors duration-m3-short ${
                                            isSelected
                                                ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                                                : 'border border-m3-outline text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08]'
                                        }`}
                                    >
                                        {chip.label} <span className="opacity-70">{chip.count}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {visibleCategories.map((category) => (
                        <section key={category.key} aria-labelledby={`partners-${category.key}`} className="space-y-3">
                            <h2 id={`partners-${category.key}`} className="px-1 text-m3-title-s text-m3-on-surface">
                                {category.label}
                                <span className="ml-1.5 text-m3-on-surface-variant font-normal">{category.partners.length}</span>
                            </h2>
                            <ul className="grid grid-cols-3 md:grid-cols-4 gap-x-3 gap-y-5">
                                {category.partners.map((partner) => (
                                    <li key={partner.id}>
                                        <PartnerLogo partner={partner} onSelect={setSelectedPartner} showLocation className="w-full" />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
            )}

            <PartnerDetailsModal partner={selectedPartner} onClose={() => setSelectedPartner(null)} />
        </MobileAppLayout>
    );
}
