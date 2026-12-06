import React, { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from './BrandLogo';

export const AuthPage: React.FC = () => {
  const {
    user,
    authLoading,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerification,
    navigate,
    t,
    isRtl,
  } = useStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = useState(false);

  if (user && !user.emailVerified) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl p-8 border border-neutral-200 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
            <MailCheck className="w-6 h-6" />
          </div>
          <h1 className="font-display font-bold text-xl text-[#111114]">
            {isRtl ? 'تأكيد البريد الإلكتروني' : 'Verify your email'}
          </h1>
          <p className="text-sm text-neutral-600">
            {isRtl ? (
              <>
                أرسلنا رابط التفعيل إلى <strong>{user.email}</strong>. افتح الرابط ثم حدّث الصفحة لإتمام الطلبات.
              </>
            ) : (
              <>
                We sent a verification link to <strong>{user.email}</strong>. Click the link, then refresh this page to unlock checkout and saved orders.
              </>
            )}
          </p>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="py-3 rounded-full bg-[#111114] text-white text-sm font-semibold cursor-pointer"
            >
              {isRtl ? 'لقد فعّلت بريدي الإلكتروني' : 'I Verified My Email'}
            </button>
            <button
              type="button"
              onClick={() => void resendVerification()}
              className="py-3 rounded-full border border-neutral-200 text-sm font-semibold text-[#111114] cursor-pointer"
            >
              {isRtl ? 'إعادة إرسال رابط التفعيل' : 'Resend Verification Email'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (mode === 'login') {
      const res = await signInWithEmail(email, password);
      if (!res.ok && res.error) setErrorMsg(res.error);
    } else {
      const res = await signUpWithEmail(name, email, password);
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
      } else if (res.needsVerification) {
        setNeedsVerify(true);
      }
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10 sm:py-14">
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-neutral-100 shadow-[0_12px_36px_rgba(0,0,0,0.06)] space-y-6">
        <div className="text-center space-y-2">
          <BrandLogo size="md" showSubtitle />
          <h1 className="font-display font-bold text-xl text-[#111114] pt-2">
            {mode === 'login' ? t.auth.welcomeBack : t.auth.createAccount}
          </h1>
          <p className="text-xs text-neutral-500">
            {t.auth.subtitle}
          </p>
        </div>

        {/* Google One-Click Verified Sign In */}
        <button
          type="button"
          disabled={authLoading}
          onClick={() => void signInWithGoogle()}
          className="w-full py-3.5 px-5 rounded-full bg-[#111114] hover:bg-neutral-800 text-white text-sm font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
            />
          </svg>
          <span>{t.auth.googleBtn}</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-neutral-400">
          <div className="flex-1 h-px bg-neutral-200" />
          <span>{t.auth.orEmail}</span>
          <div className="flex-1 h-px bg-neutral-200" />
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 p-1 rounded-full bg-[#F5F5F7]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            className={`py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-white text-[#111114] shadow-xs' : 'text-neutral-500'
            }`}
          >
            {t.auth.signIn}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            className={`py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-white text-[#111114] shadow-xs' : 'text-neutral-500'
            }`}
          >
            {t.auth.register}
          </button>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-[#DF1B33] leading-relaxed">
            {errorMsg}
          </div>
        )}

        {needsVerify && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {isRtl
              ? 'تم إنشاء الحساب! تفقد بريدك الإلكتروني لتأكيد الحساب.'
              : 'Account created! Check your inbox for the verification link.'}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.checkout.fullName}
              className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
            />
          )}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.auth.emailPlaceholder}
            className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t.auth.passwordPlaceholder}
            className="w-full px-4 py-3 rounded-2xl bg-[#F5F5F7] text-sm focus:outline-none focus:ring-2 focus:ring-[#DF1B33]"
          />

          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-3.5 rounded-full bg-[#DF1B33] hover:bg-[#C21429] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {authLoading
              ? t.auth.pleaseWait
              : mode === 'login'
              ? t.auth.signIn
              : t.auth.register}
          </button>
        </form>

        <button
          type="button"
          onClick={() => navigate('home')}
          className="w-full text-center text-xs text-neutral-500 hover:text-[#111114] cursor-pointer"
        >
          {t.auth.guest}
        </button>
      </div>
    </div>
  );
};
