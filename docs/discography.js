/* The public static site uses localStorage; the local server uses its API. */
const STORAGE_KEY = 'typescore-runs-v1';
const apiAvailable = location.protocol !== 'file:' && !location.hostname.endsWith('github.io');
function localRuns() { try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } }
async function saveRun(run) {
  if (apiAvailable) {
    try { const response = await fetch('runs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(run) }); if (!response.ok) throw new Error('Save failed'); return await response.json(); } catch (error) { console.warn('Using local storage:', error); }
  }
  const saved = { ...run, id: Date.now() + Math.random(), createdAt: new Date().toISOString() };
  const runs = localRuns(); runs.unshift(saved); localStorage.setItem(STORAGE_KEY, JSON.stringify(runs)); return saved;
}
async function loadRuns() {
  const local = localRuns();
  if (apiAvailable) {
    try { const response = await fetch('runs', { headers: { Accept: 'application/json' } }); if (!response.ok) throw new Error('Load failed'); const runs = await response.json(); if (!Array.isArray(runs)) throw new Error('Invalid response'); return [...runs, ...local.map(r => ({ ...r, local: true }))].sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)); } catch (error) { console.warn('Using local storage:', error); }
  }
  return local.map(r => ({ ...r, local: true }));
}
async function renameRun(run, title) {
  const clean = title.trim().replace(/\s+/g, ' ').slice(0, 80) || null;
  if (!run.local) {
    const response = await fetch(`runs/${encodeURIComponent(run.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: clean }) });
    if (!response.ok) throw new Error('Rename failed');
    return await response.json();
  }
  const runs = localRuns();
  const saved = runs.find(r => r.id === run.id);
  if (!saved) throw new Error('Recording not found');
  saved.title = clean;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
  return saved;
}
