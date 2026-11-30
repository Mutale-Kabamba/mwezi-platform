export const PARTNER_PRIMARY_ROLES = [
    {
        id: 'pad_distribution',
        label: 'Pad Distribution',
        shortDesc: 'Free pads, dignity kits & drop-off point',
    },
    {
        id: 'educator',
        label: 'Educator',
        shortDesc: 'MHM workshops, school clubs & myth-busting',
    },
    {
        id: 'safe_space_counseling',
        label: 'Safe Space & Support',
        shortDesc: 'Confidential counseling, mentorship & drop-in',
    },
    {
        id: 'health_clinic_referrals',
        label: 'Health & Referrals',
        shortDesc: 'SRH checkups, midwives & clinical referrals',
    },
    {
        id: 'reusable_production',
        label: 'Reusable Pad Maker',
        shortDesc: 'Washable pad tailoring & affordable packs',
    },
    {
        id: 'community_advocacy',
        label: 'Community Outreach',
        shortDesc: 'Parent talks, school retention & advocacy',
    },
];

export const SUGGESTED_CORE_SERVICES = [
    'Free Disposable Pads',
    'Reusable Washable Pads',
    'Emergency Dignity Kits',
    'Menstrual Health Workshops',
    "School Girls' Club",
    'Confidential Counseling',
    'Safe Space Drop-In',
    'Health & Clinic Referrals',
    'Donor Drop-Off Point',
    'Parent & Community Talks',
    'WASH / Water & Toilets',
    'Reusable Pad Tailoring',
];

export const PARTNER_HUB_TYPES = [
    { value: 'ngo', label: 'NGO / Non-Profit' },
    { value: 'school', label: 'School / Institution' },
    { value: 'safe_space', label: 'Safe Space' },
    { value: 'youth_center', label: 'Youth Center' },
    { value: 'clinic', label: 'Health Clinic / Post' },
    { value: 'faith_based', label: 'Faith-Based Organization' },
    { value: 'pharmacy', label: 'Local Pharmacy' },
    { value: 'community_group', label: 'Community Support Group' },
];

export function getPartnerRoleLabel(roleId) {
    const found = PARTNER_PRIMARY_ROLES.find((r) => r.id === roleId);
    return found ? found.label : null;
}
