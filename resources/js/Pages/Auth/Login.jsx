import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { useTranslation } from '@/i18n/LanguageContext';
import { LunaFloralBackdrop } from '@/Components/LunaSideDrawer';
import {
    ChevronLeft,
    Eye,
    EyeOff,
    Globe,
    Moon,
    ArrowRight,
    CheckCircle2,
} from 'lucide-react';

export default function Login({ status, canResetPassword }) {
    const { t, locale, setLocale, languages } = useTranslation();
    const [showLangMenu, setShowLangMenu] = useState(false);
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: true,
    });

    const [showPassword, setShowPassword] = useState(false);

    const submit = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <div className="relative min-h-app-screen w-full overflow-hidden bg-[#F8EAE6] flex items-center justify-center p-0 xl:p-6 font-sans selection:bg-purple-200/60 selection:text-[#2D2638]">
            <Head title="Sign In - Mwezi" />

            {/* Ambient Soft Pastel Mesh Background */}
            <div className="pointer-events-none fixed inset-0 overflow-hidden">
                <div className="absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full bg-[#FADCD3] opacity-90 blur-3xl" />
                <div className="absolute top-1/4 -right-28 h-[460px] w-[460px] rounded-full bg-[#D8C2FA] opacity-75 blur-3xl" />
                <div className="absolute -bottom-32 left-1/4 h-[440px] w-[440px] rounded-full bg-[#F3D2E5] opacity-85 blur-3xl" />
                <div className="absolute bottom-10 right-10 h-[300px] w-[300px] rounded-full bg-[#E5D4FC] opacity-70 blur-3xl" />
            </div>

            {/* Minimal Frosted Glass Shell (Full-view on all phones & tablets, centered frame on desktop) */}
            <div className="relative z-10 w-full xl:max-w-[440px] min-h-app-screen xl:min-h-[720px] xl:max-h-[92dvh] rounded-none xl:rounded-[36px] bg-white/45 backdrop-blur-2xl border-0 xl:border xl:border-white/80 shadow-none xl:shadow-[0_24px_60px_-15px_rgba(92,71,112,0.16)] px-6 sm:px-8 safe-top safe-bottom xl:py-7 flex flex-col justify-between overflow-hidden">
                <LunaFloralBackdrop />

                {/* Top Utility Bar */}
                <div className="flex items-center justify-between text-xs">
                    <Link
                        href="/"
                        className="p-2 -ml-2 rounded-full text-[#5E546B] hover:text-[#2D2638] hover:bg-white/60 transition active:scale-95"
                        aria-label="Back"
                    >
                        <ChevronLeft className="w-5 h-5" />
                    </Link>

                    <div className="flex items-center space-x-2">
                        {/* Language Switcher */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setShowLangMenu(!showLangMenu)}
                                className="inline-flex items-center space-x-1.5 rounded-full bg-white/55 hover:bg-white/80 border border-white/80 px-2.5 py-1 text-[11px] font-semibold text-[#3C334B] transition"
                                title="Choose Language"
                            >
                                <Globe className="w-3 h-3 text-[#6E637C]" />
                                <span className="uppercase">{locale}</span>
                            </button>

                            {showLangMenu && (
                                <>
                                    <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setShowLangMenu(false)} />
                                    <div className="absolute right-0 top-full mt-2 w-44 rounded-2xl bg-white/95 backdrop-blur-xl shadow-xl border border-white py-1.5 z-50 text-[#2D2638]">
                                        {languages.map((lang) => (
                                            <button
                                                key={lang.code}
                                                type="button"
                                                onClick={() => {
                                                    setLocale(lang.code);
                                                    setShowLangMenu(false);
                                                }}
                                                className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition ${locale === lang.code
                                                    ? 'bg-purple-50 text-[#2D2638] font-bold'
                                                    : 'text-[#5E546B] hover:bg-slate-50/80'
                                                    }`}
                                            >
                                                <div className="flex items-center space-x-2">
                                                    <span>{lang.flag}</span>
                                                    <span>{lang.localName}</span>
                                                </div>
                                                {locale === lang.code && (
                                                    <CheckCircle2 className="w-3.5 h-3.5 text-purple-600" />
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>

                        <Link
                            href="/register"
                            className="rounded-full bg-white/60 hover:bg-white/85 border border-white/85 px-3 py-1 text-[11px] font-semibold text-[#2D2638] transition active:scale-95"
                        >
                            {t('auth_sign_up', 'Sign up')}
                        </Link>
                    </div>
                </div>

                {/* Centered Minimal Brand Header */}
                <div className="text-center pt-2">
                    <div className="inline-flex items-center space-x-2 text-[#2D2638]">
                        <div className="w-7 h-7 rounded-full bg-white/75 border border-white flex items-center justify-center shadow-xs">
                            <Moon className="w-4 h-4 text-[#3D334D]" strokeWidth={2.2} />
                        </div>
                        <span className="text-lg font-bold tracking-tight">Mwezi</span>
                    </div>
                    <p className="text-[11px] font-medium text-[#6E637C] mt-1">
                        {t('app_subtitle', 'Menstrual Health & Dignity')}
                    </p>
                </div>

                {/* Main Login Form */}
                <div className="my-auto py-4 space-y-5">
                    <div className="text-center space-y-1">
                        <h1 className="text-[28px] font-bold tracking-tight text-[#2D2638] leading-tight">
                            {t('auth_login_title', 'Welcome Back')}
                        </h1>
                        <p className="text-[13px] text-[#5E546B]">
                            {t('auth_login_desc', "We're excited to see you again")}
                        </p>
                    </div>

                    {status && (
                        <div className="text-xs font-semibold text-emerald-800 bg-emerald-50/85 p-3 rounded-2xl border border-emerald-200/80 text-center">
                            {status}
                        </div>
                    )}

                    <form onSubmit={submit} className="space-y-3.5">
                        <div>
                            <input
                                type="text"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                placeholder={t('auth_identifier_placeholder', 'Email address or Phone')}
                                className="w-full px-4 py-3.5 rounded-2xl bg-white/70 border border-white/90 text-sm text-[#2D2638] placeholder:text-[#8A7F99] placeholder:text-xs focus:outline-none focus:bg-white focus:border-[#9B7BB8] focus:ring-2 focus:ring-purple-200/60 transition shadow-2xs"
                                required
                            />
                            {errors.email && (
                                <p className="text-[11px] text-rose-600 mt-1.5 pl-1 font-medium">{errors.email}</p>
                            )}
                        </div>

                        <div>
                            <div className="relative flex items-center">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    placeholder={t('auth_password', 'Password')}
                                    className="w-full px-4 py-3.5 pr-11 rounded-2xl bg-white/70 border border-white/90 text-sm text-[#2D2638] placeholder:text-[#8A7F99] placeholder:text-xs focus:outline-none focus:bg-white focus:border-[#9B7BB8] focus:ring-2 focus:ring-purple-200/60 transition shadow-2xs"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3.5 text-[#7C718B] hover:text-[#2D2638] transition"
                                    tabIndex={-1}
                                    aria-label="Toggle password visibility"
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            {errors.password && (
                                <p className="text-[11px] text-rose-600 mt-1.5 pl-1 font-medium">{errors.password}</p>
                            )}

                            {canResetPassword && (
                                <div className="text-right mt-2">
                                    <Link
                                        href={route('password.request')}
                                        className="text-[11px] text-[#6E637C] hover:text-[#2D2638] transition font-medium"
                                    >
                                        {t('auth_forgot_password', 'Forgot password?')}
                                    </Link>
                                </div>
                            )}
                        </div>

                        <div className="pt-1">
                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full rounded-full bg-white/80 hover:bg-white border border-white/95 shadow-[0_10px_28px_-8px_rgba(92,71,112,0.18)] px-6 py-3.5 flex items-center justify-between text-[#2D2638] font-semibold text-sm transition active:scale-[0.99] disabled:opacity-60"
                            >
                                <span>{processing ? t('loading', 'Logging in...') : t('auth_log_in', 'Log in')}</span>
                                <ArrowRight className="w-4 h-4 text-[#2D2638]" />
                            </button>
                        </div>

                        <div className="text-center pt-1 text-xs text-[#5E546B]">
                            <span>{t('auth_new_to_mwezi', 'New to Mwezi?')} </span>
                            <Link
                                href="/register"
                                className="text-[#2D2638] font-bold hover:underline"
                            >
                                {t('auth_sign_up', 'Sign up')}
                            </Link>
                        </div>
                    </form>
                </div>

                {/* Bottom Safe Spacer */}
                <div className="pt-2 text-center">
                    <div className="flex items-center justify-center flex-wrap gap-x-2 text-[10.5px] font-medium text-[#7A6F8A]">
                        <Link href="/terms" className="hover:text-[#2D2638] transition">T&amp;Cs</Link>
                        <span className="opacity-50">·</span>
                        <Link href="/privacy" className="hover:text-[#2D2638] transition">Privacy Policy</Link>
                        <span className="opacity-50">·</span>
                        <Link href="/data-protection" className="hover:text-[#2D2638] transition">Data Protection</Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
