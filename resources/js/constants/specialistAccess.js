export const SPECIALIST_TRACKS = [
    {
        id: 'clinician_midwife',
        label: 'Clinician / Midwife',
        shortDesc: 'Doctor, nurse, midwife or clinical officer',
        suggestedDocs: 'CV + HPCZ / GNCZ Practicing License',
    },
    {
        id: 'educator',
        label: 'Menstrual & SRH Educator',
        shortDesc: 'Workshops, curriculum & school health',
        suggestedDocs: 'CV + Teaching / MHM Facilitation Certificate',
    },
    {
        id: 'counselor',
        label: 'Counselor / Psychosocial',
        shortDesc: 'Mental health, GBV & confidential support',
        suggestedDocs: 'CV + Counseling / Social Work Qualification',
    },
    {
        id: 'peer_coach',
        label: 'Peer Coach / Mentor',
        shortDesc: 'Youth mentorship & stigma-free guidance',
        suggestedDocs: 'CV + NGO / Youth Org Reference Letter',
    },
    {
        id: 'researcher',
        label: 'Researcher / M&E',
        shortDesc: 'Public health research & evidence synthesis',
        suggestedDocs: 'CV + Institutional / Academic Affiliation',
    },
    {
        id: 'activist',
        label: 'Advocate / Activist',
        shortDesc: 'Community outreach, policy & myth-busting',
        suggestedDocs: 'CV + Community / NGO Endorsement Letter',
    },
];

export const CREDENTIAL_DOC_TYPES = [
    { value: 'cv', label: 'CV / Resume (Required)' },
    { value: 'license', label: 'Practicing License (HPCZ / GNCZ)' },
    { value: 'certificate', label: 'Academic / Training Certificate' },
    { value: 'reference', label: 'NGO / Employer Reference Letter' },
    { value: 'id_doc', label: 'National ID / Verification' },
    { value: 'other', label: 'Other Supporting Document' },
];

export const PORTAL_PERMISSIONS = [
    {
        id: 'create_courses',
        label: 'Course Creation (E-Studio)',
        shortDesc: 'Draft & upload courses, quizzes and myths',
    },
    {
        id: 'review_approve_content',
        label: 'Review & Approve Content',
        shortDesc: 'Fact-check & approve pending courses/educators',
    },
    {
        id: 'manage_clinical_care',
        label: 'Clinical Care & Referrals',
        shortDesc: 'Triage anonymous vouchers & symptom escalations',
    },
    {
        id: 'manage_luna_knowledge',
        label: 'Luna AI Knowledge Base',
        shortDesc: 'Curate verified knowledge chunks for Luna AI',
    },
    {
        id: 'moderate_community',
        label: 'Community Mentor',
        shortDesc: 'Verified specialist badge & community guidance',
    },
    {
        id: 'view_research_insights',
        label: 'Research & M&E Insights',
        shortDesc: 'Read-only anonymized impact stats & exports',
    },
];

export const ADMIN_PERMISSION_PRESETS = [
    {
        id: 'clinician',
        label: 'Clinician / Midwife',
        permissions: ['create_courses', 'review_approve_content', 'manage_clinical_care', 'manage_luna_knowledge'],
    },
    {
        id: 'educator',
        label: 'Educator',
        permissions: ['create_courses', 'moderate_community'],
    },
    {
        id: 'counselor',
        label: 'Counselor / Coach',
        permissions: ['manage_clinical_care', 'moderate_community'],
    },
    {
        id: 'researcher',
        label: 'Researcher',
        permissions: ['create_courses', 'view_research_insights'],
    },
    {
        id: 'activist',
        label: 'Activist',
        permissions: ['create_courses', 'moderate_community'],
    },
    {
        id: 'reviewer_only',
        label: 'Review Only',
        permissions: ['review_approve_content'],
    },
];

export function getTrackLabel(trackId) {
    return SPECIALIST_TRACKS.find((t) => t.id === trackId)?.label || trackId;
}

export function getPermissionLabel(permId) {
    return PORTAL_PERMISSIONS.find((p) => p.id === permId)?.label || permId;
}

export function getDocTypeLabel(type) {
    return CREDENTIAL_DOC_TYPES.find((d) => d.value === type)?.label || 'Document';
}
