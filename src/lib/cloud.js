// Đồng bộ online qua Supabase: mỗi tài khoản có 1 dòng trong bảng pthanh_hub_v7.
// Dữ liệu chia 5 phần; phần nào sửa sau (meta.updatedAt mới hơn) thì thắng. Cài đặt (giao diện, chạy nền…) chỉ lưu trên từng máy.
export const TABLE = 'pthanh_hub_v7';
export const MERGE_FN = 'pthanh_hub_v7_merge';
export const OLD_TABLE = 'personal_hub_state';
export const SYNC_SECTIONS = ['study', 'money', 'rent', 'vehicle', 'devices'];
export const PAGES_CONFIG_URL = 'https://pngthanh.github.io/personal-hub/config.json';
const CFG_KEY = 'pthanh-hub-cloud-config';

const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};

/** Cấu hình Supabase: lúc build (web) → đã lưu trên máy → tự lấy từ trang GitHub Pages. */
export async function resolveConfig({ fetchRemote = true } = {}) {
  if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY) return { url: env.VITE_SUPABASE_URL, key: env.VITE_SUPABASE_PUBLISHABLE_KEY, from: 'build' };
  try { const c = JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); if (c?.url && c?.key) return { ...c, from: 'saved' }; } catch { /* bỏ qua */ }
  if (fetchRemote) {
    try {
      const r = await fetch(PAGES_CONFIG_URL, { cache: 'no-store' });
      if (r.ok) { const c = await r.json(); if (c?.url && c?.key) { saveConfig(c); return { url: c.url, key: c.key, from: 'pages' }; } }
    } catch { /* không có mạng */ }
  }
  return null;
}
export const saveConfig = (c) => localStorage.setItem(CFG_KEY, JSON.stringify({ url: String(c.url).trim(), key: String(c.key).trim() }));
export const clearConfig = () => localStorage.removeItem(CFG_KEY);

/** Phần dữ liệu đưa lên mạng (không gồm cài đặt riêng của máy). */
export function payloadOf(data) {
  if (data?.meta?.demo) throw new Error('Dữ liệu mẫu không được đồng bộ lên mạng.');
  const p = { version: data.version, meta: { updatedAt: { ...(data.meta?.updatedAt || {}) } } };
  for (const s of SYNC_SECTIONS) p[s] = data[s];
  return p;
}

/** Gắn mốc thời gian cho các phần chưa có (dữ liệu cũ trước khi bật đồng bộ). */
export function stampMissing(data, now = new Date().toISOString()) {
  const meta = { ...(data.meta || {}), updatedAt: { ...(data.meta?.updatedAt || {}) } };
  for (const s of SYNC_SECTIONS) if (!meta.updatedAt[s]) meta.updatedAt[s] = now;
  return { ...data, meta };
}

/** Gộp dữ liệu trên mạng vào máy: phần nào trên mạng mới hơn thì lấy. */
export function mergeRemote(local, remote) {
  if (!remote) return { data: local, changed: [] };
  const lu = local.meta?.updatedAt || {}, ru = remote.meta?.updatedAt || {};
  const out = { ...local, meta: { ...(local.meta || {}), updatedAt: { ...lu } } };
  const changed = [];
  for (const s of SYNC_SECTIONS) {
    if (remote[s] === undefined) continue;
    if ((ru[s] || '') > (lu[s] || '')) { out[s] = remote[s]; out.meta.updatedAt[s] = ru[s]; changed.push(s); }
  }
  return { data: out, changed };
}

/** Những phần trên máy mới hơn trên mạng → cần gửi lên. */
export function sectionsToPush(local, remote) {
  const lu = local.meta?.updatedAt || {}, ru = remote?.meta?.updatedAt || {};
  return SYNC_SECTIONS.filter((s) => (lu[s] || '') > (ru[s] || ''));
}

/** Dữ liệu gần như trống (máy mới cài, chưa nhập gì). */
export function isEmptyData(d) {
  if (!d) return true;
  const st = d.study || {}, m = d.money || {}, r = d.rent || {}, v = d.vehicle || {};
  return !(st.semesters?.length || st.curriculum?.length || m.loans?.length || m.fixed?.length || m.subscriptions?.length || m.extras?.length || r.readings?.length || Number(r.roomPrice) || v.oilLogs?.length || v.repairs?.length || d.devices?.length);
}

/** Các phần thay đổi giữa 2 bản dữ liệu (so nội dung). */
export function changedSections(prev, next) {
  return SYNC_SECTIONS.filter((s) => prev?.[s] !== next?.[s] && JSON.stringify(prev?.[s]) !== JSON.stringify(next?.[s]));
}

// Trả về mốc thời gian mới: lấy giờ hiện tại, nhưng nếu mốc cũ lớn hơn (đồng hồ máy khác chạy nhanh) thì cộng thêm 1ms vào mốc cũ.
export function bumpStamp(prev, now = new Date().toISOString()) {
  if (!prev || now > prev) return now;
  return new Date(Date.parse(prev) + 1).toISOString();
}
