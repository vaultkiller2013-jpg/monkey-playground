// Your shelf of videos and photos. They are kept in this browser, on this device, and are never sent anywhere. Only you can save, share or delete them.
export const MOST = 12; // how many fit
export const nameOf = (at, type) => { const d = new Date(at), n = (x, l = 2) => String(x).padStart(l, '0'); return `st-monks-${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}.${/mp4/.test(type) ? 'mp4' : /webm/.test(type) ? 'webm' : 'jpg'}`; };
export const clock = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createShelf() {
  const S = { list: [], ready: false, onChange() {} }, STORE = 'films'; let db = null; // list: { id, at, len, w, h, type, blob, thumb, loose }. loose: it could not be kept, so it is gone when you close the page
  const open = new Promise(done => { try { const q = indexedDB.open('monkey-films', 1); q.onupgradeneeded = () => q.result.createObjectStore(STORE, { keyPath: 'id' }); q.onsuccess = () => { db = q.result; db.onversionchange = () => { db.close(); db = null; }; done(); }; q.onerror = q.onblocked = () => done(); } catch { done(); } });
  const run = (mode, act) => new Promise((ok, no) => { if (!db) { no(new Error('no shelf')); return; } const t = db.transaction(STORE, mode), q = act(t.objectStore(STORE)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); });
  const tidy = () => { S.list.sort((a, b) => b.at - a.at); S.onChange(); };
  const good = f => f && typeof f.id === 'string' && f.blob instanceof Blob && Number.isFinite(f.at);
  open.then(() => run('readonly', s => s.getAll())).then(all => { S.list.push(...all.filter(good)); }).catch(() => {}).then(() => { S.ready = true; tidy(); });
  return {
    S, get list() { return S.list; }, get full() { return S.list.length >= MOST; }, isPhoto: f => f.type.startsWith('image/'),
    async add(f) { f.id = f.at.toString(36) + Math.random().toString(36).slice(2, 6); await open; try { await run('readwrite', s => s.put({ ...f })); navigator.storage?.persist?.().catch(() => {}); } catch { f.loose = true; } S.list.push(f); tidy(); return f; },
    async remove(f) { const i = S.list.indexOf(f); if (i < 0) return; S.list.splice(i, 1); tidy(); if (!f.loose) await run('readwrite', s => s.delete(f.id)).catch(() => {}); },
    save(f) { const a = document.createElement('a'), url = URL.createObjectURL(f.blob); a.href = url; a.download = nameOf(f.at, f.type); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); },
    canShare(f) { try { return !!navigator.canShare?.({ files: [new File([f.blob], nameOf(f.at, f.type), { type: f.type.split(';')[0] })] }); } catch { return false; } },
    share: f => navigator.share({ files: [new File([f.blob], nameOf(f.at, f.type), { type: f.type.split(';')[0] })] }).catch(() => {}),
  };
}
