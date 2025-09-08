const LOGS_URL = process.env.LOGS_URL || 'http://20.244.56.144/evaluation-service/logs';

const STACK = new Set(['backend','frontend']);
const LEVEL = new Set(['debug','info','warn','error','fatal']);
const PKG_BACKEND = new Set(['cache','controller','cron_job','db','domain','handler','repository','route']);
const PKG_FRONTEND = new Set(['component','hook','page','state','style']);
const PKG_SHARED = new Set(['auth','config','middleware','utils']);

function isPackageAllowed(stack, pkg) {
  if (PKG_SHARED.has(pkg)) return true;
  if (stack === 'backend') return PKG_BACKEND.has(pkg);
  if (stack === 'frontend') return PKG_FRONTEND.has(pkg);
  return false;
}

function buildAuthHeaders() {
  const id = process.env.CLIENT_ID || process.env.CLIENTID;
  const secret = process.env.CLIENT_SECRET || process.env.CLIENTSECRET;
  const token = process.env.CLIENT_TOKEN || process.env.TOKEN;
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  else if (id && secret) {
    const b64 = Buffer.from(`${id}:${secret}`).toString('base64');
    headers['Authorization'] = `Basic ${b64}`;
  }
  return headers;
}

export async function Log(stack, level, pkg, message) {
  try {
    const s = String(stack || '').toLowerCase();
    const lv = String(level || '').toLowerCase();
    const p = String(pkg || '').toLowerCase();
    const msg = String(message ?? '');

    if (!STACK.has(s) || !LEVEL.has(lv) || !isPackageAllowed(s, p)) {
      return null;
    }

    const body = { stack: s, level: lv, package: p, message: msg };
    const res = await fetch(LOGS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...buildAuthHeaders() },
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
