import { randomBytes, timingSafeEqual } from "node:crypto";

export function failure(status: number, code: string, error: string) {
  return Response.json(
    { error, code },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
const forbidden = () =>
  failure(
    403,
    "ORIGIN_DENIED",
    "This address is not enabled. Use the laptop app or ask the host to check the exact HTTPS demo origin.",
  );
const configError = () =>
  failure(
    503,
    "DEMO_CONFIG",
    "Demo access is misconfigured. Set a single exact HTTPS DEMO_ORIGIN and a 12–128 character DEMO_PASSCODE, or unset both and restart locally.",
  );
const required = () =>
  failure(401, "SESSION_REQUIRED", "Enter the demo passcode to continue.");
const lifetime = 3600;

// One local server process. Restarting it revokes all sessions.
export function createGate(env: {
  DEMO_ORIGIN?: string;
  DEMO_PASSCODE?: string;
}) {
  const url = env.DEMO_ORIGIN,
    secret = env.DEMO_PASSCODE;
  const enabled = url !== undefined || secret !== undefined;
  let demoHost = "";
  if (enabled && url && secret && /^[\x21-\x7e]{12,128}$/.test(secret)) {
    try {
      const parsed = new URL(url);
      if (
        parsed.protocol === "https:" &&
        parsed.origin === url &&
        /^[a-z0-9.-]+$/.test(parsed.hostname) &&
        parsed.hostname.includes(".") &&
        !parsed.hostname.endsWith(".")
      )
        demoHost = parsed.host;
    } catch {}
  }
  const sessions = new Map<string, { origin: string; expires: number }>();
  let failed = 0,
    reset = 0;
  return async function gate(req: Request): Promise<Response | null> {
    const host = req.headers.get("host") || "",
      origin = req.headers.get("origin") || "";
    const action = req.headers.get("x-studyfold");
    const localHost = /^(localhost|127\.0\.0\.1):\d+$/.test(host);
    const local = localHost && origin === "http://" + host;
    if (!["local", "session", "login"].includes(action || ""))
      return forbidden();
    if (enabled && !demoHost) return configError();
    // A reverse proxy may preserve the public Host or rewrite it to loopback.
    // Never infer a trusted origin from X-Forwarded-* headers.
    if (
      !local &&
      !(enabled && origin === url && (host === demoHost || localHost))
    )
      return forbidden();
    if (!enabled)
      return action === "local" ? null : Response.json({ demo: false });
    // Require a session on loopback too in demo mode. A proxy could rewrite Host.
    const cookie = local ? "sf_local" : "__Host-sf_demo";
    const now = Date.now();
    for (const [token, s] of sessions)
      if (s.expires <= now) sessions.delete(token);
    if (action === "login") {
      if (
        !/^application\/json(?:;|$)/i.test(
          req.headers.get("content-type") || "",
        ) ||
        !(
          Number(req.headers.get("content-length")) > 0 &&
          Number(req.headers.get("content-length")) <= 512
        )
      )
        return failure(
          400,
          "LOGIN_FORMAT",
          "Submit the passcode using the demo sign-in form.",
        );
      if (now >= reset) {
        failed = 0;
        reset = now + 60000;
      }
      if (failed >= 6)
        return failure(
          429,
          "LOGIN_LIMIT",
          "Too many attempts. Wait a minute and try again.",
        );
      failed++;
      const body = await req.json().catch(() => null);
      const entered = Buffer.from(
        typeof body?.passcode === "string" ? body.passcode : "",
      );
      const expected = Buffer.from(secret!);
      if (
        entered.length !== expected.length ||
        !timingSafeEqual(entered, expected)
      )
        return failure(
          401,
          "BAD_PASSCODE",
          "Incorrect demo passcode. Check it with the host.",
        );
      failed--;
      const token = randomBytes(32).toString("hex");
      if (sessions.size >= 32) sessions.delete(sessions.keys().next().value!);
      sessions.set(token, { origin, expires: Date.now() + lifetime * 1000 });
      return Response.json(
        { demo: true },
        {
          headers: {
            "Cache-Control": "no-store",
            "Set-Cookie":
              cookie +
              "=" +
              token +
              "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
              lifetime +
              (local ? "" : "; Secure"),
          },
        },
      );
    }
    const token = req.headers
      .get("cookie")
      ?.split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith(cookie + "="))
      ?.slice(cookie.length + 1);
    if (!token || sessions.get(token)?.origin !== origin) return required();
    return action === "session"
      ? Response.json(
          { demo: true },
          { headers: { "Cache-Control": "no-store" } },
        )
      : null;
  };
}
export const authorize = createGate({
  DEMO_ORIGIN: process.env.DEMO_ORIGIN,
  DEMO_PASSCODE: process.env.DEMO_PASSCODE,
});
