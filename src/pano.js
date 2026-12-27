// Stores the user's 360° room photo in IndexedDB (too large for localStorage).
const DB = 'deskcraft', STORE = 'files', KEY = 'pano';
const open = () => new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(STORE, mode); const q = fn(t.objectStore(STORE)); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); };
export const savePano = (blob) => tx('readwrite', (s) => s.put(blob, KEY));
export const clearPano = () => tx('readwrite', (s) => s.delete(KEY));
export async function loadPanoUrl() { try { const b = await tx('readonly', (s) => s.get(KEY)); return b ? URL.createObjectURL(b) : null; } catch { return null; } }
