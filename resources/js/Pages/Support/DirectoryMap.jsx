import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import { useTranslation } from '@/i18n/LanguageContext';
import { PROVINCE_NAMES } from '@/constants/zambiaLocations';
import {
    Check,
    Clock,
    MapPin,
    Phone,
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const HUB_TYPE_CHIPS = [
    { value: '', label: 'All' },
    { value: 'school', label: 'Schools' },
    { value: 'ngo', label: 'NGOs' },
    { value: 'clinic', label: 'Clinics' },
    { value: 'safe_space', label: 'Safe Spaces' },
];

export default function DirectoryMap({
    hubs = [],
    selectedProvince = '',
    selectedHubType = '',
}) {
    const { t } = useTranslation();
    const mapContainerRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markersRef = useRef([]);

    const [activeHub, setActiveHub] = useState(hubs[0] || null);

    useEffect(() => {
        setActiveHub(hubs[0] || null);
    }, [hubs]);

    useEffect(() => {
        if (!mapContainerRef.current) return;

        const centerLat = hubs.length > 0 ? hubs[0].latitude : -15.4167;
        const centerLng = hubs.length > 0 ? hubs[0].longitude : 28.2833;

        if (!mapInstanceRef.current) {
            const map = L.map(mapContainerRef.current).setView([centerLat, centerLng], 12);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; OpenStreetMap contributors',
            }).addTo(map);

            mapInstanceRef.current = map;
        }

        const map = mapInstanceRef.current;

        markersRef.current.forEach((m) => map.removeLayer(m));
        markersRef.current = [];

        const mweziIcon = L.divIcon({
            className: 'custom-mwezi-pin',
            html: '<div style="background-color: #6D28D9; width: 28px; height: 28px; border-radius: 50%; border: 3px solid white; box-shadow: 0 4px 10px rgba(46,16,101,0.35); display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 11px;">M</div>',
            iconSize: [28, 28],
            iconAnchor: [14, 28],
        });

        hubs.forEach((hub) => {
            const marker = L.marker([hub.latitude, hub.longitude], { icon: mweziIcon })
                .addTo(map)
                .bindPopup(`
                    <div style="font-family: Poppins, sans-serif; font-size: 11px;">
                        <strong>${hub.organization_name}</strong><br/>
                        ${hub.address}<br/>
                        <span style="color: #6D28D9; font-weight: bold;">Free Pads: ${hub.free_pad_stock_level}</span>
                    </div>
                `);

            marker.on('click', () => {
                setActiveHub(hub);
            });

            markersRef.current.push(marker);
        });

        if (hubs.length > 0) {
            const group = L.featureGroup(markersRef.current);
            map.fitBounds(group.getBounds().pad(0.15));
        }
    }, [hubs]);

    const handleFilter = (province, hubType) => {
        router.get(route('support.map'), {
            province: province || undefined,
            hub_type: hubType || undefined,
        }, { preserveState: true });
    };

    return (
        <MobileAppLayout
            title={t('support_map_btn', 'Hub Locator')}
            subtitle={`${hubs.length} verified hub${hubs.length === 1 ? '' : 's'}`}
            backUrl="/support"
        >
            <Head title="Service Directory & Free Pad Map - Mwezi" />

            <div className="space-y-3 pb-6">
                {/* Compact M3 Filter Row: Province select + Expressive Type Filter Chips */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-m3-label-m text-m3-on-surface-variant inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-m3-primary" />
                            <span>Province</span>
                        </span>
                        <select
                            value={selectedProvince}
                            onChange={(e) => handleFilter(e.target.value, selectedHubType)}
                            aria-label="Filter by province"
                            className="py-1.5 px-3 bg-m3-surface-container-low border border-m3-outline-variant rounded-full text-m3-label-m text-m3-on-surface focus:border-m3-primary focus:ring-2 focus:ring-m3-primary/20"
                        >
                            <option value="">All Provinces</option>
                            {PROVINCE_NAMES.map((prov) => (
                                <option key={prov} value={prov}>
                                    {prov}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div role="group" aria-label="Filter by facility type" className="-mx-1 px-1 flex gap-1.5 overflow-x-auto hide-scrollbar">
                        {HUB_TYPE_CHIPS.map((chip) => {
                            const isSelected = selectedHubType === chip.value;
                            return (
                                <button
                                    key={chip.value || 'all'}
                                    type="button"
                                    aria-pressed={isSelected}
                                    onClick={() => handleFilter(selectedProvince, chip.value)}
                                    className={`shrink-0 inline-flex items-center gap-1 min-h-8 px-3 text-m3-label-m whitespace-nowrap transition-all duration-m3-short ease-m3-spatial active:scale-95 ${
                                        isSelected
                                            ? 'rounded-full bg-m3-secondary-container text-m3-on-secondary-container'
                                            : 'rounded-m3-sm border border-m3-outline text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08]'
                                    }`}
                                >
                                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                                    <span>{chip.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Compact M3 Map Container */}
                <div className="w-full h-52 bg-m3-surface-container-low rounded-m3-xl border border-m3-outline-variant/70 overflow-hidden relative">
                    <div ref={mapContainerRef} className="w-full h-full" />
                </div>

                {/* Active Selected Hub Card (M3 Expressive Tonal Container) */}
                {activeHub && (
                    <section className="rounded-m3-xl bg-m3-primary-container/60 border border-m3-primary/30 p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <span className="inline-block px-2 py-0.5 rounded-full bg-m3-surface-container-lowest text-m3-primary text-m3-label-s capitalize">
                                    {activeHub.hub_type?.replace(/_/g, ' ')}
                                </span>
                                <h2 className="text-m3-title-m text-m3-on-surface mt-1 leading-snug break-words">
                                    {activeHub.organization_name}
                                </h2>
                                <p className="text-m3-body-s text-m3-on-surface-variant mt-0.5">
                                    {activeHub.address}
                                </p>
                            </div>

                            <span
                                className={`shrink-0 px-2.5 py-0.5 rounded-full text-m3-label-s ${
                                    activeHub.free_pad_stock_level === 'in_stock'
                                        ? 'bg-m3-tertiary-container text-m3-on-tertiary-container'
                                        : 'bg-m3-secondary-container text-m3-on-secondary-container'
                                }`}
                            >
                                {activeHub.free_pad_stock_level === 'in_stock' ? 'Pads in stock' : 'Low stock'}
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-m3-body-s text-m3-on-surface-variant pt-2 border-t border-m3-outline-variant/60">
                            <div className="flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-m3-primary shrink-0" />
                                <span className="leading-snug">{activeHub.operating_hours}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-m3-primary shrink-0" />
                                <span>{activeHub.contact_phone}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 pt-0.5">
                            <Link
                                href="/support/request"
                                className="flex-1 min-h-10 px-4 rounded-full bg-m3-primary text-m3-on-primary text-m3-label-l flex items-center justify-center hover:opacity-95 active:scale-[0.98] transition"
                            >
                                Request Free Pack Here
                            </Link>
                            <a
                                href={`tel:${activeHub.contact_phone}`}
                                aria-label={`Call ${activeHub.organization_name}`}
                                className="min-h-10 px-4 rounded-full bg-m3-surface-container-lowest text-m3-primary text-m3-label-l inline-flex items-center justify-center gap-1.5 hover:bg-m3-surface-container transition active:scale-95"
                            >
                                <Phone className="w-4 h-4" />
                                <span>Call</span>
                            </a>
                        </div>
                    </section>
                )}

                {/* All Hubs List */}
                <section aria-labelledby="verified-hubs-list" className="space-y-2">
                    <h3 id="verified-hubs-list" className="px-1 text-m3-title-s text-m3-on-surface-variant">
                        Verified hubs ({hubs.length})
                    </h3>

                    {hubs.length === 0 ? (
                        <p className="p-4 rounded-m3-lg-inc bg-m3-surface-container-low text-center text-m3-body-s text-m3-on-surface-variant">
                            No hubs match the selected filter.
                        </p>
                    ) : (
                        <ul className="space-y-1.5">
                            {hubs.map((hub) => {
                                const isSelected = activeHub?.id === hub.id;
                                return (
                                    <li key={hub.id}>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setActiveHub(hub);
                                                if (mapInstanceRef.current) {
                                                    mapInstanceRef.current.setView([hub.latitude, hub.longitude], 14);
                                                }
                                            }}
                                            className={`w-full text-left p-3 rounded-m3-lg border transition-colors duration-m3-short flex items-center justify-between gap-2 ${
                                                isSelected
                                                    ? 'bg-m3-primary-container text-m3-on-primary-container border-m3-primary'
                                                    : 'bg-m3-surface-container-low text-m3-on-surface border-m3-outline-variant/60 hover:bg-m3-surface-container'
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <h4 className="text-m3-title-s leading-snug break-words">
                                                    {hub.organization_name}
                                                </h4>
                                                <p className="text-m3-body-s opacity-80">
                                                    {hub.district}, {hub.province}
                                                </p>
                                            </div>

                                            <span
                                                className={`shrink-0 px-2.5 py-0.5 rounded-full text-m3-label-s ${
                                                    hub.free_pad_stock_level === 'in_stock'
                                                        ? 'bg-m3-tertiary-container text-m3-on-tertiary-container'
                                                        : 'bg-m3-secondary-container text-m3-on-secondary-container'
                                                }`}
                                            >
                                                {hub.free_pad_stock_level === 'in_stock' ? 'In stock' : 'Low stock'}
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>
            </div>
        </MobileAppLayout>
    );
}
