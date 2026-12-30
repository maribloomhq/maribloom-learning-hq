import { createHmac, createHash, timingSafeEqual } from "node:crypto";

const COOKIE = "jarvis_session";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;

const digest = (s) => createHash("sha256").update(String(s)).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

/** Password login with a signed cookie. Changing APP_PASSWORD signs every device out. */
export function createAuth(password) {
  const sign = (expires) => createHmac("sha256", digest(`session:${password}`)).update(String(expires)).digest("hex");
  const failures = new Map();

  function isSignedIn(req) {
    const raw = (req.headers.cookie ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
    const [expires, signature] = raw?.slice(COOKIE.length + 1).split(".") ?? [];
    return Boolean(password && signature && Number(expires) > Date.now() && same(signature, sign(expires)));
  }

  function login(req, res) {
    const now = Date.now();
    for (const [ip, f] of failures) if (f.until < now) failures.delete(ip);
    const record = failures.get(req.ip) ?? { count: 0, until: now + WINDOW_MS };
    if (record.count >= MAX_FAILURES) {
      return res.status(429).json({ error: "Too many wrong passwords. Try again in 15 minutes." });
    }
    if (!password || !same(req.body?.password ?? "", password)) {
      record.count++;
      failures.set(req.ip, record);
      return res.status(401).json({ error: "That password isn't right." });
    }
    failures.delete(req.ip);
    const expires = now + MAX_AGE_MS;
    res.cookie(COOKIE, `${expires}.${sign(expires)}`, {
      httpOnly: true, sameSite: "strict", secure: req.secure, maxAge: MAX_AGE_MS,
    });
    res.json({ ok: true });
  }

  return {
    isSignedIn,
    login,
    logout: (_req, res) => res.clearCookie(COOKIE).json({ ok: true }),
    require: (req, res, next) =>
      isSignedIn(req) ? next() : res.status(401).json({ error: "Sign in again." }),
  };
}
