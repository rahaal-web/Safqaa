import React, { useState } from 'react';
import { auth } from '../../lib/firebase';

const PUSH_URL = 'https://safqah-push.rahaal712.workers.dev';

export const AdminPushTab: React.FC = () => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState('');

  const send = async () => {
    if (!title.trim() || !body.trim()) return setStatus('اكتب العنوان والنص الأول');
    if (!window.confirm('الإشعار هيوصل لكل مستخدمي التطبيق. تبعته؟')) return;
    setSending(true);
    setStatus('');
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch(PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ title: title.trim(), body: body.trim() }),
      });
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
      setStatus('اتبعت ✅');
      setTitle('');
      setBody('');
    } catch (e) {
      setStatus(`فشل الإرسال: ${(e as Error).message}`);
    } finally {
      setSending(false);
    }
  };

  const field = 'w-full rounded-xl border border-gray-300 bg-white text-gray-900 p-3';

  return (
    <div dir="rtl" className="max-w-lg space-y-3">
      <h3 className="text-lg font-bold">إرسال إشعار</h3>
      <input className={field} placeholder="العنوان" maxLength={65} value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className={field} placeholder="نص الإشعار" rows={4} maxLength={240} value={body} onChange={(e) => setBody(e.target.value)} />
      <button type="button" onClick={send} disabled={sending} className="w-full rounded-xl bg-[#FEB401] text-black font-bold p-3 disabled:opacity-50">
        {sending ? 'جاري الإرسال...' : 'إرسال'}
      </button>
      {status && <p className="text-sm">{status}</p>}
    </div>
  );
};
