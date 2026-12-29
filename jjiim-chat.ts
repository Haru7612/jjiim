// Supabase Edge Function. Deploy as jjiim-chat with --no-verify-jwt.
// Every non-OPTIONS request is verified with Auth and the existing team membership RPC.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
function validUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return value.length <= 2048 && url.protocol === 'https:' && url.hostname === 'chat.googleapis.com' &&
      !url.port && !url.username && !url.password && !url.hash &&
      /^\/v1\/spaces\/[^/]+\/messages$/.test(url.pathname) &&
      !!url.searchParams.get('key') && !!url.searchParams.get('token');
  } catch { return false; }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });
  try {
    const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return reply(401, { error: 'Authentication required' });
    const project = Deno.env.get('SUPABASE_URL')!;
    const publicKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const userClient = createClient(project, publicKey, {
      global: { headers: { Authorization: 'Bearer ' + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);
    if (authError || !user) return reply(401, { error: 'Invalid session' });
    const { error: memberError } = await userClient.rpc('jjiim_read');
    if (memberError) return reply(403, { error: 'Team membership required' });
    const raw = await req.text();
    if (raw.length > 16000) return reply(413, { error: 'Request too large' });
    let body;
    try { body = JSON.parse(raw); } catch { return reply(400, { error: 'Invalid JSON' }); }
    if (!body || !['information', 'leaders'].includes(body.group)) return reply(400, { error: 'Invalid group' });
    const admin = createClient(project, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    if (body.action === 'config') {
      if (typeof body.adminCode !== 'string') return reply(403, { error: 'Administrator required' });
      const { data: authorized, error: verifyError } = await userClient.rpc('jjiim_admin_verify', { p_code: body.adminCode });
      if (verifyError || !authorized) return reply(403, { error: 'Administrator required' });
      if (body.update && (typeof body.url !== 'string' || (body.url && !validUrl(body.url)))) {
        return reply(400, { error: 'Invalid Google Chat URL' });
      }
      const { data, error } = await admin.rpc('jjiim_chat_config', {
        p_group: body.group, p_url: body.update ? body.url : null, p_update: body.update === true,
      });
      if (error) return reply(500, { error: 'Configuration unavailable' });
      return reply(200, { configured: !!data?.url });
    }
    if (body.action !== 'send' || typeof body.text !== 'string' || !body.text.trim() || body.text.length > 8000) {
      return reply(400, { error: 'Invalid message' });
    }
    const { data, error } = await admin.rpc('jjiim_chat_config', { p_group: body.group });
    if (error) return reply(500, { error: 'Configuration unavailable' });
    if (!data?.url) return reply(200, { sent: false });
    if (!validUrl(data.url)) return reply(500, { error: 'Invalid stored configuration' });
    const response = await fetch(data.url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: body.text.replaceAll('<', '‹').replaceAll('>', '›') }),
    });
    if (!response.ok) return reply(502, { error: 'Google Chat rejected the message' });
    return reply(200, { sent: true });
  } catch {
    // Do not log request bodies, webhook URLs or tokens.
    return reply(502, { error: 'Chat request failed' });
  }
});
