import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { BlobPreconditionFailedError, get, put } from '@vercel/blob';

// Two independent boards. Classic scores and storm-balance heights never mix.
const PATHS = {
  classic: 'christmas-stack/leaderboard-v1.json',
  night: 'christmas-stack/leaderboard-night-v1.json'
};
const MODES = new Set(Object.keys(PATHS));
const LIMIT = 100;
const MAX_BODY = 1024;
const ORIGINS = new Set([
  'https://cyoyo-geek.github.io',
  'https://cyoyo.cc',
  'https://christmas-stack.vercel.app'
]);
const prefixes = ['薄荷', '奶糖', '极光', '星光', '冬日', '松露', '月光', '冰糖', '雪夜', '肉桂', '焦糖', '莓果', '暖冬', '闪闪', '幸运', '橘子'];
const characters = ['驯鹿', '雪人', '精灵', '雪兔', '企鹅', '小熊', '松鼠', '狐狸', '小鹿', '雪貂', '小猫', '白熊', '海豹', '雪鸮', '小狗', '雪狐'];

function digest(value) {
  return createHash('sha256').update('christmas-stack:' + value).digest('hex').slice(0, 24);
}

function nickname(id) {
  return prefixes[parseInt(id[0], 16)] + characters[parseInt(id[1], 16)] + '·' + id.slice(2, 6).toUpperCase();
}

function validStats(mode, { score, level, combo, accuracy }) {
  if (![score, level, combo, accuracy].every(Number.isInteger)) return false;
  if (level < 1 || level > 10000) return false;
  if (mode === 'night') {
    // score is the settled height in centimetres; level counts landed boxes.
    return score >= 1 && score <= 1000000 && combo === 0 && accuracy === 0;
  }
  // Specials are first possible on layer six, and then at most once per three layers.
  const specials = Math.max(0, Math.floor((level - 3) / 3));
  const maxSteps = level + specials;
  const bonuses = combo < 3 ? 0 : Math.floor(maxSteps / 3);
  const ceiling = level * (combo ? 100 : 65) + specials * (combo ? 150 : 50) + bonuses * 200;
  if (combo < 0 || combo > maxSteps || accuracy < 0 || accuracy > 100) return false;
  const floor = 50 * (level + Math.max(0, combo - specials));
  // Pending scores can arrive on another day. A daily goal must have been
  // reachable, and its rounded score must reconstruct a valid base score.
  const eligible = level >= 8 || combo >= 3 || accuracy >= 70;
  const multipliers = eligible ? [1, 1.2, 1.25, 1.3, 1.4] : [1];
  return multipliers.some(rate => {
    const base = Math.round(score / rate);
    return base >= floor && base <= ceiling && base % 5 === 0 && Math.round(base * rate) === score;
  });
}

function compare(a, b) {
  return b.score - a.score || b.level - a.level || b.combo - a.combo || b.accuracy - a.accuracy;
}

function entries(rows) {
  return rows.map(({ id, score, level, combo, accuracy }) =>
    ({ id, name: nickname(id), score, level, combo, accuracy }));
}

// Best-effort per-instance throttling. No addresses or device keys go into Blob.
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

async function readBoard(mode) {
  const file = await get(PATHS[mode], {
    access: 'private', useCache: false, abortSignal: AbortSignal.timeout(5000)
  });
  if (!file) return { rows: [], etag: null };
  const rows = await new Response(file.stream).json();
  if (!file.blob.etag || !Array.isArray(rows) || rows.length > LIMIT ||
      !rows.every(row => row && typeof row.id === 'string' && /^[a-f0-9]{24}$/.test(row.id) && validStats(mode, row)) ||
      new Set(rows.map(row => row.id)).size !== rows.length) {
    throw new Error('Invalid leaderboard');
  }
  return { rows: rows.sort(compare), etag: file.blob.etag };
}

async function standings(candidate, mode) {
  for (let attempt = 0; ; attempt++) {
    const { rows, etag } = await readBoard(mode);
    if (!candidate && etag) return { entries: entries(rows) };
    const id = candidate?.id;
    const previous = rows.find(row => row.id === id);
    const improved = candidate && (!previous || compare(candidate, previous) < 0);
    const next = improved
      ? [...rows.filter(row => row.id !== id), candidate].sort(compare).slice(0, LIMIT)
      : rows;
    const rank = next.findIndex(row => row.id === id) + 1 || null;
    // Initialize an empty board once, without seeding any fictional players.
    if (!etag || (improved && rank)) {
      try {
        await put(PATHS[mode], JSON.stringify(next), {
          access: 'private', addRandomSuffix: false, contentType: 'application/json',
          ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
          abortSignal: AbortSignal.timeout(5000)
        });
      } catch (error) {
        // Simultaneous first writes can produce an ordinary "already exists" error.
        // Always merge again after a conflict, never fall back to a blind overwrite.
        const conflict = error instanceof BlobPreconditionFailedError || (!etag && attempt === 0);
        if (!conflict || attempt >= 4) throw error;
        await wait(25 * 2 ** attempt + Math.random() * 100);
        continue;
      }
    }
    if (!candidate) return { entries: entries(next) };
    return { entries: entries(next), me: { id, name: nickname(id), rank } };
  }
}

function modeFrom(value) {
  return MODES.has(value) ? value : 'classic';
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
      const query = new URL(request.url).searchParams;
      const boardMode = modeFrom(query.get('mode'));
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: {
          ...defaults,
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '86400'
        } });
      }
      if (request.method === 'GET') {
        return reply(await standings(null, boardMode), 200, {
          'Cache-Control': 'no-cache',
          'Vercel-CDN-Cache-Control': 'public, s-maxage=10, stale-while-revalidate=20'
        });
      }
      if (request.method !== 'POST') return reply({ error: 'method' }, 405, { Allow: 'GET, POST, OPTIONS' });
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
      if (typeof data?.player !== 'string' || !/^[a-f0-9]{32}$/.test(data.player)) {
        return reply({ error: 'invalid' }, 400);
      }
      const mode = modeFrom(data.mode ?? boardMode);
      if (!validStats(mode, data)) return reply({ error: 'invalid' }, 400);
      const { player, score, level, combo, accuracy } = data;
      const id = digest(player);
      const address = headers.get('x-vercel-forwarded-for');
      if ((address && limited(digest('ip:' + address), 120)) || limited(digest(id + ':' + mode), 20)) {
        return reply({ error: 'limited' }, 429, { 'Retry-After': '60' });
      }
      return reply(await standings({ id, score, level, combo, accuracy }, mode));
    } catch {
      return reply({ error: 'unavailable' }, 503, { 'Retry-After': '5' });
    }
  }
};
