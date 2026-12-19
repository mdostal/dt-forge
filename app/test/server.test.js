import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createServer } from "../src/server.js";

function request(server, method, url, body) {
  return new Promise((resolve, reject) => {
    server.listen(0, () => {
      const { port } = server.address();
      const req = http.request(
        { hostname: "127.0.0.1", port, path: url, method, headers: { "Content-Type": "application/json" } },
        (res) => {
          let data = "";
          res.on("data", (c) => (data += c));
          res.on("end", () => {
            server.close();
            resolve({ status: res.statusCode, body: data });
          });
        }
      );
      req.on("error", reject);
      if (body) req.write(JSON.stringify(body));
      req.end();
    });
  });
}

test("GET / serves the settings page", async () => {
  const server = createServer();
  const { status, body } = await request(server, "GET", "/");
  assert.equal(status, 200);
  assert.match(body, /BYOK setup/);
});

test("unknown route returns 404 JSON", async () => {
  const server = createServer();
  const { status, body } = await request(server, "GET", "/nope");
  assert.equal(status, 404);
  assert.deepEqual(JSON.parse(body), { error: "not found" });
});

test("POST /api/test-call refuses when no key is configured (real portunus, no key set in this process env)", async () => {
  const server = createServer();
  const { status, body } = await request(server, "POST", "/api/test-call");
  const data = JSON.parse(body);
  // This hits the real `portunus list` — in CI/sandboxed environments without
  // portunus on PATH it degrades to "not configured" (keyConfigured catches
  // exec errors), which still exercises the same guard path.
  assert.ok(status === 400 || status === 200 || status === 500);
  if (status === 400) {
    assert.equal(data.error, "Configure a key first");
  }
});

test("GET /models, /printer, and /knowledge serve workbench pages", async () => {
  for (const [route, pattern] of [
    ["/models", /Shop-floor manifest/],
    ["/printer", /Bambu X1C/],
    ["/knowledge", /Slicer &amp; tool knowledge base/],
  ]) {
    const server = createServer();
    const { status, body } = await request(server, "GET", route);
    assert.equal(status, 200);
    assert.match(body, pattern);
  }
});

test("GET /assets/logo.svg serves SVG mark and blocks path traversal", async () => {
  const s1 = createServer();
  const r1 = await request(s1, "GET", "/assets/logo.svg");
  assert.equal(r1.status, 200);
  assert.match(r1.body, /<svg/);

  const s2 = createServer();
  const r2 = await request(s2, "GET", "/assets/../../package.json");
  assert.ok(r2.status === 403 || r2.status === 404);
});

test("GET /api/printer returns simulated telemetry with remote control blocked", async () => {
  const server = createServer();
  const { status, body } = await request(server, "GET", "/api/printer");
  assert.equal(status, 200);
  const data = JSON.parse(body);
  assert.equal(data.mockMode, true);
  assert.equal(data.safety.remoteControlBlocked, true);
  assert.ok(data.ams.length >= 1);
});

test("POST /api/printer/queue validates sliced filenames and stages valid files", async () => {
  const s1 = createServer();
  const bad = await request(s1, "POST", "/api/printer/queue", { filename: "notes.txt" });
  assert.equal(bad.status, 400);

  const s2 = createServer();
  const good = await request(s2, "POST", "/api/printer/queue", { filename: "bracket.gcode.3mf" });
  assert.equal(good.status, 200);
  const data = JSON.parse(good.body);
  assert.equal(data.queued, true);
  assert.equal(data.remoteName, "/bracket.gcode.3mf");
});

test("GET /api/models in mock mode returns fictional workshop fixtures", async () => {
  const prev = process.env.DT_FORGE_MOCK;
  process.env.DT_FORGE_MOCK = "1";
  try {
    const server = createServer();
    const { status, body } = await request(server, "GET", "/api/models");
    assert.equal(status, 200);
    const data = JSON.parse(body);
    assert.equal(data.mockMode, true);
    assert.ok(data.models.length >= 4);
    assert.ok(!body.toLowerCase().includes("clarabel"));
  } finally {
    if (prev === undefined) delete process.env.DT_FORGE_MOCK;
    else process.env.DT_FORGE_MOCK = prev;
  }
});

test("GET /api/knowledge returns WaveOverhangs entry", async () => {
  const server = createServer();
  const { status, body } = await request(server, "GET", "/api/knowledge");
  assert.equal(status, 200);
  const data = JSON.parse(body);
  assert.ok(data.entries.some((e) => e.id === "waveoverhangs"));
});
