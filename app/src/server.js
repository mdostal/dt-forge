// Zero-dependency DT Forge local workbench & BYOK app shell server.
// Serves the BYOK settings screen (/), shop-floor manifest (/models),
// mocked/read-only Bambu X1C printer link (/printer), and knowledge base (/knowledge).
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { saveKey, keyConfigured, CONSTANTS } from "./portunus.js";
import { testCall } from "./heimdall.js";
import { isMockMode, loadModelsData, getMockPrinterData, loadKnowledgeData } from "./shopfloor.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "..", "public");

const PAGE_ROUTES = {
  "/": "index.html",
  "/models": "models.html",
  "/printer": "printer.html",
  "/knowledge": "knowledge.html",
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
};

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

export function createServer() {
  const stagedQueue = [];

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      const pathname = url.pathname;

      if (req.method === "GET" && pathname in PAGE_ROUTES) {
        const html = await readFile(path.join(PUBLIC_DIR, PAGE_ROUTES[pathname]));
        res.writeHead(200, { "Content-Type": MIME_TYPES[".html"] });
        res.end(html);
        return;
      }

      if (req.method === "GET" && (pathname.startsWith("/assets/") || pathname === "/favicon.svg" || pathname === "/apple-touch-icon.png")) {
        const rel = pathname.replace(/^\/+/, "");
        const resolved = path.resolve(PUBLIC_DIR, rel);
        if (!resolved.startsWith(PUBLIC_DIR + path.sep)) {
          sendJson(res, 403, { error: "forbidden" });
          return;
        }
        try {
          const buf = await readFile(resolved);
          const ext = path.extname(resolved).toLowerCase();
          res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
          res.end(buf);
          return;
        } catch {
          sendJson(res, 404, { error: "not found" });
          return;
        }
      }

      if (req.method === "GET" && pathname === "/api/status") {
        const configured = await keyConfigured().catch(() => false);
        sendJson(res, 200, {
          configured,
          mockMode: isMockMode(),
          project: CONSTANTS.PROJECT,
          keyName: CONSTANTS.KEY_NAME,
          checkedAt: new Date().toISOString(),
        });
        return;
      }

      if (req.method === "POST" && pathname === "/api/key") {
        const body = await readBody(req);
        const { value } = JSON.parse(body || "{}");
        await saveKey(value);
        sendJson(res, 200, { ok: true, keyName: CONSTANTS.KEY_NAME });
        return;
      }

      if (req.method === "POST" && pathname === "/api/test-call") {
        const configured = await keyConfigured().catch(() => false);
        if (!configured) {
          sendJson(res, 400, { ok: false, error: "Configure a key first" });
          return;
        }
        const result = await testCall();
        sendJson(res, 200, result);
        return;
      }

      if (req.method === "GET" && pathname === "/api/models") {
        const data = await loadModelsData();
        sendJson(res, 200, data);
        return;
      }

      if (req.method === "GET" && pathname === "/api/printer") {
        // Always returns simulated/mocked printer telemetry in the local web shell.
        // Real hardware calls live strictly behind explicit CLI/adapter opt-in.
        const data = getMockPrinterData();
        data.stagedFiles = [...stagedQueue, ...data.stagedFiles];
        sendJson(res, 200, data);
        return;
      }

      if (req.method === "POST" && pathname === "/api/printer/queue") {
        const body = await readBody(req);
        const { filename } = JSON.parse(body || "{}");
        const clean = String(filename || "").trim().replace(/^.*[/\\]/, "");
        if (!clean || !/\.(gcode\.3mf|3mf|gcode)$/i.test(clean)) {
          sendJson(res, 400, {
            ok: false,
            error: "Enter a sliced filename ending in .gcode.3mf, .3mf, or .gcode",
          });
          return;
        }
        const entry = {
          remoteName: `/${clean}`,
          stagedAt: new Date().toISOString(),
          state: "Staged (mock) — start on X1C touchscreen",
        };
        stagedQueue.unshift(entry);
        sendJson(res, 200, { ok: true, queued: true, ...entry });
        return;
      }

      if (req.method === "GET" && pathname === "/api/knowledge") {
        const data = await loadKnowledgeData();
        sendJson(res, 200, data);
        return;
      }

      sendJson(res, 404, { error: "not found" });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err.message });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = process.env.PORT || 4173;
  createServer().listen(port, () => {
    console.log(`DT Forge app shell listening on http://localhost:${port}`);
  });
}
