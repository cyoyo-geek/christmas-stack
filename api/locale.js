// Vercel Edge: geolocate the visitor and suggest a language.
// Static pages cannot read request headers, so the i18n runtime calls this once.
export const config = { runtime: 'edge' };

const COUNTRY_LANG = {
  // Chinese-speaking regions
  CN: 'zh-CN', HK: 'zh-TW', MO: 'zh-TW', TW: 'zh-TW', SG: 'zh-CN',
  // English
  US: 'en', GB: 'en', CA: 'en', AU: 'en', NZ: 'en', IE: 'en',
  ZA: 'en', IN: 'en', PH: 'en', MY: 'en', PK: 'en', NG: 'en',
  KE: 'en', GH: 'en', AE: 'en', IL: 'en', NL: 'en', SE: 'en',
  NO: 'en', DK: 'en', FI: 'en', IS: 'en', EE: 'en', LV: 'en', LT: 'en',
  // Japanese / Korean
  JP: 'ja', KR: 'ko',
  // Spanish
  ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es',
  VE: 'es', EC: 'es', BO: 'es', PY: 'es', UY: 'es', CR: 'es',
  PA: 'es', DO: 'es', GT: 'es', HN: 'es', SV: 'es', NI: 'es',
  CU: 'es', PR: 'es'
};

export default function handler(request) {
  const country = (request.headers.get('x-vercel-ip-country') || '').toUpperCase();
  const fallback = COUNTRY_LANG[country] || '';
  return new Response(
    JSON.stringify({ lang: fallback }),
    {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'private, no-store',
        'access-control-allow-origin': '*'
      }
    }
  );
}
