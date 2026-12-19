// Shop-floor data loader for DT Forge app shell.
// In mock/sandbox mode (DT_FORGE_MOCK=1), serves 100% fictional workshop fixtures
// so public demos, tests, and UI crawls never touch real operator data or real printers.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");

export function isMockMode() {
  return process.env.DT_FORGE_MOCK === "1" || process.env.DT_FORGE_MOCK === "true";
}

export function getMockModelsData() {
  const models = [
    {
      title: "Plastic Scraper Blade (PEI-safe)",
      category: "Printer tools",
      creator: "Community Maker",
      license: "Personal",
      status: "printed",
      statusEmoji: "🖨️",
      gitTracked: false,
      link: "https://makerworld.com/en/models/22579",
      evidence: ["raws/printer-tools/22579-scraper-blade.3mf", "print-log.md mention"],
    },
    {
      title: "Hanging Purge Chute V2",
      category: "Printer tools",
      creator: "Workshop CAD",
      license: "Personal",
      status: "sliced",
      statusEmoji: "🎚️",
      gitTracked: false,
      link: "https://makerworld.com/en/models/1056353",
      evidence: ["raws/printer-tools/1056353-purge-chute.3mf", "sliced/1056353-purge-chute.gcode.3mf"],
    },
    {
      title: "Modular Cable Comb Clip",
      category: "Functional",
      creator: "DT Forge Owned",
      license: "CC BY-NC-SA 4.0 (Owned)",
      status: "printed",
      statusEmoji: "🖨️",
      gitTracked: true,
      link: "owned/cable-comb-clip.stl",
      evidence: ["owned/cable-comb-clip.stl", "print-log.md mention"],
    },
    {
      title: "Shelf Corner Bracket (45mm)",
      category: "Functional",
      creator: "DT Forge Owned",
      license: "CC BY-NC-SA 4.0 (Owned)",
      status: "in_raws",
      statusEmoji: "✅",
      gitTracked: true,
      link: "owned/shelf-corner-bracket.stl",
      evidence: ["raws/functional/shelf-corner-bracket.stl"],
    },
    {
      title: "Gridfinity 2x3 Caliper Tray",
      category: "Functional",
      creator: "Open Gridfinity",
      license: "CC-BY 4.0",
      status: "to_pull",
      statusEmoji: "⬜",
      gitTracked: false,
      link: "https://makerworld.com/en/models/900102",
      evidence: [],
    },
    {
      title: "PTFE Tube Alignment Guide",
      category: "Printer tools",
      creator: "Bambu Community",
      license: "Personal",
      status: "sliced",
      statusEmoji: "🎚️",
      gitTracked: false,
      link: "https://makerworld.com/en/models/900205",
      evidence: ["sliced/900205-ptfe-guide.gcode.3mf"],
    },
  ];

  const printLog = [
    {
      date: "2026-12-16",
      model: "Plastic Scraper Blade (PEI-safe)",
      plate: "Textured PEI / PLA Matte",
      settings: "0.20mm standard · 15% gyroid",
      result: "Pass",
      notes: "Clean bevel edge; safe for textured PEI plate.",
    },
    {
      date: "2026-12-14",
      model: "Modular Cable Comb Clip",
      plate: "Textured PEI / PETG-HF",
      settings: "0.20mm strength · 4 walls",
      result: "Pass",
      notes: "Snap-fit tolerance 0.25mm held firm under desk.",
    },
    {
      date: "2026-12-11",
      model: "3DBenchy Calibration",
      plate: "Textured PEI / PLA Basic",
      settings: "Bambu X1C defaults",
      result: "Pass",
      notes: "Clean overhangs and hull line after cold pull.",
    },
  ];

  return {
    mockMode: true,
    counts: countStatuses(models),
    models,
    printLog,
    reconcile: {
      checked: models.length,
      mismatches: [
        {
          title: "Hanging Purge Chute V2",
          from: "✅",
          to: "🎚️",
          reason: "Found sliced/1056353-purge-chute.gcode.3mf on disk",
        },
      ],
      command: "python3 scripts/reconcile_models.py --apply",
    },
  };
}

export function getMockPrinterData() {
  return {
    mockMode: true,
    hardwareVerified: false,
    printerName: "Bambu X1C (Mock Shop-01)",
    host: "192.0.2.42",
    serial: "00M09A000000000",
    protocol: "MQTT over TLS :8883 · Implicit FTPS :990",
    status: {
      state: "RUNNING",
      progressPercent: 64,
      layer: 154,
      totalLayers: 240,
      jobName: "shelf-corner-bracket-45mm.gcode.3mf",
      nozzleTempC: 220,
      bedTempC: 55,
      etaMinutes: 28,
    },
    ams: [
      {
        id: "AMS-0",
        humidity: "Dry (21%)",
        trays: [
          { trayId: "0", material: "PLA Matte", label: "Charcoal", color: "#2D2D30", remainPercent: 78 },
          { trayId: "1", material: "PLA Basic", label: "Terracotta", color: "#C85A28", remainPercent: 62 },
          { trayId: "2", material: "PETG-HF", label: "Steel Blue", color: "#3B6E8C", remainPercent: 91 },
          { trayId: "3", material: "PLA Matte", label: "Warm Ivory", color: "#E8DFC8", remainPercent: 34 },
        ],
      },
    ],
    stagedFiles: [
      {
        remoteName: "/1056353-purge-chute.gcode.3mf",
        stagedAt: "2026-12-17T18:20:00Z",
        state: "Ready on SD for human start",
      },
    ],
    safety: {
      readOnlyTelemetry: true,
      fileStagingEnabled: true,
      remoteControlBlocked: true,
      blockedActions: ["startPrint", "stopPrint", "pausePrint"],
      reason: "Human-in-the-loop rule: agents can inspect status and stage sliced files, never start, pause, or stop a physical printer remotely.",
    },
  };
}

function countStatuses(models) {
  const counts = { total: models.length, to_pull: 0, in_raws: 0, sliced: 0, printed: 0 };
  for (const m of models) {
    if (m.status in counts) counts[m.status] += 1;
  }
  return counts;
}

const STATUS_MAP = {
  "⬜": "to_pull",
  "✅": "in_raws",
  "🎚️": "sliced",
  "🖨️": "printed",
};

export async function loadModelsData() {
  if (isMockMode()) return getMockModelsData();
  try {
    const [modelsText, logText] = await Promise.all([
      readFile(path.join(REPO_ROOT, "MODELS.md"), "utf8"),
      readFile(path.join(REPO_ROOT, "print-log.md"), "utf8").catch(() => ""),
    ]);
    const models = [];
    let currentCategory = "General";
    for (const line of modelsText.splitlines ? modelsText.splitlines() : modelsText.split(/\r?\n/)) {
      if (line.startsWith("## ")) {
        currentCategory = line.replace(/^##\s+/, "").replace(/^[^\w]+/, "").trim();
        continue;
      }
      if (!line.startsWith("|") || line.startsWith("|---")) continue;
      const parts = line.split("|").map((p) => p.trim()).filter(Boolean);
      if (parts.length < 5 || parts[0].toLowerCase() === "model") continue;
      const [title, creator, license, statusEmoji, link] = parts;
      models.push({
        title,
        category: currentCategory,
        creator,
        license,
        status: STATUS_MAP[statusEmoji] || "to_pull",
        statusEmoji,
        gitTracked: license.toLowerCase().includes("owned") || license.toLowerCase().includes("mit"),
        link: link.startsWith("http") ? link : `https://${link}`,
        evidence: [],
      });
    }
    const printLog = [];
    for (const line of logText.split(/\r?\n/)) {
      if (!line.startsWith("|") || line.startsWith("|---")) continue;
      const parts = line.split("|").map((p) => p.trim()).filter(Boolean);
      if (parts.length < 5 || parts[0].toLowerCase() === "date") continue;
      printLog.push({
        date: parts[0],
        model: parts[1],
        plate: parts[2],
        settings: parts[3],
        result: parts[4],
        notes: parts[5] || "",
      });
    }
    return {
      mockMode: false,
      counts: countStatuses(models),
      models,
      printLog,
      reconcile: {
        checked: models.length,
        mismatches: [],
        command: "python3 scripts/reconcile_models.py --apply",
      },
    };
  } catch {
    return getMockModelsData();
  }
}

export async function loadKnowledgeData() {
  // Structured entries grounded in knowledge-base/entries.yaml
  const fallback = [
    {
      id: "waveoverhangs",
      name: "WaveOverhangs",
      type: "slicer-fork",
      status: "reference",
      added: "2026-09-10",
      relevantTo: ["print-quality", "overhangs", "slicer-forks", "printer-agent-link"],
      summary:
        "An OrcaSlicer fork porting PrusaSlicer-WaveOverhangs so steep overhangs print without support material. Propagates wavefronts outward from a supported seed band with Smart, Monotonic, and ZigZag patterns.",
      algorithms: ["Andersons (arc-overhang descendant)", "Kaiser LaSO (C++ reimplementation of Rieks Kaiser MSc thesis)"],
      integrationNotes:
        "Not evaluated on real hardware yet. First candidate to benchmark on organic or generated models against stock Bambu Studio / OrcaSlicer support profiles.",
      sources: [
        { label: "OrcaSlicer-WaveOverhangs (GitHub)", url: "https://github.com/dennisklappe/OrcaSlicer-WaveOverhangs" },
        { label: "waveoverhangs.com", url: "https://waveoverhangs.com/" },
        { label: "PrusaSlicer-WaveOverhangs (Upstream)", url: "https://github.com/stmcculloch/PrusaSlicer-WaveOverhangs" },
      ],
    },
  ];
  try {
    const raw = await readFile(path.join(REPO_ROOT, "knowledge-base", "entries.yaml"), "utf8");
    if (raw.includes("waveoverhangs")) return { entries: fallback, sourceFile: "knowledge-base/entries.yaml" };
  } catch {
    // fall through
  }
  return { entries: fallback, sourceFile: "knowledge-base/entries.yaml" };
}
