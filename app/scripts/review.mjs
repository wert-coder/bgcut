/*
  Local review server for the Gate 1 benchmark.

  Serves a blind scoring page for the cutouts produced by scripts/benchmark.mjs.
  Images are shown in a stable random order without model names, ids, or
  categories. Scores are saved to out/benchmark/review/<reviewer>.json as you
  work, so closing the tab loses nothing, and the scorecard CSV can be exported
  when done.

  Usage:
    npm run review -- --reviewer "reviewer-1"
    npm run review -- --reviewer "reviewer-2" --fresh
    OPEN=0 PORT=4190 npm run review

  Use neutral reviewer IDs, not real names or email addresses. The ID is only
  a local filename; it does not need to identify a person.

  Env:
    OUT=...          benchmark output dir (default app/out/benchmark)
    REVIEWER=...     reviewer ID (same as --reviewer)
    PORT=...         default 4190
    HOST=...         default 127.0.0.1 (0.0.0.0 exposes to the LAN)
    FRESH=1          discard this reviewer's previous scores
    OPEN=0           do not open a browser
*/

import http from "node:http";
import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(SCRIPT_DIR, "..");
const REVIEW_UI = path.resolve(APP_DIR, "review");
const OUT = process.env.OUT
  ? path.resolve(process.env.OUT)
  : path.resolve(APP_DIR, "out", "benchmark");
const PORT = Number(process.env.PORT || 4190);
const HOST = process.env.HOST || "127.0.0.1";
const OPEN = process.env.OPEN !== "0";

function argValue(name) {
  const args = process.argv.slice(2);
  const withEquals = args.find((arg) => arg.startsWith(`--${name}=`));
  if (withEquals) return withEquals.slice(name.length + 3);
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
}

const REVIEWER = argValue("reviewer") || process.env.REVIEWER || "reviewer-1";
const FRESH = process.argv.includes("--fresh") || process.env.FRESH === "1";
const REVIEW_DIR = path.join(OUT, "review");
const STATE_PATH = path.join(
  REVIEW_DIR,
  `${REVIEWER.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "reviewer"}.json`,
);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

const results = JSON.parse(await fs.readFile(path.join(OUT, "results.json"), "utf8"));
const summary = JSON.parse(await fs.readFile(path.join(OUT, "summary.json"), "utf8"));
if (!Array.isArray(results) || results.length === 0) {
  throw new Error(`No benchmark results in ${OUT}. Run npm run bench first.`);
}

const categoryById = new Map(results.map((row) => [row.id, row.category ?? null]));
const cutoutById = new Map(
  results
    .filter((row) => row.cutout)
    .map((row) => [row.id, path.resolve(OUT, row.cutout)]),
);

// Resolve the original files through the manifest that produced this run.
const originals = new Map();
let manifestEntries = [];
let manifestPath = summary.manifest ? path.resolve(OUT, summary.manifest) : null;
try {
  const parsed = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  manifestEntries = parsed.images ?? parsed.samples ?? [];
  for (const entry of manifestEntries) {
    if (!entry.id || !entry.file) continue;
    originals.set(entry.id, path.resolve(path.dirname(manifestPath), entry.file));
    if (entry.category && !categoryById.get(entry.id)) {
      categoryById.set(entry.id, entry.category);
    }
  }
} catch {
  manifestPath = null;
}

const dimensions = new Map();
for (const row of results) {
  const match = String(row.dimensions ?? "").match(/^(\d+)×(\d+)$/);
  dimensions.set(row.id, match ? { width: Number(match[1]), height: Number(match[2]) } : null);
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "reviewer";
}

function shuffle(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

await fs.mkdir(REVIEW_DIR, { recursive: true });

async function backupState(reason) {
  try {
    const backup = `${STATE_PATH}.${Date.now()}.${reason}.bak`;
    await fs.rename(STATE_PATH, backup);
    console.log(`Previous review state saved to ${path.relative(OUT, backup)}`);
  } catch {
    // Missing state file on the first run; nothing to preserve.
  }
}

let state = null;
if (!FRESH) {
  let raw = null;
  try {
    raw = await fs.readFile(STATE_PATH, "utf8");
  } catch {
    // No previous scores yet.
  }

  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.order)) {
        throw new Error("invalid review state");
      }
      const resultIds = new Set(results.map((row) => row.id));
      const sameSet =
        parsed.order.length === resultIds.size &&
        new Set(parsed.order).size === resultIds.size &&
        parsed.order.every((id) => resultIds.has(id));
      if (!sameSet) {
        await backupState("set");
      } else {
        if (
          !parsed.scores ||
          typeof parsed.scores !== "object" ||
          Array.isArray(parsed.scores)
        ) {
          parsed.scores = {};
        }
        state = parsed;
      }
    } catch {
      await backupState("corrupt");
    }
  }
}

if (!state) {
  state = {
    reviewer: REVIEWER,
    createdAt: new Date().toISOString(),
    order: shuffle(results.map((row) => row.id)),
    scores: {},
  };
}

const aliasById = new Map(state.order.map((id, index) => [id, `q${String(index + 1).padStart(2, "0")}`]));
const idByAlias = new Map([...aliasById].map(([id, alias]) => [alias, id]));

async function saveState() {
  const temp = `${STATE_PATH}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(state, null, 2));
  await fs.rename(temp, STATE_PATH);
}
await saveState();

const serverStart = new Date();

function modelOf(row) {
  return row.meta?.match(/BiRefNet-lite[^·]*/)?.[0]?.trim() ?? "";
}

function scoredRows() {
  return state.order
    .map((id) => {
      const row = results.find((entry) => entry.id === id);
      const score = state.scores[id];
      return {
        id,
        alias: aliasById.get(id),
        category: categoryById.get(id) ?? "uncategorized",
        model: modelOf(row ?? {}),
        score: score?.score ?? null,
        acceptable: score?.acceptable ?? null,
        tags: score?.tags ?? [],
        notes: score?.notes ?? "",
        updatedAt: score?.updatedAt ?? null,
      };
    });
}

function metrics(rows) {
  const scored = rows.filter((row) => typeof row.score === "number");
  const total = rows.length;
  const acceptable = scored.filter((row) => row.acceptable === true).length;
  const good = scored.filter((row) => (row.score ?? 0) >= 4).length;
  const catastrophic = scored.filter((row) => row.score === 1).length;
  const hairFur = scored.filter((row) => /^hair/.test(row.category) || row.category === "fur");
  const hairFurAcceptable = hairFur.filter((row) => row.acceptable === true).length;
  const pct = (part, whole) => (whole === 0 ? null : Math.round((part / whole) * 1000) / 10);
  return {
    total,
    scored: scored.length,
    unscored: total - scored.length,
    acceptable,
    acceptablePct: pct(acceptable, scored.length),
    good,
    goodPct: pct(good, scored.length),
    catastrophic,
    hairFur: {
      total: hairFur.length,
      acceptable: hairFurAcceptable,
      acceptablePct: pct(hairFurAcceptable, hairFur.length),
    },
    averageScore: scored.length
      ? Math.round((scored.reduce((sum, row) => sum + row.score, 0) / scored.length) * 100) / 100
      : null,
  };
}

function gateFor(rows) {
  const m = metrics(rows);
  if (m.scored < m.total) {
    return { status: "incomplete", reason: `${m.total - m.scored} of ${m.total} images are unscored.`, checks: [] };
  }
  const hairFurPct = m.hairFur.acceptablePct;
  const checks = [
    { id: "acceptable", label: "Overall acceptable ≥ 90%", pass: m.acceptablePct >= 90, value: `${m.acceptablePct}%` },
    { id: "good", label: "Good (4–5) ≥ 80%", pass: m.goodPct >= 80, value: `${m.goodPct}%` },
    { id: "catastrophic", label: "Catastrophic (1) ≤ 1", pass: m.catastrophic <= 1, value: String(m.catastrophic) },
    {
      id: "hairfur",
      label: "Hair/fur acceptable ≥ 80%",
      // A subset run may contain no hair/fur images; that is not a failure.
      pass: hairFurPct === null || hairFurPct >= 80,
      value: hairFurPct === null ? "n/a" : `${hairFurPct}%`,
    },
  ];
  return {
    status: checks.every((check) => check.pass) ? "pass" : "fail",
    reason:
      m.acceptablePct >= 75 && m.acceptablePct < 90
        ? "Marginal: 75–89% acceptable. Narrow the promise or revisit the model."
        : undefined,
    checks,
  };
}

function categoryTable(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.category)) groups.set(row.category, []);
    groups.get(row.category).push(row);
  }
  return [...groups.entries()]
    .map(([category, entries]) => {
      const m = metrics(entries);
      return {
        category,
        total: entries.length,
        scored: m.scored,
        acceptablePct: m.acceptablePct,
        goodPct: m.goodPct,
        averageScore: m.averageScore,
      };
    })
    .sort((a, b) => a.category.localeCompare(b.category));
}

function report() {
  const rows = scoredRows();
  return {
    reviewer: REVIEWER,
    generatedAt: new Date().toISOString(),
    benchmark: {
      base: summary.base ?? null,
      deviceNote: summary.deviceNote ?? null,
      manifest: summary.manifest ?? null,
      medianSeconds: summary.medianSeconds ?? null,
      images: results.length,
    },
    metrics: metrics(rows),
    gate: gateFor(rows),
    categories: categoryTable(rows),
    lowScores: rows.filter((row) => typeof row.score === "number" && row.score <= 2),
    tags: rows
      .filter((row) => row.tags.length > 0)
      .map((row) => ({ alias: row.alias, category: row.category, score: row.score, tags: row.tags })),
  };
}

function csvEscape(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function scorecardCsv() {
  const rows = scoredRows();
  const lines = ["id,category,model,reviewer,score,acceptable,failure_tags,notes"];
  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.category,
        row.model,
        REVIEWER,
        row.score ?? "",
        row.acceptable === null ? "" : row.acceptable ? "yes" : "no",
        row.tags.join(";"),
        row.notes.replace(/\r?\n/g, " "),
      ]
        .map(csvEscape)
        .join(","),
    );
  }
  return lines.join("\n") + "\n";
}

function json(response, status, body) {
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(payload),
  });
  response.end(payload);
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 256 * 1024) throw new Error("Body too large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

async function serveFile(response, filePath, downloadName) {
  let stat;
  try {
    stat = await fs.stat(filePath);
  } catch {
    json(response, 404, { error: "Not found" });
    return;
  }
  if (!stat.isFile()) {
    json(response, 404, { error: "Not found" });
    return;
  }
  const headers = {
    "content-type": TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream",
    "content-length": stat.size,
    "cache-control": "no-store",
  };
  if (downloadName) {
    headers["content-disposition"] = `attachment; filename="${downloadName}"`;
  }
  response.writeHead(200, headers);
  createReadStream(filePath).pipe(response);
}

function renderState() {
  const scored = state.order.filter((id) => state.scores[id]?.score).length;
  return {
    reviewer: REVIEWER,
    total: state.order.length,
    scored,
    createdAt: state.createdAt,
    items: state.order.map((id) => {
      const dims = dimensions.get(id) ?? null;
      return {
        alias: aliasById.get(id),
        width: dims?.width ?? null,
        height: dims?.height ?? null,
        scored: Boolean(state.scores[id]?.score),
      };
    }),
    scores: Object.fromEntries(
      state.order
        .filter((id) => state.scores[id])
        .map((id) => [aliasById.get(id), state.scores[id]]),
    ),
  };
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "127.0.0.1"}`);
  try {
    if (request.method === "GET" && url.pathname === "/api/state") {
      return json(response, 200, renderState());
    }
    if (request.method === "POST" && url.pathname === "/api/score") {
      const body = await readBody(request);
      const id = idByAlias.get(body.alias);
      if (!id) return json(response, 404, { error: "Unknown image" });
      const score =
        body.score === null || body.score === undefined ? null : Number(body.score);
      if (score !== null && (!Number.isInteger(score) || score < 1 || score > 5)) {
        return json(response, 400, { error: "Score must be 1–5 or null" });
      }
      if (score === null) {
        delete state.scores[id];
      } else {
        const tags = Array.isArray(body.tags)
          ? body.tags.filter((tag) => typeof tag === "string").slice(0, 10)
          : [];
        state.scores[id] = {
          score,
          acceptable: typeof body.acceptable === "boolean" ? body.acceptable : null,
          tags,
          notes: typeof body.notes === "string" ? body.notes.slice(0, 2000) : "",
          updatedAt: new Date().toISOString(),
        };
      }
      await saveState();
      return json(response, 200, { ok: true, scored: Object.keys(state.scores).length });
    }
    if (request.method === "GET" && url.pathname === "/api/report") {
      const body = report();
      await fs.writeFile(path.join(REVIEW_DIR, `report-${slugify(REVIEWER)}.json`), JSON.stringify(body, null, 2));
      return json(response, 200, body);
    }
    if (request.method === "GET" && url.pathname === "/api/export.csv") {
      const csv = scorecardCsv();
      await fs.writeFile(path.join(OUT, "scorecard.csv"), csv);
      await fs.writeFile(path.join(REVIEW_DIR, `scorecard-${slugify(REVIEWER)}.csv`), csv);
      response.writeHead(200, {
        "content-type": "text/csv; charset=utf-8",
        "cache-control": "no-store",
        "content-disposition": `attachment; filename="bgcut-scorecard-${slugify(REVIEWER)}.csv"`,
      });
      return response.end(csv);
    }
    if (request.method === "GET" && url.pathname === "/api/report.json") {
      const body = report();
      response.writeHead(200, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "content-disposition": `attachment; filename="bgcut-review-${slugify(REVIEWER)}.json"`,
      });
      return response.end(JSON.stringify(body, null, 2));
    }

    const imageMatch = url.pathname.match(/^\/(i|o)\/(q\d{2})(?:\.(png|jpe?g|webp))?$/);
    if (request.method === "GET" && imageMatch) {
      const [, kind, alias, extension] = imageMatch;
      const id = idByAlias.get(alias);
      if (!id) return json(response, 404, { error: "Unknown image" });
      if (kind === "i") {
        const cutout = cutoutById.get(id);
        if (!cutout) return json(response, 404, { error: "No cutout" });
        return serveFile(response, cutout);
      }
      const original = originals.get(id);
      if (!original) return json(response, 404, { error: "No original" });
      return serveFile(response, original);
    }

    if (request.method === "GET") {
      const relative = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
      const filePath = path.resolve(REVIEW_UI, relative);
      if (!filePath.startsWith(REVIEW_UI + path.sep)) {
        return json(response, 403, { error: "Forbidden" });
      }
      return serveFile(response, filePath);
    }

    json(response, 405, { error: "Method not allowed" });
  } catch (error) {
    console.error(error);
    json(response, 500, { error: error instanceof Error ? error.message : String(error) });
  }
});

server.listen(PORT, HOST, () => {
  const shown = HOST === "0.0.0.0" ? "localhost" : HOST;
  const url = `http://${shown}:${PORT}`;
  console.log(`bgcut quality review (${REVIEWER})`);
  console.log(`${state.order.length} images · ${Object.keys(state.scores).length} already scored`);
  console.log(`Scores: ${path.relative(OUT, STATE_PATH)}`);
  console.log(`Open ${url}`);
  if (HOST === "0.0.0.0") {
    console.log("Listening on all interfaces. Anyone on this network can open the review page.");
  }
  if (OPEN && process.platform === "darwin") {
    execFile("open", [url], () => {});
  }
});

process.on("SIGINT", () => {
  server.close(() => process.exit(0));
});
