// Origins the native shells use. Relative /api paths work on the Vercel
// site (same origin, no CORS). They do not work inside the app, which
// calls https://mypioneerpen.vercel.app from a different origin.
//
//   iOS Capacitor WebView:     capacitor://localhost
//   Android Capacitor WebView: https://localhost  (androidScheme: "https")
//   Older Android scheme:      http://localhost
//   Ionic scheme (unused):     ionic://localhost

const ALLOWED_ORIGINS = new Set([
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
  'ionic://localhost',
]);

/**
 * Apply CORS for native WebView origins.
 * Returns true when the request was an OPTIONS preflight and the response
 * is already finished.
 *
 * Letter generation (POST) reflects only the allowlist, so arbitrary
 * websites cannot spend the Anthropic key. The public topics endpoint
 * passes `publicGet: true` and answers with `*` so Vercel's CDN cache
 * (which does not vary reliably by Origin) still includes a usable
 * Access-Control-Allow-Origin header. That response contains no user data.
 */
export function applyCors(req, res, { publicGet = false, methods = 'POST, OPTIONS' } = {}) {
  const origin = req.headers.origin;
  const allowed = origin && ALLOWED_ORIGINS.has(origin);

  if (publicGet) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  } else if (allowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', methods);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-PioneerPen-Issue-Secret');
    res.setHeader('Access-Control-Max-Age', '86400');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}
