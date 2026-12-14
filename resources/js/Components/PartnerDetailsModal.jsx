import { Link } from '@inertiajs/react';
import { ExternalLink, MapPin, Phone, ShieldCheck } from 'lucide-react';
import AppModal from '@/Components/AppModal';

/** Details for one verified partner (organisation or individual sponsor). */
export default function PartnerDetailsModal({ partner, onClose }) {
    return (
        <AppModal open={Boolean(partner)} onClose={onClose} title={partner?.name || 'Verified partner'}>
            {partner && (
                <div className="space-y-3 text-m3-body-m text-m3-on-surface-variant">
                    <p className="inline-flex items-center gap-1.5 text-m3-label-l text-m3-primary">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Verified · {partner.category_label}</span>
                    </p>

                    {partner.kind === 'individual' ? (
                        <p>
                            <span className="font-semibold text-m3-on-surface">{partner.name}</span> sponsors Mwezi Dignity Kits
                            {partner.girls_supported > 0 ? `, supporting ${partner.girls_supported} girl${partner.girls_supported === 1 ? '' : 's'} so far` : ''}.
                        </p>
                    ) : (
                        <>
                            {partner.location && (
                                <p className="flex items-center gap-2">
                                    <MapPin className="w-4 h-4 shrink-0" />
                                    <span>{partner.location}</span>
                                </p>
                            )}
                            {partner.contact_phone && (
                                <p className="flex items-center gap-2">
                                    <Phone className="w-4 h-4 shrink-0" />
                                    <a href={`tel:${partner.contact_phone}`} className="text-m3-primary font-semibold">
                                        {partner.contact_phone}
                                    </a>
                                </p>
                            )}
                        </>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                        {partner.map_url && (
                            <Link
                                href={partner.map_url}
                                className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full bg-m3-primary text-m3-on-primary text-m3-label-l"
                            >
                                <MapPin className="w-4 h-4" />
                                <span>View on map</span>
                            </Link>
                        )}
                        {partner.website_url && (
                            <a
                                href={partner.website_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full border border-m3-outline text-m3-primary text-m3-label-l"
                            >
                                <ExternalLink className="w-4 h-4" />
                                <span>Website</span>
                            </a>
                        )}
                    </div>
                </div>
            )}
        </AppModal>
    );
}
