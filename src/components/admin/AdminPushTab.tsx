import React, { useEffect, useState } from 'react';
import { auth } from '../../lib/firebase';

const PUSH_URL = 'https://safqah-push.rahaal712.workers.dev';

type Receipt = { model: string; email: string; received: number; opened: number | null };
type Sent = { id: string; title: string; body: string; at: number; receipts: Receipt[] };

export const AdminPushTab: React.FC = () => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [image, setImage] = useState('');
  const [link, setLink] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState('');

  const pickImage = async (file?: File) => {
    if (!file) return setImage('');
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      setImage(canvas.toDataURL('image/jpeg', 0.8));
    } catch {
      setStatus('الملف ده مش صورة مدعومة');
    }
  };

  const [stats, setStats] = useState<{ devices: number; list: Sent[] } | null>(null);
  const [statsError, setStatsError] = useState('');

  const loadStats = async () => {
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const res = await fetch(`${PUSH_URL}/stats`, { headers: { Authorization: `Bearer ${idToken}` } });
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
      setStats(await res.json());
      setStatsError('');
    } catch (e) {
      setStatsError(`تعذر تحميل السجل: ${(e as Error).message}`);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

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
        body: JSON.stringify({ title: title.trim(), body: body.trim(), image: image.split(',')[1], link: link.trim() }),
      });
      if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
      setStatus('اتبعت ✅');
      setTitle('');
      setBody('');
      setLink('');
      setImage('');
      loadStats();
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
      <input className={field} dir="ltr" placeholder="رابط يفتح عند الضغط (اختياري) https://..." value={link} onChange={(e) => setLink(e.target.value)} />
      <label className="block text-sm">
        صورة (اختياري)
        <input key={image ? 'picked' : 'empty'} type="file" accept="image/*" className="block mt-1" onChange={(e) => pickImage(e.target.files?.[0])} />
      </label>
      {image && (
        <div>
          <img src={image} alt="" className="w-full rounded-xl" />
          <button type="button" className="text-sm underline" onClick={() => setImage('')}>شيل الصورة</button>
        </div>
      )}
      <button type="button" onClick={send} disabled={sending} className="w-full rounded-xl bg-[#FEB401] text-black font-bold p-3 disabled:opacity-50">
        {sending ? 'جاري الإرسال...' : 'إرسال'}
      </button>
      {status && <p className="text-sm">{status}</p>}

      <div className="flex justify-between items-center pt-4">
        <h3 className="text-lg font-bold">السجل</h3>
        <button type="button" className="text-sm underline" onClick={loadStats}>تحديث</button>
      </div>
      {statsError && <p className="text-sm">{statsError}</p>}
      {stats && <p className="text-sm">أجهزة مسجلة: {stats.devices}</p>}
      {stats?.list.map((n) => (
        <details key={n.id} className="rounded-xl border border-gray-300 p-3 text-sm">
          <summary>
            <b>{n.title}</b> — وصل: {n.receipts.length} | فتحه: {n.receipts.filter((r) => r.opened).length}
            <div>{new Date(n.at).toLocaleString('ar-EG')}</div>
          </summary>
          {n.receipts.map((r, i) => (
            <p key={i} className="border-t border-gray-200 pt-1 mt-1">
              {r.email || r.model} {r.email && `(${r.model})`} — {r.opened ? 'فتحه' : 'وصله'}
            </p>
          ))}
        </details>
      ))}
    </div>
  );
};
