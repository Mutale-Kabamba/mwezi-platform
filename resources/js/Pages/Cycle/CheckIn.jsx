import React from 'react';
import { Head, Link } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import { DailyCheckInForm, formatCheckInDateLabel } from '@/Components/DailyCheckInModal';
import { Home, Calendar, X } from 'lucide-react';

export default function CycleCheckIn({ loggedDate, existingLog = null }) {
    return (
        <MobileAppLayout
            title="Daily Check-in"
            hideHeader={true}
            showNav={false}
        >
            <Head title="Daily Check-in - Mwezi" />

            <div className="min-h-full bg-white/95 rounded-[28px] px-5 pt-4 pb-8 flex flex-col justify-between">
                <div className="space-y-5">
                    {/* Top Utility Bar matching full-page Check-in design */}
                    <div className="flex items-center justify-between pt-1">
                        <Link
                            href="/dashboard"
                            className="p-2 -ml-2 rounded-full text-[#241C33] hover:bg-slate-100 transition"
                            aria-label="Home"
                        >
                            <Home className="w-5 h-5" strokeWidth={1.9} />
                        </Link>
                        <div className="flex items-center space-x-1">
                            <Link
                                href="/cycle"
                                className="p-2 rounded-full text-[#241C33] hover:bg-slate-100 transition"
                                aria-label="Cycle Calendar"
                            >
                                <Calendar className="w-5 h-5" strokeWidth={1.9} />
                            </Link>
                            <Link
                                href="/cycle"
                                className="p-2 -mr-2 rounded-full text-[#5E546B] hover:bg-slate-100 transition"
                                aria-label="Close"
                            >
                                <X className="w-5 h-5" />
                            </Link>
                        </div>
                    </div>

                    {/* Bold Heading + Date */}
                    <div className="pb-4 border-b border-slate-100">
                        <h1 className="text-[28px] font-extrabold tracking-tight text-[#1F182B] leading-tight">
                            Daily Check-in
                        </h1>
                        <p className="text-xs font-semibold text-[#7A6F8A] mt-1">
                            {formatCheckInDateLabel(loggedDate)}
                        </p>
                    </div>

                    {/* Full-Page Daily Check-in Form */}
                    <DailyCheckInForm
                        loggedDate={loggedDate}
                        initialFlow={existingLog?.flow_intensity || 'none'}
                        initialSymptoms={existingLog?.symptoms || []}
                        initialMoods={existingLog?.moods || []}
                        initialNotes={existingLog?.private_notes || ''}
                        redirectTo="/cycle"
                    />
                </div>
            </div>
        </MobileAppLayout>
    );
}
