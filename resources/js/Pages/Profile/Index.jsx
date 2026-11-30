import React, { useState } from 'react';
import { Head, useForm, Link } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import { useTranslation } from '@/i18n/LanguageContext';
import { 
    User, 
    Shield, 
    Lock, 
    Globe, 
    Bell, 
    Trash2, 
    LogOut, 
    Check, 
    Sparkles, 
    BookOpen, 
    Calendar,
    Save,
    KeyRound,
    Eye,
    EyeOff,
    CheckCircle2
} from 'lucide-react';

export default function ProfileIndex({ auth, privacy, stats = {} }) {
    const { locale, setLocale, t } = useTranslation();
    const user = auth.user;

    // Profile Details Form
    const { data: profileData, setData: setProfileData, patch: submitProfile, processing: profileProcessing } = useForm({
        name: user.name || '',
        username: user.username || '',
        phone: user.phone || '',
        preferred_language: user.preferred_language || 'en',
        bio: user.bio || '',
    });

    // Privacy Settings Form
    const { data: privacyData, setData: setPrivacyData, patch: submitPrivacy, processing: privacyProcessing } = useForm({
        allow_anonymous_forum_default: privacy?.allow_anonymous_forum_default ?? true,
        share_cycle_with_trusted: privacy?.share_cycle_with_trusted ?? false,
        share_symptoms_with_trusted: privacy?.share_symptoms_with_trusted ?? false,
        receive_discreet_notifications: privacy?.receive_discreet_notifications ?? true,
    });

    // Password Management Form
    const {
        data: passwordData,
        setData: setPasswordData,
        put: submitPassword,
        processing: passwordProcessing,
        errors: passwordErrors,
        reset: resetPassword,
        recentlySuccessful: passwordUpdated,
    } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

    // Quick PIN Form
    const { data: pinData, setData: setPinData, post: submitPin, processing: pinProcessing, reset: resetPin } = useForm({
        pin: '',
    });

    const handleUpdateProfile = (e) => {
        e.preventDefault();
        submitProfile(route('profile.update'));
    };

    const handleUpdatePrivacy = (e) => {
        e.preventDefault();
        submitPrivacy(route('profile.privacy'));
    };

    const handleGenerateNewPassword = () => {
        const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
        const lower = 'abcdefghijkmnopqrstuvwxyz';
        const digits = '23456789';
        const symbols = '!@#$%^&*-_';
        const all = upper + lower + digits + symbols;
        const pick = (pool) => {
            const arr = new Uint32Array(1);
            if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
                window.crypto.getRandomValues(arr);
                return pool[arr[0] % pool.length];
            }
            return pool[Math.floor(Math.random() * pool.length)];
        };
        const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
        for (let i = chars.length; i < 16; i += 1) chars.push(pick(all));
        for (let i = chars.length - 1; i > 0; i -= 1) {
            const arr = new Uint32Array(1);
            const j = (typeof window !== 'undefined' && window.crypto?.getRandomValues)
                ? (window.crypto.getRandomValues(arr), arr[0] % (i + 1))
                : Math.floor(Math.random() * (i + 1));
            [chars[i], chars[j]] = [chars[j], chars[i]];
        }
        const generated = chars.join('');
        setPasswordData((prev) => ({
            ...prev,
            password: generated,
            password_confirmation: generated,
        }));
        setShowNewPassword(true);
        setShowConfirmNewPassword(true);
    };

    const handleUpdatePassword = (e) => {
        e.preventDefault();
        submitPassword(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => {
                resetPassword();
                setShowCurrentPassword(false);
                setShowNewPassword(false);
                setShowConfirmNewPassword(false);
            },
        });
    };

    const handleSetPin = (e) => {
        e.preventDefault();
        submitPin(route('profile.pin'), {
            onSuccess: () => resetPin(),
        });
    };

    return (
        <MobileAppLayout title={t('profile_title', 'Profile & Privacy')}>
            <Head title="Profile & Privacy Center - Mwezi" />

            <div className="space-y-4">
                
                {/* 1. USER IDENTITY CARD & STATS */}
                <div className="bg-white rounded-[20px] p-5 shadow-sm border border-mwezi-primary/40 space-y-4">
                    <div className="flex items-center space-x-3.5">
                        <div className="w-14 h-14 rounded-full bg-mwezi-accent flex items-center justify-center text-white font-extrabold text-xl shadow-md">
                            {user.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <h2 className="font-heading font-bold text-base text-gray-900">{user.name}</h2>
                            <p className="text-xs text-gray-500">{user.email}</p>
                            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-mwezi-secondary text-mwezi-tertiary capitalize">
                                {user.role?.replace('_', ' ')}
                            </span>
                        </div>
                    </div>

                    {/* Stats counters */}
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100 text-center">
                        <div className="p-2.5 bg-mwezi-light rounded-xl">
                            <span className="font-heading font-extrabold text-lg text-mwezi-tertiary block">
                                {stats.logs_count || 0}
                            </span>
                            <span className="text-[10px] font-semibold text-gray-500">Days Logged</span>
                        </div>
                        <div className="p-2.5 bg-mwezi-light rounded-xl">
                            <span className="font-heading font-extrabold text-lg text-mwezi-accent block">
                                {stats.completed_guides || 0}
                            </span>
                            <span className="text-[10px] font-semibold text-gray-500">Guides Completed</span>
                        </div>
                    </div>
                </div>

                {/* 2. PROFILE EDIT FORM */}
                <div className="bg-white rounded-[20px] p-5 shadow-sm border border-gray-100 space-y-3">
                    <h3 className="font-heading font-bold text-xs text-mwezi-tertiary uppercase tracking-wider">
                        Personal Details & Language
                    </h3>

                    <form onSubmit={handleUpdateProfile} className="space-y-3">
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
                            <input
                                type="text"
                                value={profileData.name}
                                onChange={(e) => setProfileData('name', e.target.value)}
                                className="w-full p-2.5 bg-gray-50 border rounded-xl text-xs focus:ring-2 focus:ring-mwezi-accent"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">{t('language_label', 'App Language')}</label>
                            <select
                                value={profileData.preferred_language || locale}
                                onChange={(e) => {
                                    const newL = e.target.value;
                                    setProfileData('preferred_language', newL);
                                    setLocale(newL);
                                }}
                                className="w-full p-2.5 bg-gray-50 border rounded-xl text-xs font-medium"
                            >
                                <option value="en">English (English)</option>
                                <option value="bem">Icibemba (Bemba)</option>
                                <option value="nya">Chinyanja (Nyanja)</option>
                                <option value="toi">Chitonga (Tonga)</option>
                                <option value="loz">Silozi (Lozi)</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Bio / Notes</label>
                            <textarea
                                value={profileData.bio}
                                onChange={(e) => setProfileData('bio', e.target.value)}
                                rows="2"
                                placeholder="Short bio or school information..."
                                className="w-full p-2.5 bg-gray-50 border rounded-xl text-xs focus:ring-2 focus:ring-mwezi-accent"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={profileProcessing}
                            className="w-full py-2.5 bg-mwezi-secondary text-mwezi-tertiary hover:bg-mwezi-secondary/80 font-bold rounded-xl text-xs transition flex items-center justify-center space-x-1"
                        >
                            <Save className="w-4 h-4" />
                            <span>Save Profile Details</span>
                        </button>
                    </form>
                </div>

                {/* 3. GRANULAR PRIVACY SETTINGS */}
                <div className="bg-white rounded-[20px] p-5 shadow-sm border border-gray-100 space-y-3">
                    <div className="flex items-center space-x-2">
                        <Shield className="w-4 h-4 text-emerald-600" />
                        <h3 className="font-heading font-bold text-xs text-mwezi-tertiary uppercase tracking-wider">
                            Granular Privacy Controls
                        </h3>
                    </div>

                    <form onSubmit={handleUpdatePrivacy} className="space-y-3">
                        {[
                            {
                                key: 'allow_anonymous_forum_default',
                                title: 'Default Forum Anonymity',
                                desc: 'Automatically check anonymous toggle when creating community posts.',
                            },
                            {
                                key: 'share_cycle_with_trusted',
                                title: 'Share Estimated Cycle with Trusted Circle',
                                desc: 'Allow invited companions to see period forecast days.',
                            },
                            {
                                key: 'share_symptoms_with_trusted',
                                title: 'Share Common Symptoms with Trusted Circle',
                                desc: 'Allows companions to see general wellness tips for your cramps.',
                            },
                            {
                                key: 'receive_discreet_notifications',
                                title: 'Discreet Notification Language',
                                desc: 'Disguises reminders with neutral study/wellness phrasing.',
                            },
                        ].map((item) => (
                            <div key={item.key} className="flex items-start justify-between p-2.5 rounded-xl bg-gray-50">
                                <div className="pr-3">
                                    <span className="text-xs font-bold text-gray-800 block">{item.title}</span>
                                    <span className="text-[10px] text-gray-500 leading-tight block">{item.desc}</span>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={privacyData[item.key]}
                                    onChange={(e) => setPrivacyData(item.key, e.target.checked)}
                                    className="rounded border-gray-300 text-mwezi-accent focus:ring-mwezi-accent mt-1"
                                />
                            </div>
                        ))}

                        <button
                            type="submit"
                            disabled={privacyProcessing}
                            className="w-full py-2.5 bg-mwezi-accent text-white font-bold rounded-xl text-xs shadow-sm hover:bg-mwezi-accent/90 transition"
                        >
                            Save Privacy Preferences
                        </button>
                    </form>
                </div>

                {/* 3.5 PASSWORD MANAGEMENT */}
                <div id="password-security" className="bg-white/90 backdrop-blur-xl rounded-[24px] p-5 shadow-sm border border-purple-100/80 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                                <KeyRound className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="font-heading font-bold text-xs text-[#2D2638] uppercase tracking-wider">
                                    Password Management
                                </h3>
                                <p className="text-[10.5px] text-[#7A6F8A]">Update your account password anytime</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleGenerateNewPassword}
                            className="inline-flex items-center space-x-1 text-[10px] font-semibold text-[#7C3AED] hover:text-[#6D28D9] bg-purple-50 hover:bg-purple-100 px-2.5 py-1 rounded-full transition"
                            title="Generate a strong password"
                        >
                            <KeyRound className="w-2.5 h-2.5" />
                            <span>Auto-generate</span>
                        </button>
                    </div>

                    {passwordUpdated && (
                        <div className="flex items-center space-x-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-medium">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>Password updated successfully.</span>
                        </div>
                    )}

                    <form onSubmit={handleUpdatePassword} className="space-y-3">
                        <div>
                            <label htmlFor="profile-current-password" className="block text-[11px] font-semibold text-[#3C334B] mb-1">
                                Current Password
                            </label>
                            <div className="relative flex items-center">
                                <input
                                    id="profile-current-password"
                                    name="current_password"
                                    type={showCurrentPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    value={passwordData.current_password}
                                    onChange={(e) => setPasswordData('current_password', e.target.value)}
                                    placeholder="Enter current password"
                                    className="w-full px-3.5 py-2.5 pr-10 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#2D2638] focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowCurrentPassword((prev) => !prev)}
                                    className="absolute right-3 text-slate-400 hover:text-slate-600"
                                    tabIndex={-1}
                                    aria-label="Toggle current password visibility"
                                >
                                    {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {passwordErrors.current_password && (
                                <p className="text-[11px] text-rose-600 mt-1 font-medium">{passwordErrors.current_password}</p>
                            )}
                        </div>

                        <div>
                            <label htmlFor="profile-new-password" className="block text-[11px] font-semibold text-[#3C334B] mb-1">
                                New Password
                            </label>
                            <div className="relative flex items-center">
                                <input
                                    id="profile-new-password"
                                    name="password"
                                    type={showNewPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    value={passwordData.password}
                                    onChange={(e) => setPasswordData('password', e.target.value)}
                                    placeholder="Minimum 8 characters"
                                    className="w-full px-3.5 py-2.5 pr-10 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#2D2638] focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowNewPassword((prev) => !prev)}
                                    className="absolute right-3 text-slate-400 hover:text-slate-600"
                                    tabIndex={-1}
                                    aria-label="Toggle new password visibility"
                                >
                                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {passwordErrors.password && (
                                <p className="text-[11px] text-rose-600 mt-1 font-medium">{passwordErrors.password}</p>
                            )}
                        </div>

                        <div>
                            <label htmlFor="profile-confirm-password" className="block text-[11px] font-semibold text-[#3C334B] mb-1">
                                Confirm New Password
                            </label>
                            <div className="relative flex items-center">
                                <input
                                    id="profile-confirm-password"
                                    name="password_confirmation"
                                    type={showConfirmNewPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    value={passwordData.password_confirmation}
                                    onChange={(e) => setPasswordData('password_confirmation', e.target.value)}
                                    placeholder="Re-enter new password"
                                    className="w-full px-3.5 py-2.5 pr-10 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#2D2638] focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                                    className="absolute right-3 text-slate-400 hover:text-slate-600"
                                    tabIndex={-1}
                                    aria-label="Toggle confirm password visibility"
                                >
                                    {showConfirmNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {passwordErrors.password_confirmation && (
                                <p className="text-[11px] text-rose-600 mt-1 font-medium">{passwordErrors.password_confirmation}</p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={passwordProcessing}
                            className="w-full py-2.5 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold rounded-xl text-xs shadow-xs transition disabled:opacity-50"
                        >
                            {passwordProcessing ? 'Updating Password...' : 'Update Password'}
                        </button>
                    </form>
                </div>

                {/* 4. 4-DIGIT QUICK-PIN LOCK (OPTIONAL PRIVACY SETTING) */}
                <div id="pin-lock" className="bg-white/90 backdrop-blur-xl rounded-[24px] p-5 shadow-sm border border-purple-100/80 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                            <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                                <Lock className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="font-heading font-bold text-xs text-[#2D2638] uppercase tracking-wider">
                                    4-Digit Quick-Lock PIN
                                </h3>
                                <p className="text-[10.5px] text-[#7A6F8A]">Optional privacy lock for your app</p>
                            </div>
                        </div>
                        <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                stats.has_pin || user?.has_pin
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-[#6E637C]'
                            }`}
                        >
                            {stats.has_pin || user?.has_pin ? 'PIN Active' : 'Off'}
                        </span>
                    </div>
                    <p className="text-[11px] text-[#5E546B] leading-relaxed">
                        Set an optional 4-digit PIN to lock your Mwezi screen and protect your private health records when restoring from Discreet Study Mode.
                    </p>

                    <form onSubmit={handleSetPin} className="flex items-center space-x-2">
                        <input
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={pinData.pin}
                            onChange={(e) => setPinData('pin', e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="••••"
                            className="w-28 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-center font-mono tracking-[0.35em] font-bold text-[#2D2638] focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                            required
                        />
                        <button
                            type="submit"
                            disabled={pinProcessing || pinData.pin.length !== 4}
                            className="flex-1 py-2.5 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold rounded-xl text-xs transition disabled:opacity-40"
                        >
                            {stats.has_pin || user?.has_pin ? 'Update PIN' : 'Enable 4-Digit PIN'}
                        </button>
                    </form>

                    {(stats.has_pin || user?.has_pin) && (
                        <div className="pt-1">
                            <Link
                                href={route('profile.pin')}
                                method="post"
                                data={{ remove_pin: true }}
                                as="button"
                                className="text-[11px] font-semibold text-rose-600 hover:underline"
                            >
                                Turn off 4-digit PIN lock
                            </Link>
                        </div>
                    )}
                </div>

                {/* 5. LOG OUT & DESTRUCTION ACTIONS (#8E484B Muted Red) */}
                <div className="pt-2 space-y-2">
                    <Link
                        href="/logout"
                        method="post"
                        as="button"
                        className="w-full py-3 bg-mwezi-tertiary text-white font-bold rounded-[20px] text-xs shadow-sm hover:opacity-95 transition flex items-center justify-center space-x-2"
                    >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out of Mwezi</span>
                    </Link>

                    <p className="text-[10px] text-center text-gray-500">
                        Right-to-be-forgotten: Request complete deletion of all encrypted records anytime in settings.
                    </p>
                </div>
            </div>
        </MobileAppLayout>
    );
}

