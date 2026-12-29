// Shared three-way merge rules from team-server.js.
(() => {
function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
const equal = (a, b) => canonical(a) === canonical(b);
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
function merge(base, local, remote, at = '', preferLocal = false) {
  if (equal(local, base)) return remote;
  if (equal(remote, base) || equal(local, remote)) return local;
  if (object(local) && object(remote) && (object(base) || base === undefined)) {
    const result = {};
    for (const k of new Set([...Object.keys(base || {}), ...Object.keys(remote), ...Object.keys(local)])) {
      if (['__proto__', 'constructor', 'prototype'].includes(k)) continue;
      const v = merge(base?.[k], local[k], remote[k], at + '.' + k, preferLocal);
      if (v !== undefined) result[k] = v;
    }
    return result;
  }
  if (Array.isArray(local) && Array.isArray(remote) && (Array.isArray(base) || base === undefined)) {
    const before = base || [];
    const all = [...before, ...remote, ...local];
    if (all.every(v => typeof v === 'string')) {
      return [...new Set([...remote, ...local])].filter(v => {
        const was = before.includes(v), l = local.includes(v), r = remote.includes(v);
        return l === was ? r : l;
      });
    }
    if (all.every(v => object(v) && typeof v.id === 'string')) {
      const maps = [before, local, remote].map(arr => new Map(arr.map(v => [v.id, v])));
      return [...new Set([...remote, ...local].map(v => v.id))].map(id =>
        merge(maps[0].get(id), maps[1].get(id), maps[2].get(id), at + '[' + id + ']', preferLocal)
      ).filter(v => v !== undefined);
    }
  }
  if (preferLocal) return local;
  const error = new Error('Concurrent change');
  error.conflict = true;
  error.path = at;
  throw error;
}
function checkPlaceVotes(data, local, preferLocal) {
  const seen = new Map();
  for (const place of data.places || []) {
    if (!Array.isArray(place.votes)) continue;
    for (const member of place.votes) {
      if (!seen.has(member)) { seen.set(member, place.id); continue; }
      if (!preferLocal) {
        const e = new Error('Concurrent place vote'); e.conflict = true; e.path = '.places.votes'; throw e;
      }
      const chosen = (local.places || []).find(p => (p.votes || []).includes(member))?.id || seen.get(member);
      for (const p of data.places) if (p.id !== chosen && Array.isArray(p.votes)) p.votes = p.votes.filter(v => v !== member);
      seen.set(member, chosen);
    }
  }
}

window.JjiimMerge = { merge, checkPlaceVotes };
})();
