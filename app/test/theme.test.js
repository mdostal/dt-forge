import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { createServer } from "../src/server.js";
import { initTheme, THEME_KEY } from "../public/assets/theme.js";

function fakeRoot(attrs = {}) {
  const a = { ...attrs };
  return {
    dataset: {},
    classList: { add() {}, remove() {} },
    getAttribute: (k) => (k in a ? a[k] : null),
    setAttribute: (k, v) => { a[k] = String(v); },
  };
}

function fakeButton() {
  const handlers = {};
  return {
    textContent: "",
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(type, fn) { handlers[type] = fn; },
    click(event = { type: "click", clientX: 40, clientY: 24 }) { return handlers.click(event); },
  };
}

function fakeStorage(initial = {}, { failWrites = false } = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { if (failWrites) throw new Error("denied"); m.set(k, String(v)); },
  };
}

const light = () => ({ matches: false });
const dark = () => ({ matches: true });

test("a saved choice is applied before anything is clicked", () => {
  const root = fakeRoot();
  const button = fakeButton();
  initTheme({ root, button, storage: fakeStorage({ [THEME_KEY]: "dark" }), matchMedia: light });
  assert.equal(root.getAttribute("data-theme"), "dark");
  assert.equal(button.textContent, "Light mode");
  assert.equal(button.attrs["aria-pressed"], "true");
});

test("an unrecognised saved value is ignored and the OS preference decides", () => {
  const root = fakeRoot();
  const button = fakeButton();
  initTheme({ root, button, storage: fakeStorage({ [THEME_KEY]: "sepia" }), matchMedia: dark });
  assert.equal(root.getAttribute("data-theme"), null);
  assert.equal(button.textContent, "Light mode");
});

test("the click changes the theme inside the wipe, from the click event", () => {
  const root = fakeRoot();
  const button = fakeButton();
  const storage = fakeStorage();
  const calls = [];
  const wipe = (apply, opts) => {
    calls.push({ opts, beforeApply: root.getAttribute("data-theme") });
    apply();
    calls[calls.length - 1].afterApply = root.getAttribute("data-theme");
  };
  initTheme({ root, button, storage, matchMedia: light, wipe });
  const event = { type: "click", clientX: 10, clientY: 20 };
  button.click(event);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].beforeApply, null, "the theme has not changed before the wipe starts");
  assert.equal(calls[0].afterApply, "dark", "apply changes it inside the wipe");
  assert.equal(calls[0].opts.from, event, "the wipe spreads from the click");
  assert.equal(storage.getItem(THEME_KEY), "dark");
  assert.equal(button.textContent, "Light mode");
  assert.equal(button.attrs["aria-pressed"], "true");
  button.click();
  assert.equal(root.getAttribute("data-theme"), "light");
  assert.equal(button.textContent, "Dark mode");
  assert.equal(button.attrs["aria-pressed"], "false");
});

test("a failing storage write does not stop the theme from changing", () => {
  const root = fakeRoot();
  const button = fakeButton();
  initTheme({ root, button, storage: fakeStorage({}, { failWrites: true }), matchMedia: light, wipe: (apply) => apply() });
  button.click();
  assert.equal(root.getAttribute("data-theme"), "dark");
});

test("with the real kit: one view transition and a circle spreading from the button", async () => {
  const root = fakeRoot();
  const button = fakeButton();
  const animations = [];
  let transitions = 0;
  const g = globalThis;
  const prev = { document: g.document, innerWidth: g.innerWidth, innerHeight: g.innerHeight, matchMedia: g.matchMedia };
  try {
    root.animate = (keyframes, options) => { animations.push({ keyframes, options }); };
    g.document = {
      documentElement: root,
      startViewTransition(update) {
        transitions += 1;
        update();
        return { ready: Promise.resolve(), finished: Promise.resolve() };
      },
    };
    g.innerWidth = 1000;
    g.innerHeight = 800;
    g.matchMedia = () => ({ matches: false });
    initTheme({ root, button, storage: fakeStorage(), matchMedia: light });
    button.click({ type: "click", clientX: 900, clientY: 40 });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(transitions, 1);
    assert.equal(root.getAttribute("data-theme"), "dark");
    assert.equal(animations.length, 1);
    assert.equal(animations[0].options.pseudoElement, "::view-transition-new(root)");
    assert.match(animations[0].keyframes.clipPath[0], /^circle\(0px at 900px 40px\)$/);
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete g[k]; else g[k] = v;
    }
  }
});

test("with the real kit under reduced motion: the theme changes at once, with no transition", () => {
  const root = fakeRoot();
  root.dataset.motion = "reduce";
  const button = fakeButton();
  let transitions = 0;
  const g = globalThis;
  const prev = { document: g.document, matchMedia: g.matchMedia };
  try {
    g.document = { documentElement: root, startViewTransition() { transitions += 1; return { ready: Promise.resolve(), finished: Promise.resolve() }; } };
    g.matchMedia = () => ({ matches: false });
    initTheme({ root, button, storage: fakeStorage(), matchMedia: light });
    button.click();
    assert.equal(transitions, 0);
    assert.equal(root.getAttribute("data-theme"), "dark");
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete g[k]; else g[k] = v;
    }
  }
});

function get(server, url) {
  return new Promise((resolve, reject) => {
    server.listen(0, () => {
      const { port } = server.address();
      http.get({ hostname: "127.0.0.1", port, path: url }, (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => { server.close(); resolve({ status: res.statusCode, type: res.headers["content-type"], body: data }); });
      }).on("error", reject);
    });
  });
}

test("the server serves the kit and the theme module as JavaScript, and the kit styles as CSS", async () => {
  for (const [url, type] of [["/assets/motion-kit.js", /javascript/], ["/assets/theme.js", /javascript/], ["/assets/motion-kit.css", /css/]]) {
    const res = await get(createServer(), url);
    assert.equal(res.status, 200, url);
    assert.match(res.type, type, url);
  }
});

test("every page loads app.js as a module, the kit styles, and applies a saved theme before first paint", async () => {
  for (const [route, file] of [["/", "index.html"], ["/models", "models.html"], ["/printer", "printer.html"], ["/knowledge", "knowledge.html"]]) {
    const html = await readFile(new URL(`../public/${file}`, import.meta.url), "utf8");
    assert.match(html, /<script type="module" src="\/assets\/app\.js"><\/script>/, file);
    assert.match(html, /href="\/assets\/motion-kit\.css"/, file);
    assert.match(html, /<script>try\{var t=localStorage\.getItem\('dt-forge-theme'\)/, file);
    assert.match(html, /id="theme-toggle"/, `${file} (${route})`);
  }
});
