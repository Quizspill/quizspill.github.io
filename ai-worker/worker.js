/* QuizSpill AI helper: a Cloudflare Worker that writes quiz questions for signed-in teachers.

   It runs on Cloudflare's free plan with Workers AI (open Llama models). Nothing here is secret:
   the AI is reached through Cloudflare's built-in "AI" binding, so there is no API key to leak.

   Every request must carry the teacher's Firebase sign-in token. The Worker:
     1. checks the token really comes from QuizSpill's Firebase project (signature, expiry, project);
     2. reads that person's QuizSpill profile with their own token and requires role "teacher";
     3. counts their requests per day (optional, needs the LIMITS KV namespace) and stops at DAILY_LIMIT;
     4. sends only the prompt text to the AI and returns its answer.
   Students, signed-out visitors and other websites get an error and never reach the AI.

   Setup steps for the owner: docs/ai-worker.md */

const PROJECT_ID = 'classquiz-646fe';
const MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const ALLOWED_ORIGINS = ['https://quizspill.github.io'];
const DAILY_LIMIT = 40;                 // AI requests per teacher per day (a quiz chat uses a few)
const MAX_PROMPT = 12000;               // characters
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const cors = corsHeaders(origin, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (!cors['Access-Control-Allow-Origin']) return reply(403, { error: 'origin', message: 'This AI helper only works from QuizSpill.' });
    const url = new URL(req.url);
    if (req.method === 'GET' && url.pathname === '/ping') return reply(200, { ok: true });
    if (req.method !== 'POST' || url.pathname !== '/chat') return reply(404, { error: 'not_found' });

    // 1. who is asking
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    let user;
    try { user = await verifyFirebaseToken(token, projectId(env)); }
    catch (e) { return reply(401, { error: 'signin', message: 'Please sign in to QuizSpill again.' }); }

    // 2. teachers only
    const role = await profileRole(user.sub, token, projectId(env)).catch(() => null);
    if (role !== 'teacher') return reply(403, { error: 'teacher_only', message: 'Only teacher accounts can use the AI.' });

    // 3. what to ask
    let body;
    try { body = await req.json(); } catch (e) { return reply(400, { error: 'bad_request' }); }
    const prompt = body && typeof body.prompt === 'string' ? body.prompt : '';
    if (!prompt.trim() || prompt.length > MAX_PROMPT) return reply(400, { error: 'bad_request', message: 'The request was empty or too long.' });
    // 4. fair share per teacher per day
    const limit = Number(env.DAILY_LIMIT) || DAILY_LIMIT;
    if (env.LIMITS) {
      const k = new Date().toISOString().slice(0, 10) + ':' + user.sub;
      const used = Number(await env.LIMITS.get(k)) || 0;
      if (used >= limit) return reply(429, { error: 'teacher_limit', message: 'You have used today’s AI allowance. Try again tomorrow.' });
      await env.LIMITS.put(k, String(used + 1), { expirationTtl: 60 * 60 * 48 });
    }

    // 5. ask the AI
    try {
      const out = await env.AI.run(env.MODEL || MODEL, { messages: [{ role: 'user', content: prompt }], max_tokens: 3000, temperature: 0.6 });
      const text = out && (typeof out.response === 'string' ? out.response : out.response && JSON.stringify(out.response));
      if (!text) return reply(502, { error: 'empty', message: 'The AI sent back an empty answer. Try again.' });
      return reply(200, { text });
    } catch (e) {
      const msg = String(e && e.message || e);
      if (/neuron|daily|limit|quota|4006|capacity/i.test(msg)) return reply(429, { error: 'daily_limit', message: 'The AI has reached today’s free limit for the school. It resets at midnight UTC.' });
      return reply(502, { error: 'ai_failed', message: 'The AI could not answer right now. Try again in a minute.' });
    }
  }
};

function projectId(env) { return env.FIREBASE_PROJECT_ID || PROJECT_ID; }
function corsHeaders(origin, env) {
  const extra = (env.EXTRA_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);   // e.g. http://localhost:8766 while testing
  const ok = ALLOWED_ORIGINS.concat(extra).includes(origin);
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : { Vary: 'Origin' };
}

/* ---- Firebase sign-in tokens (RS256 JWTs signed by Google) ---- */
let keyCache = { keys: null, until: 0 };
async function googleKeys() {
  if (keyCache.keys && Date.now() < keyCache.until) return keyCache.keys;
  const r = await fetch(JWKS_URL);
  if (!r.ok) throw new Error('keys');
  const { keys } = await r.json();
  const age = /max-age=(\d+)/.exec(r.headers.get('Cache-Control') || '');
  keyCache = { keys, until: Date.now() + (age ? Number(age[1]) * 1000 : 3600e3) };
  return keys;
}
const b64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const jsonPart = s => JSON.parse(new TextDecoder().decode(b64url(s)));
export async function verifyFirebaseToken(token, project, keys) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('format');
  const head = jsonPart(parts[0]), claims = jsonPart(parts[1]), now = Math.floor(Date.now() / 1000);
  if (head.alg !== 'RS256' || !head.kid) throw new Error('alg');
  if (claims.aud !== project || claims.iss !== 'https://securetoken.google.com/' + project) throw new Error('project');
  if (!claims.sub || typeof claims.sub !== 'string') throw new Error('sub');
  if (!(claims.exp > now) || !(claims.iat <= now + 300) || !(claims.auth_time <= now + 300)) throw new Error('time');
  const jwk = (keys || await googleKeys()).find(k => k.kid === head.kid);
  if (!jwk) throw new Error('kid');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) throw new Error('signature');
  return claims;
}

/* ---- the person's QuizSpill profile, read with their own sign-in (Firestore rules allow reading only your own) ---- */
async function profileRole(uid, token, project) {
  const r = await fetch('https://firestore.googleapis.com/v1/projects/' + project + '/databases/(default)/documents/users/' + encodeURIComponent(uid), { headers: { Authorization: 'Bearer ' + token } });
  if (!r.ok) return null;
  const doc = await r.json();
  return doc && doc.fields && doc.fields.role && doc.fields.role.stringValue || null;
}
