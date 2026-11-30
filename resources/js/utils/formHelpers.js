export function formatZambianPhonePreview(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) {
        return { valid: false, normalized: '', display: '', hint: '' };
    }

    const digits = trimmed.replace(/\D+/g, '');
    let normalized = '';

    if (digits.startsWith('260') && digits.length === 12) {
        normalized = `+${digits}`;
    } else if (digits.startsWith('0') && digits.length === 10) {
        normalized = `+260${digits.slice(1)}`;
    } else if (digits.length === 9 && /^[79]/.test(digits)) {
        normalized = `+260${digits}`;
    }

    if (normalized) {
        const local = normalized.slice(4); // 9 digits
        const display = `+260 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
        return { valid: true, normalized, display, hint: `SMS format: ${display}` };
    }

    return {
        valid: false,
        normalized: '',
        display: '',
        hint: 'Use a Zambian number like 0977 123 456 or +260 977 123 456',
    };
}

export const ROLE_SERVICE_PRESETS = {
    pad_distribution: ['Free Disposable Pads', 'Emergency Dignity Kits', 'Donor Drop-Off Point'],
    educator: ['Menstrual Health Workshops', "School Girls' Club", 'Parent & Community Talks'],
    safe_space_counseling: ['Confidential Counseling', 'Safe Space Drop-In', 'Emergency Dignity Kits'],
    health_clinic_referrals: ['Health & Clinic Referrals', 'Confidential Counseling', 'Emergency Dignity Kits'],
    reusable_production: ['Reusable Washable Pads', 'Reusable Pad Tailoring', 'Menstrual Health Workshops'],
    community_advocacy: ['Parent & Community Talks', 'Menstrual Health Workshops', 'WASH / Water & Toilets'],
};

export const OPERATING_HOURS_PRESETS = [
    'Mon - Fri: 08:00 - 16:00',
    'Mon - Sat: 08:00 - 17:00',
    'School Hours: 07:30 - 15:30',
    '24/7 Emergency Support',
];

export function computeStockLevel(qty) {
    const n = Number(qty || 0);
    if (n > 20) return 'in_stock';
    if (n >= 1) return 'low_stock';
    return 'out_of_stock';
}

export function getRecommendedDocTypeForTrack(trackId, hasCv) {
    if (!hasCv) return 'cv';
    if (trackId === 'clinician_midwife') return 'license';
    if (trackId === 'educator' || trackId === 'counselor') return 'certificate';
    return 'reference';
}
