import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { BlobPreconditionFailedError, get, put } from '@vercel/blob';

// Anonymous problem reports. Only a one-way device hash is stored — no address,
// no raw player id, no browser fingerprint.
const PATH = 'christmas-stack/feedback-v1.json';
const LIMIT = 200;
const MAX_BODY = 2048;
const TAGS = new Set(['bug', 'idea', 'other']);
const MODES = new Set(['classic', 'night', 'home']);
const ORIGINS = new Set([
  'https://cyoyo-geek.github.io',
  'https://cyoyo.cc',
  'https://christmas-stack.vercel.app'
]);

const hash = value => createHash('sha256').update('christmas-stack:' + value).digest('hex').slice(0, 16);
const clean = (value, max) => Array.from(String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ''))
  .slice(0, max).join('').trim();

function valid(row) {
  return row && typeof row.id === 'string' && /^[a-f0-9]{16}$/.test(row.id) &&
    MODES.has(row.mode) && TAGS.has(row.tag) && typeof row.at === 'string' &&
    typeof row.text === 'string' && row.text.length > 0 && row.text.length <= 500 &&
    (row.contact === '' || (typeof row.contact === 'string' && row.contact.length <= 80));
}

const attempts = new Map();
function limited(key, max) {
  const now = Date.now();
  let bucket = attempts.get(key);
  if (!bucket || now >= bucket.reset) {
    if (attempts.size >= 1024) attempts.delete(attempts.keys().next().value);
    bucket = { reset: now + 60000, count: 0 };
    attempts.set(key, bucket);
  }
  return ++bucket.count > max;
}

async function readReports() {
  const file = await get(PATH, {
    access: 'private', useCache: false, abortSignal: AbortSignal.timeout(5000)
  });
  if (!file) return { rows: [], etag: null };
  const rows = await new Response(file.stream).json();
  if (!file.blob.etag || !Array.isArray(rows) || rows.length > LIMIT || !rows.every(valid)) {
    throw new Error('Invalid reports');
  }
  return { rows, etag: file.blob.etag };
}

async function append(report) {
  for (let attempt = 0; ; attempt++) {
    const { rows, etag } = await readReports();
    const next = [...rows, report].slice(-LIMIT);
    try {
      await put(PATH, JSON.stringify(next), {
        access: 'private', addRandomSuffix: false, contentType: 'application/json',
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
        abortSignal: AbortSignal.timeout(5000)
      });
      return;
    } catch (error) {
      const conflict = error instanceof BlobPreconditionFailedError || (!etag && attempt === 0);
      if (!conflict || attempt >= 4) throw error;
      await wait(25 * 2 ** attempt + Math.random() * 100);
    }
  }
}

export default {
  async fetch(request) {
    const origin = request.headers.get('origin');
    const defaults = { 'Cache-Control': 'no-store', Vary: 'Origin' };
    function reply(data, status = 200, headers = {}) {
      return Response.json(data, { status, headers: { ...defaults, ...headers } });
    }
    try {
      if (origin) {
        if (!ORIGINS.has(origin) && origin !== new URL(request.url).origin) {
          return reply({ error: 'origin' }, 403);
        }
        defaults['Access-Control-Allow-Origin'] = origin;
      }
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: {
          ...defaults,
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '86400'
        } });
      }
      if (request.method !== 'POST') return reply({ error: 'method' }, 405, { Allow: 'POST, OPTIONS' });
      const headers = request.headers;
      if (headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return reply({ error: 'type' }, 415);
      }
      if (Number(headers.get('content-length')) > MAX_BODY) return reply({ error: 'size' }, 413);
      const body = await request.arrayBuffer();
      if (body.byteLength > MAX_BODY) return reply({ error: 'size' }, 413);
      let data;
      try {
        data = JSON.parse(new TextDecoder().decode(body));
      } catch {
        return reply({ error: 'invalid' }, 400);
      }
      if (typeof data?.player !== 'string' || !/^[a-f0-9]{32}$/.test(data.player) ||
          !MODES.has(data.mode) || !TAGS.has(data.tag)) {
        return reply({ error: 'invalid' }, 400);
      }
      const text = clean(data.text, 500);
      const contact = clean(data.contact ?? '', 80);
      const report = {
        id: hash(data.player), mode: data.mode, tag: data.tag,
        text, contact, at: new Date().toISOString()
      };
      if (!valid(report)) return reply({ error: 'invalid' }, 400);
      const address = headers.get('x-vercel-forwarded-for');
      const key = hash('limit:' + data.player);
      if ((address && limited(hash('ip:' + address), 8)) || limited(key, 3)) {
        return reply({ error: 'limited' }, 429, { 'Retry-After': '60' });
      }
      await append(report);
      return reply({ ok: true });
    } catch {
      return reply({ error: 'unavailable' }, 503, { 'Retry-After': '5' });
    }
  }
};
