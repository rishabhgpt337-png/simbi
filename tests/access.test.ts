import { test } from "node:test";
import assert from "node:assert/strict";
import { createGate } from "../lib/access";
import { randomBytes } from "node:crypto";
const origin = "https://demo.example.org",
  host = "demo.example.org",
  local = "127.0.0.1:3000";
const secret = randomBytes(18).toString("hex");
const config = { DEMO_ORIGIN: origin, DEMO_PASSCODE: secret };
function request(
  action = "local",
  extra: Record<string, string> = {},
  passcode = "",
) {
  const body = JSON.stringify({ passcode });
  return new Request("http://" + local + "/api", {
    method: "POST",
    headers: {
      host,
      origin,
      "x-studyfold": action,
      "content-type": "application/json",
      "content-length": String(body.length),
      ...extra,
    },
    body,
  });
}
test("loopback only by default, never trust forwarded host or protocol", async () => {
  const gate = createGate({});
  assert.equal(
    await gate(request("local", { host: local, origin: "http://" + local })),
    null,
  );
  const res = await gate(
    request("local", {
      "x-forwarded-host": local,
      "x-forwarded-proto": "http",
    }),
  );
  assert.equal(res?.status, 403);
  assert.equal(res?.headers.get("content-type"), "application/json");
  assert.equal((await res?.json()).code, "ORIGIN_DENIED");
});
test("incomplete or invalid configuration fails closed", async () => {
  for (const env of [
    { DEMO_PASSCODE: secret },
    { DEMO_ORIGIN: origin },
    { ...config, DEMO_PASSCODE: "short" },
    ...[
      "http://demo.example.org",
      "https://*.example.org",
      origin + "/",
      origin + "?debug",
      origin + "/x",
      "https://abc@demo.example.org",
    ].map((DEMO_ORIGIN) => ({ ...config, DEMO_ORIGIN })),
  ]) {
    assert.equal(
      (await createGate(env)(request("login", {}, secret)))?.status,
      503,
    );
  }
});
test("demo login, strict origin, cookie binding and expiration", async (t) => {
  const gate = createGate(config);
  assert.equal((await gate(request()))?.status, 401);
  assert.equal(
    (await gate(request("local", { host: local, origin: "http://" + local })))
      ?.status,
    401,
  );
  assert.equal((await gate(request("login", {}, "bad")))?.status, 401);
  const result = await gate(request("login", {}, secret));
  const setCookie = result!.headers.get("set-cookie")!;
  for (const flag of [
    "__Host-",
    "Secure",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=3600",
  ])
    assert.ok(setCookie.includes(flag));
  assert.ok(!setCookie.includes(secret));
  const cookie = setCookie.split(";")[0];
  assert.equal(await gate(request("local", { cookie })), null);
  assert.equal(await gate(request("local", { cookie, host: local })), null);
  assert.equal(
    (await gate(request("local", { cookie, host: "untrusted.example" })))
      ?.status,
    403,
  );
  assert.equal(
    (await gate(request("local", { cookie, origin: origin + ".bad" })))?.status,
    403,
  );
  assert.equal(
    (await gate(request("local", { cookie: cookie + "bad" })))?.status,
    401,
  );
  const future = Date.now() + 3601000;
  t.mock.method(Date, "now", () => future);
  assert.equal((await gate(request("local", { cookie })))?.status, 401);
});
test("wrong credentials are throttled", async () => {
  const gate = createGate(config);
  for (let n = 0; n < 6; n++)
    assert.equal((await gate(request("login", {}, "no")))?.status, 401);
  assert.equal((await gate(request("login", {}, "no")))?.status, 429);
});
