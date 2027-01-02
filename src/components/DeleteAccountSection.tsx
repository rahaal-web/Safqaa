import React, { useState } from 'react';
import {
  EmailAuthProvider,
  deleteUser,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
} from 'firebase/auth';
import { AlertTriangle, ShieldAlert, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { auth, googleProvider } from '../lib/firebase';
import { deleteAccountData } from '../services/firestoreService';

interface DeleteAccountSectionProps {
  onDeleted?: () => void;
  compact?: boolean;
}

export const DeleteAccountSection: React.FC<DeleteAccountSectionProps> = ({
  onDeleted,
  compact = false,
}) => {
  const { user, userProfile, merchantAccount, isRtl, navigate, showToast, signOutUser } = useStore();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!user) return null;

  const isMerchantRestricted =
    merchantAccount?.status === 'suspended' ||
    merchantAccount?.status === 'revoked' ||
    userProfile?.merchantStatus === 'suspended' ||
    userProfile?.merchantStatus === 'revoked';

  const isGoogleProvider = user.providerData.some((p) => p.providerId === 'google.com');
  const isPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  const expectedWord = isRtl ? 'حذف' : 'DELETE';
  const matchesWord =
    confirmText.trim().toUpperCase() === 'DELETE' || confirmText.trim() === 'حذف';

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!understood) {
      setErrorMsg(
        isRtl
          ? 'يرجى تأكيد فهمك أن حذف الحساب نهائي ولا يمكن التراجع عنه.'
          : 'Please confirm you understand that account deletion is permanent.'
      );
      return;
    }

    if (!matchesWord) {
      setErrorMsg(
        isRtl
          ? `اكتب كلمة "${expectedWord}" للمتابعة.`
          : `Type "${expectedWord}" to confirm deletion.`
      );
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setErrorMsg(
        isRtl
          ? 'انتهت جلسة تسجيل الدخول. يرجى تسجيل الدخول مرة أخرى ثم المحاولة.'
          : 'Your session expired. Please sign in again and retry.'
      );
      return;
    }

    setBusy(true);
    try {
      // Re-authenticate FIRST before modifying or deleting any user data
      if (isPasswordProvider && currentUser.email) {
        if (!password) {
          setErrorMsg(
            isRtl
              ? 'يرجى إدخال كلمة المرور الحالية لإعادة التحقق.'
              : 'Please enter your current password to re-authenticate.'
          );
          setBusy(false);
          return;
        }
        const credential = EmailAuthProvider.credential(currentUser.email, password);
        await reauthenticateWithCredential(currentUser, credential);
      } else if (isGoogleProvider) {
        await reauthenticateWithPopup(currentUser, googleProvider);
      }

      await deleteAccountData(currentUser.uid);

      try {
        await deleteUser(currentUser);
      } catch (authErr: unknown) {
        const code = (authErr as { code?: string })?.code || '';
        if (code === 'auth/requires-recent-login') {
          setErrorMsg(
            isRtl
              ? 'تم إخفاء بياناتك الشخصية، لكن يتطلب حذف حساب الدخول تسجيل دخول حديث. سجّل الدخول مرة أخرى وأكمل الحذف.'
              : 'Your personal data was cleared, but deleting the login account requires a recent sign-in. Please sign in again and retry.'
          );
          setBusy(false);
          return;
        }
        throw authErr;
      }

      try {
        localStorage.removeItem('safqa_cart_guest_v1');
        localStorage.removeItem('safqa_pending_phone_v1');
        sessionStorage.clear();
      } catch {
        // ignore storage cleanup errors
      }

      showToast(
        isRtl
          ? 'تم حذف حسابك وبياناتك الشخصية نهائياً.'
          : 'Your account and personal data have been permanently deleted.',
        'success'
      );
      setConfirmOpen(false);
      if (onDeleted) {
        onDeleted();
      } else {
        void signOutUser().catch(() => {});
        navigate('home', { replace: true });
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setErrorMsg(
          isRtl
            ? 'كلمة المرور غير صحيحة. لم يتم حذف أي بيانات.'
            : 'Incorrect password. No data was deleted.'
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg(
          isRtl
            ? 'تم إلغاء إعادة التحقق عبر Google. لم يتم حذف حسابك.'
            : 'Google re-authentication was cancelled. Your account was not deleted.'
        );
      } else if (code === 'auth/requires-recent-login') {
        setErrorMsg(
          isRtl
            ? 'يرجى تسجيل الخروج ثم تسجيل الدخول مجدداً قبل حذف الحساب.'
            : 'Please sign out and sign back in before deleting your account.'
        );
      } else if (code === 'permission-denied' || code === 'firestore/permission-denied') {
        setErrorMsg(
          isRtl
            ? 'لا يمكن حذف هذا الحساب حالياً بسبب تقييده. يرجى التواصل مع الدعم الفني.'
            : 'This account cannot be deleted right now because it is restricted. Please contact support.'
        );
      } else if (err instanceof Error && err.message.includes('موقوف أو ملغي')) {
        setErrorMsg(
          isRtl
            ? err.message
            : 'Merchant accounts or applications that are suspended or revoked cannot be deleted. Please contact support.'
        );
      } else {
        setErrorMsg(
          isRtl
            ? 'تعذر إكمال حذف الحساب الآن. حاول مرة أخرى أو راسل الدعم.'
            : 'Could not delete your account right now. Please try again or contact support.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } rounded-3xl border border-red-200 dark:border-red-500/30 bg-red-50/60 dark:bg-red-500/10 space-y-4`}
    >
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-2xl bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-5 h-5" />
        </span>
        <div className="space-y-1">
          <h3 className="font-display font-bold text-sm sm:text-base text-red-700 dark:text-red-300">
            {isRtl ? 'حذف الحساب نهائياً' : 'Delete My Account Permanently'}
          </h3>
          <p className="text-xs text-red-800/90 dark:text-red-200/85 leading-relaxed">
            {isRtl
              ? 'سيتم حذف حساب الدخول، الملف الشخصي، العناوين، السلة، المفضلة، الإشعارات، التقييمات، تذاكر الدعم والصور المرفوعة التابعة لك. قد نحتفظ بسجلات الطلبات بشكل مجهول الهوية لأغراض محاسبية وقانونية فقط.'
              : 'This permanently deletes your sign-in account, profile, addresses, cart, wishlist, notifications, reviews, support tickets, and uploaded images. Order records may be retained in anonymized form for accounting and legal purposes only.'}
          </p>
        </div>
      </div>

      {isMerchantRestricted ? (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/35 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {isRtl
              ? 'لا يمكن حذف حساب التاجر أو طلب الانضمام لأن الحساب موقوف أو ملغي حالياً. يرجى التواصل مع إدارة المتجر.'
              : 'Suspended or revoked merchant accounts and applications cannot be deleted. Please contact store administration.'}
          </span>
        </div>
      ) : !confirmOpen ? (
        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setConfirmOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          <span>{isRtl ? 'حذف حسابي' : 'Delete my account'}</span>
        </button>
      ) : (
        <form onSubmit={handleDelete} className="space-y-3.5 pt-2 border-t border-red-200 dark:border-red-500/25">
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-white/90 dark:bg-[#1D1D26] border border-red-300 dark:border-red-500/40 text-xs font-semibold text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isPasswordProvider && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-red-800 dark:text-red-200 block">
                {isRtl
                  ? 'أدخل كلمة المرور الحالية لتأكيد هويتك'
                  : 'Enter your current password to verify your identity'}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRtl ? 'كلمة المرور الحالية' : 'Current password'}
                className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-[#1D1D26] border border-red-200 dark:border-red-500/35 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
          )}

          {isGoogleProvider && !isPasswordProvider && (
            <p className="text-xs text-red-800/90 dark:text-red-200/85 bg-white/70 dark:bg-[#1D1D26]/70 rounded-2xl p-3">
              {isRtl
                ? 'عند الضغط على تأكيد الحذف، ستظهر نافذة Google لإعادة التحقق من هويتك قبل حذف الحساب.'
                : 'When you confirm deletion, a Google sign-in prompt will ask you to re-verify your identity before your account is removed.'}
            </p>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-red-800 dark:text-red-200 block">
              {isRtl
                ? 'اكتب كلمة "حذف" للتأكيد النهائي'
                : 'Type "DELETE" to confirm'}
            </label>
            <input
              type="text"
              required
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={expectedWord}
              className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-[#1D1D26] border border-red-200 dark:border-red-500/35 text-sm font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-red-800 dark:text-red-200 cursor-pointer">
            <input
              type="checkbox"
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
              className="mt-0.5 accent-red-600 w-4 h-4 shrink-0"
            />
            <span>
              {isRtl
                ? 'أفهم أن هذا الإجراء نهائي ولا يمكن استرجاع حسابي أو بياناتي بعد الحذف.'
                : 'I understand this action is permanent and my account and personal data cannot be recovered.'}
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {busy
                  ? isRtl
                    ? 'جاري حذف الحساب...'
                    : 'Deleting account...'
                  : isRtl
                  ? 'تأكيد الحذف النهائي'
                  : 'Confirm Permanent Deletion'}
              </span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirmOpen(false);
                setPassword('');
                setConfirmText('');
                setUnderstood(false);
                setErrorMsg(null);
              }}
              className="px-4 py-2.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
