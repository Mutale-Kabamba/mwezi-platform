import React, { useState, useEffect } from 'react';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link, useForm } from '@inertiajs/react';
import { useTranslation } from '@/i18n/LanguageContext';
import { formatZambianPhonePreview } from '@/utils/formHelpers';
import { Phone, Mail, KeyRound, CheckCircle2 } from 'lucide-react';

export default function ForgotPassword({
    status,
    phoneOtpSent = false,
    phoneOtpTarget = '',
}) {
    const { t } = useTranslation();
    const [method, setMethod] = useState('phone');
    const [otpStep, setOtpStep] = useState(Boolean(phoneOtpSent));

    const emailForm = useForm({
        email: '',
    });

    const phoneSendForm = useForm({
        phone: phoneOtpTarget || '',
    });

    const phoneResetForm = useForm({
        phone: phoneOtpTarget || '',
        otp: '',
        password: '',
        password_confirmation: '',
    });

    useEffect(() => {
        if (phoneOtpSent) {
            setMethod('phone');
            setOtpStep(true);
            if (phoneOtpTarget) {
                phoneSendForm.setData('phone', phoneOtpTarget);
                phoneResetForm.setData('phone', phoneOtpTarget);
            }
        }
    }, [phoneOtpSent, phoneOtpTarget]);

    const submitEmail = (e) => {
        e.preventDefault();
        emailForm.post(route('password.email'));
    };

    const submitPhoneSend = (e) => {
        e.preventDefault();
        phoneSendForm.post(route('password.phone.send'), {
            preserveScroll: true,
            onSuccess: () => {
                phoneResetForm.setData('phone', phoneSendForm.data.phone);
                setOtpStep(true);
            },
        });
    };

    const submitPhoneReset = (e) => {
        e.preventDefault();
        phoneResetForm.post(route('password.phone.reset'), {
            preserveScroll: true,
        });
    };

    const sendPhonePreview = formatZambianPhonePreview(phoneSendForm.data.phone);
    const passwordsEntered = phoneResetForm.data.password.length > 0 && phoneResetForm.data.password_confirmation.length > 0;
    const passwordsMatch = phoneResetForm.data.password === phoneResetForm.data.password_confirmation;

    return (
        <GuestLayout>
            <Head title={t('auth_forgot_password', 'Forgot Password')} />

            {/* Method Switcher: Phone SMS OTP vs Email Link */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl mb-4">
                <button
                    type="button"
                    onClick={() => setMethod('phone')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                        method === 'phone' ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                    }`}
                >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Phone (SMS OTP)</span>
                </button>
                <button
                    type="button"
                    onClick={() => setMethod('email')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                        method === 'email' ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                    }`}
                >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email Link</span>
                </button>
            </div>

            {status && (
                <div className="mb-4 flex items-start gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{status}</span>
                </div>
            )}

            {method === 'phone' ? (
                !otpStep ? (
                    <form onSubmit={submitPhoneSend} className="space-y-3.5">
                        <p className="text-xs text-[#5E546B] leading-relaxed">
                            Enter the phone number you registered with and we will send a 6-digit SMS verification code to reset your password.
                        </p>

                        <div>
                            <label htmlFor="phone" className="block text-xs font-bold text-[#3C334B] mb-1">
                                Phone Number
                            </label>
                            <TextInput
                                id="phone"
                                type="tel"
                                name="phone"
                                value={phoneSendForm.data.phone}
                                placeholder="0977 123 456 or +260 977 123 456"
                                className="mt-1 block w-full"
                                isFocused={true}
                                required
                                onChange={(e) => phoneSendForm.setData('phone', e.target.value)}
                            />
                            {sendPhonePreview.hint && (
                                <p className={`text-[11px] mt-1 font-medium ${sendPhonePreview.valid ? 'text-emerald-600' : 'text-amber-600'}`}>
                                    {sendPhonePreview.valid ? `✓ ${sendPhonePreview.hint}` : sendPhonePreview.hint}
                                </p>
                            )}
                            <InputError message={phoneSendForm.errors.phone} className="mt-1.5" />
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setOtpStep(true)}
                                className="text-xs font-semibold text-[#7C3AED] hover:underline"
                            >
                                Already have a code?
                            </button>
                            <PrimaryButton disabled={phoneSendForm.processing}>
                                {phoneSendForm.processing ? 'Sending SMS...' : 'Send 6-Digit Code'}
                            </PrimaryButton>
                        </div>
                    </form>
                ) : (
                    <form onSubmit={submitPhoneReset} className="space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#2D2638] inline-flex items-center gap-1.5">
                                <KeyRound className="w-3.5 h-3.5 text-[#7C3AED]" />
                                <span>Enter SMS Code &amp; New Password</span>
                            </span>
                            <button
                                type="button"
                                onClick={() => setOtpStep(false)}
                                className="text-[11px] font-bold text-[#7C3AED] hover:underline"
                            >
                                Resend code
                            </button>
                        </div>

                        <div>
                            <label htmlFor="reset-phone" className="block text-[11px] font-bold text-[#4A4158] mb-1">
                                Phone Number
                            </label>
                            <TextInput
                                id="reset-phone"
                                type="tel"
                                value={phoneResetForm.data.phone}
                                placeholder="+260977123456"
                                className="block w-full"
                                required
                                onChange={(e) => phoneResetForm.setData('phone', e.target.value)}
                            />
                            <InputError message={phoneResetForm.errors.phone} className="mt-1" />
                        </div>

                        <div>
                            <label htmlFor="otp" className="block text-[11px] font-bold text-[#4A4158] mb-1">
                                6-Digit SMS Code
                            </label>
                            <TextInput
                                id="otp"
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={phoneResetForm.data.otp}
                                placeholder="123456"
                                className="block w-full tracking-[0.35em] text-center font-extrabold"
                                required
                                onChange={(e) =>
                                    phoneResetForm.setData('otp', e.target.value.replace(/\D/g, '').slice(0, 6))
                                }
                            />
                            <InputError message={phoneResetForm.errors.otp} className="mt-1" />
                        </div>

                        <div>
                            <label htmlFor="new-password" className="block text-[11px] font-bold text-[#4A4158] mb-1">
                                New Password
                            </label>
                            <TextInput
                                id="new-password"
                                type="password"
                                value={phoneResetForm.data.password}
                                placeholder="Minimum 8 characters"
                                className="block w-full"
                                required
                                onChange={(e) => phoneResetForm.setData('password', e.target.value)}
                            />
                            <InputError message={phoneResetForm.errors.password} className="mt-1" />
                        </div>

                        <div>
                            <label htmlFor="confirm-password" className="block text-[11px] font-bold text-[#4A4158] mb-1">
                                Confirm New Password
                            </label>
                            <TextInput
                                id="confirm-password"
                                type="password"
                                value={phoneResetForm.data.password_confirmation}
                                placeholder="Re-enter new password"
                                className="block w-full"
                                required
                                onChange={(e) => phoneResetForm.setData('password_confirmation', e.target.value)}
                            />
                            {passwordsEntered && (
                                <p className={`text-[11px] mt-1 font-medium ${passwordsMatch ? 'text-emerald-600' : 'text-rose-600'}`}>
                                    {passwordsMatch ? '✓ Passwords match' : 'Passwords do not match'}
                                </p>
                            )}
                            <InputError message={phoneResetForm.errors.password_confirmation} className="mt-1" />
                        </div>

                        <div className="pt-1 flex justify-end">
                            <PrimaryButton disabled={phoneResetForm.processing}>
                                {phoneResetForm.processing ? 'Resetting...' : 'Reset Password'}
                            </PrimaryButton>
                        </div>
                    </form>
                )
            ) : (
                <form onSubmit={submitEmail} className="space-y-3.5">
                    <p className="text-xs text-[#5E546B] leading-relaxed">
                        {t(
                            'auth_forgot_desc',
                            'Forgot your password? Enter your email address and we will send you a password reset link.'
                        )}
                    </p>

                    <div>
                        <TextInput
                            id="email"
                            type="email"
                            name="email"
                            value={emailForm.data.email}
                            placeholder="you@example.com"
                            className="mt-1 block w-full"
                            isFocused={true}
                            onChange={(e) => emailForm.setData('email', e.target.value)}
                        />
                        <InputError message={emailForm.errors.email} className="mt-1.5" />
                    </div>

                    <div className="flex items-center justify-end">
                        <PrimaryButton disabled={emailForm.processing}>
                            {emailForm.processing
                                ? t('loading', 'Sending...')
                                : t('auth_reset_link_btn', 'Email Password Reset Link')}
                        </PrimaryButton>
                    </div>
                </form>
            )}

            <div className="mt-5 pt-3 border-t border-slate-100 text-center">
                <Link href={route('login')} className="text-xs font-semibold text-[#7A6F8A] hover:text-[#7C3AED]">
                    Back to Sign In
                </Link>
            </div>
        </GuestLayout>
    );
}
