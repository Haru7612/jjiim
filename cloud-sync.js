// Supabase REST transport. Only the public publishable key belongs in the browser.
(() => {
  const config = window.JJIIM_CLOUD_CONFIG || {};
  const url = (config.url || '').replace(/\/$/, '');
  const key = config.publishableKey || '';
  const enabled = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) && !!key;
  const storageKey = 'JJIIM_CLOUD_SESSION_V1:' + url;
  let session, refreshing, joinedCode = '';
  function failure(message, status) {
    const e = new Error(message); e.status = status; return e;
  }
  async function request(path, body, token) {
    const response = await fetch(url + path, {
      method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body || {}), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw failure(data.message || data.msg || '클라우드 요청에 실패했습니다.', response.status);
    return data;
  }
  function remember(s) {
    session = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600) };
    try { localStorage.setItem(storageKey, JSON.stringify(session)); } catch (e) {}
    return session.access_token;
  }
  async function access() {
    if (!session) {
      try { session = JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch (e) {}
    }
    if (session?.access_token && session.expires_at > Date.now() / 1000 + 60) return session.access_token;
    if (!refreshing) refreshing = (async () => {
      if (session?.refresh_token) {
        try { return remember(await request('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token })); }
        catch (e) { if (![400, 401, 403].includes(e.status)) throw e; session = null; }
      }
      return remember(await request('/auth/v1/signup', {}));
    })().finally(() => { refreshing = null; });
    return refreshing;
  }
  async function rpc(name, args) {
    try { return await request('/rest/v1/rpc/' + name, args, await access()); }
    catch (e) {
      if (name === 'jjiim_join' || !joinedCode || ![401, 403].includes(e.status)) throw e;
      const joined = await request('/rest/v1/rpc/jjiim_join', { p_code: joinedCode }, await access());
      if (!joined) throw e;
      return request('/rest/v1/rpc/' + name, args, await access());
    }
  }
  async function write(base, local, resolve) {
    let current = await rpc('jjiim_read');
    let candidate = structuredClone(local);
    for (let attempt = 0; attempt < 5; attempt++) {
      if (current.revision !== base.revision) {
        try {
          candidate = window.JjiimMerge.merge(base.data, candidate, current.data, '', resolve === 'local');
          window.JjiimMerge.checkPlaceVotes(candidate, local, resolve === 'local');
        } catch (e) { throw failure('같은 항목이 동시에 변경되었습니다.', 409); }
      }
      const result = await rpc('jjiim_write', { p_revision: current.revision, p_data: candidate });
      if (!result.conflict) return result;
      base = current; current = await rpc('jjiim_read');
    }
    throw failure('동시 수정이 많습니다. 다시 시도해주세요.', 409);
  }
  async function importMember(body) {
    const current = await rpc('jjiim_read');
    const data = structuredClone(current.data), member = body.memberId;
    if (!/^m(?:[1-9]|1[0-3])$/.test(member)) throw failure('팀원을 확인해주세요.', 400);
    for (const [date, ids] of Object.entries(body.data.unavailableDates || {})) {
      if (ids.includes(member)) data.unavailableDates[date] = [...new Set([...(data.unavailableDates[date] || []), member])];
    }
    if (!data.places.some(p => (p.votes || []).includes(member))) {
      const voted = (body.data.places || []).find(p => (p.votes || []).includes(member));
      if (voted) {
        let target = data.places.find(p => p.id === voted.id);
        if (!target) { target = { ...voted, votes: [] }; data.places.push(target); }
        target.votes = [...(target.votes || []), member];
      }
    }
    for (const order of body.data.drinkOrders || []) {
      if (order.memberId === member && !data.drinkOrders.some(o => o.id === order.id)) data.drinkOrders.push(order);
    }
    return write(current, data, '');
  }
  window.JjiimCloud = {
    enabled,
    join: async code => {
      if (!await rpc('jjiim_join', { p_code: code })) throw failure('접속 코드가 올바르지 않습니다.', 401);
      joinedCode = code;
    },
    read: () => rpc('jjiim_read'),
    check: revision => rpc('jjiim_check', { p_since: revision }),
    chat: async body => request('/functions/v1/jjiim-chat', body, await access()),
    adminVerify: code => rpc('jjiim_admin_verify', { p_code: code }),
    write: (baseData, data, resolve, revision) => write({ data: baseData, revision }, data, resolve),
    importMember
  };
})();
