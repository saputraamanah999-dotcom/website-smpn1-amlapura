// Web Push (VAPID) untuk notifikasi browser — SMP Negeri 1 Amlapura.
//
// Cara kerja:
//  - Kunci VAPID disimpan di tabel site_settings dengan prefix "x_"
//    (x_vapid_public_key / x_vapid_private_key, diisi migrasi_v12.sql).
//    Prefix x_ = rahasia: tidak pernah ikut terkirim ke map settings publik
//    (/api/content?resource=site_settings), sehingga kunci privat tidak bocor.
//  - Langganan browser disimpan di tabel push_subscriptions (endpoint unik).
//  - sendPushToStaff() mengirim ke semua langganan akun staf (lonceng admin),
//    sendPushToUsers() ke akun tertentu (peminjam, pendaftar, siswa, wali).
//  - Semua kegagalan diabaikan (push adalah tambahan, bukan jalur utama);
//    langganan yang mati (404/410) dihapus otomatis.
import webpush from 'web-push';
import supabase from './db-client.js';

const SUBJECT = 'mailto:info@smpn1amlapura.my.id';
let keysCache = null; // { pub, priv, at }

async function vapidKeys() {
  if (keysCache && Date.now() - keysCache.at < 10 * 60 * 1000) return keysCache;
  try {
    const { data } = await supabase
      .from('site_settings')
      .select('key,value')
      .in('key', ['x_vapid_public_key', 'x_vapid_private_key']);
    const map = new Map((data || []).map((r) => [r.key, String(r.value || '').trim()]));
    const pub = map.get('x_vapid_public_key');
    const priv = map.get('x_vapid_private_key');
    if (pub && priv) {
      keysCache = { pub, priv, at: Date.now() };
      webpush.setVapidDetails(SUBJECT, pub, priv);
      return keysCache;
    }
    return null;
  } catch {
    return null;
  }
}

/** Kunci publik untuk browser (aman dikirim; private tidak pernah keluar). */
export async function pushPublicKey() {
  const k = await vapidKeys();
  return k ? k.pub : null;
}

async function deliver(sub, payload, deadIds) {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: 120 }
    );
  } catch (e) {
    const status = e?.statusCode;
    if (status === 404 || status === 410) deadIds.push(sub.id);
    else if (process.env.NODE_ENV !== 'production') console.warn('push fail:', status || e?.message);
  }
}

async function sendTo(rows, payload) {
  const k = await vapidKeys();
  if (!k || !rows?.length) return { sent: rows?.length || 0, removed: 0 };
  const deadIds = [];
  await Promise.all(rows.map((r) => deliver(r, payload, deadIds)));
  if (deadIds.length) {
    try { await supabase.from('push_subscriptions').delete().in('id', deadIds); } catch { /* abaikan */ }
  }
  return { sent: rows.length, removed: deadIds.length };
}

/** Kirim push ke semua akun staf (notifikasi kiriman publik untuk admin). */
export async function sendPushToStaff(payload) {
  try {
    const { data } = await supabase.from('push_subscriptions').select('id,endpoint,p256dh,auth').eq('is_staff', true).limit(500);
    return await sendTo(data || [], payload);
  } catch {
    return { sent: 0, removed: 0 };
  }
}

/** Kirim push ke akun tertentu (notifikasi personal peminjam/siswa/wali). */
export async function sendPushToUsers(userIds, payload) {
  const ids = (userIds || []).filter(Boolean);
  if (!ids.length) return { sent: 0, removed: 0 };
  try {
    const { data } = await supabase.from('push_subscriptions').select('id,endpoint,p256dh,auth').in('user_id', ids).limit(500);
    return await sendTo(data || [], payload);
  } catch {
    return { sent: 0, removed: 0 };
  }
}
