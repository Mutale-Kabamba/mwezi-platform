import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { useTranslation } from '@/i18n/LanguageContext';
import { LunaFloralBackdrop, MweziMoonIcon } from '@/Components/LunaSideDrawer';
import {
    Eye,
    EyeOff,
    Globe,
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
        <div className="fixed inset-0 xl:relative min-h-app-screen h-app-screen w-full overflow-hidden bg-[#F8EAE6] flex items-center justify-center p-0 xl:p-6 font-sans selection:bg-purple-200/60 selection:text-[#2D2638]">
            <Head title="Sign In - Mwezi" />

            {/* Ambient Soft Pastel Mesh Background */}
            <div className="pointer-events-none fixed inset-0 overflow-hidden">
                <div className="absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full bg-[#FADCD3] opacity-90 blur-3xl" />
                <div className="absolute top-1/4 -right-28 h-[460px] w-[460px] rounded-full bg-[#D8C2FA] opacity-75 blur-3xl" />
                <div className="absolute -bottom-32 left-1/4 h-[440px] w-[440px] rounded-full bg-[#F3D2E5] opacity-85 blur-3xl" />
                <div className="absolute bottom-10 right-10 h-[300px] w-[300px] rounded-full bg-[#E5D4FC] opacity-70 blur-3xl" />
            </div>

            {/* Full-Screen Frosted Glass Shell matching Splash Page Layout */}
            <div className="relative z-10 w-full h-full xl:h-auto xl:max-w-[440px] xl:min-h-[720px] xl:max-h-[92dvh] rounded-none xl:rounded-[36px] bg-white/50 backdrop-blur-2xl border-0 xl:border xl:border-white/80 shadow-none xl:shadow-[0_24px_60px_-15px_rgba(92,71,112,0.16)] px-6 sm:px-8 safe-top safe-bottom xl:py-7 flex flex-col justify-between overflow-y-auto">
                <LunaFloralBackdrop />

                {/* Top Bar: Logo (Top Left) + Language Selector Only (Top Right) */}
                <div className="relative z-20 flex items-center justify-between">
                    <Link
                        href="/"
                        className="inline-flex items-center space-x-2 text-[#2D2638]"
                    >
                        <div className="w-8 h-8 rounded-full bg-white/85 border border-white flex items-center justify-center shadow-2xs">
                            <MweziMoonIcon className="w-5 h-5" />
                        </div>
                        <span className="text-base font-bold tracking-tight">
                            {t('app_title', 'Mwezi')}
                        </span>
                    </Link>

                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setShowLangMenu((prev) => !prev)}
                            className="inline-flex items-center space-x-1.5 rounded-full bg-white/65 hover:bg-white/90 border border-white px-3 py-1.5 text-[11px] font-semibold text-[#3C334B] transition"
                            title="Choose Language"
                        >
                            <Globe className="w-3.5 h-3.5 text-[#6E637C]" />
                            <span className="uppercase">{locale}</span>
                        </button>

                        {showLangMenu && (
                            <>
                                <div
                                    className="fixed inset-0 z-40 bg-transparent"
                                    onClick={() => setShowLangMenu(false)}
                                />
                                <div className="absolute right-0 top-full mt-2 w-44 rounded-2xl bg-white/95 backdrop-blur-xl shadow-xl border border-white py-1.5 z-50 text-[#2D2638]">
                                    <div className="px-3 py-1 text-[10px] font-bold uppercase text-[#8A7F99] tracking-wider border-b border-slate-100">
                                        {t('select_language', 'Select Language')}
                                    </div>
                                    {languages.map((lang) => (
                                        <button
                                            key={lang.code}
                                            type="button"
                                            onClick={() => {
                                                setLocale(lang.code);
                                                setShowLangMenu(false);
                                            }}
                                            className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition ${
                                                locale === lang.code
                                                    ? 'bg-purple-50 text-[#2D2638] font-bold'
                                                    : 'text-[#5E546B] hover:bg-slate-50/80'
                                            }`}
                                        >
                                            <div className="flex items-center space-x-2">
                                                <span>{lang.flag}</span>
                                                <span>{lang.localName}</span>
                                            </div>
                                            {locale === lang.code && (
                                                <CheckCircle2 className="w-3.5 h-3.5 text-[#7C3AED]" />
                                            )}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Main Login Form */}
                <div className="relative z-10 my-auto py-6 space-y-5">
                    <div className="text-center space-y-1.5">
                        <h1 className="text-[28px] font-bold tracking-tight text-[#2D2638] leading-tight">
                            {t('auth_login_title', 'Welcome Back')}
                        </h1>
                        <p className="text-[13px] text-[#5E546B]">
                            {t('auth_login_desc', "We're excited to see you again")}
                        </p>
                    </div>

                    {status && (
                        <div className="text-xs font-semibold text-emerald-800 bg-emerald-50/90 p-3 rounded-2xl border border-emerald-200 text-center">
                            {status}
                        </div>
                    )}

                    <form onSubmit={submit} className="space-y-4">
                        <div>
                            <label
                                htmlFor="login-identifier"
                                className="block text-xs font-bold text-[#3C334B] mb-1.5 pl-1"
                            >
                                {t('auth_identifier_label', 'Email or Phone Number')}
                            </label>
                            <input
                                id="login-identifier"
                                type="text"
                                autoComplete="username"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                placeholder={t('auth_identifier_placeholder', 'Email address or Phone')}
                                className="w-full px-4 py-3.5 rounded-2xl bg-white/95 border border-[#D4C6E6] text-sm text-[#2D2638] placeholder:text-[#8A7F99] placeholder:text-xs focus:outline-none focus:bg-white focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-200/70 transition shadow-xs"
                                required
                            />
                            {errors.email && (
                                <p className="text-[11px] text-rose-600 mt-1.5 pl-1 font-medium">{errors.email}</p>
                            )}
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1.5 px-1">
                                <label
                                    htmlFor="login-password"
                                    className="block text-xs font-bold text-[#3C334B]"
                                >
                                    {t('auth_password', 'Password')}
                                </label>
                                {canResetPassword && (
                                    <Link
                                        href={route('password.request')}
                                        className="text-[11px] text-[#7C3AED] hover:underline transition font-semibold"
                                    >
                                        {t('auth_forgot_password', 'Forgot password?')}
                                    </Link>
                                )}
                            </div>
                            <div className="relative flex items-center">
                                <input
                                    id="login-password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    placeholder={t('auth_password_placeholder', 'Enter your password')}
                                    className="w-full px-4 py-3.5 pr-11 rounded-2xl bg-white/95 border border-[#D4C6E6] text-sm text-[#2D2638] placeholder:text-[#8A7F99] placeholder:text-xs focus:outline-none focus:bg-white focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-200/70 transition shadow-xs"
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
                        </div>

                        <div className="pt-1">
                            <button
                                type="submit"
                                disabled={processing}
                                className="w-full rounded-full bg-[#2D2638] hover:bg-[#3B314A] text-white shadow-[0_12px_28px_-8px_rgba(45,38,56,0.35)] px-6 py-3.5 flex items-center justify-between font-semibold text-sm transition active:scale-[0.99] disabled:opacity-60"
                            >
                                <span>{processing ? t('loading', 'Logging in...') : t('auth_log_in', 'Log in')}</span>
                                <ArrowRight className="w-4 h-4 text-white" />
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
                <div className="relative z-10 pt-2 text-center">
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
