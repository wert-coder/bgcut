const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const TAGS = ["halo", "holes", "missing", "extra", "hair", "glass", "multi"];
const LABELS = { 1: "Unusable", 2: "Poor", 3: "Touch-up", 4: "Good", 5: "Perfect" };

const stage = $("#stage");
const mainImage = $("#mainImage");
const originalImage = $("#originalImage");
const scoreButtons = $("#scoreButtons");
const acceptableButtons = $("#acceptableButtons");
const tagButtons = $("#tagButtons");
const notes = $("#notes");
const saveStatus = $("#saveStatus");
const scoreHint = $("#scoreHint");
const progressFill = $("#progressFill");
const progressText = $("#progressText");
const position = $("#position");
const dimensions = $("#dimensions");
const prevButton = $("#prevButton");
const nextButton = $("#nextButton");
const navHint = $("#navHint");
const zoomButton = $("#zoomButton");
const compareButton = $("#compareButton");
const stageHint = $("#stageHint");
const stageLabel = $("#stageLabel");
const allGrid = $("#allGrid");
const allModal = $("#allModal");
const helpModal = $("#helpModal");
const reportModal = $("#reportModal");
const reportBody = $("#reportBody");
const reviewerLabel = $("#reviewerLabel");

let data;
let items;
let index = 0;
let draft = null;
let loadedAlias = null;
let saveTimer = null;
let saveSeq = 0;
let saveChain = Promise.resolve();
let dirty = false;
let zoomed = false;
let comparing = false;

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function setSaveStatus(kind, text) {
  saveStatus.className = kind;
  saveStatus.textContent = text;
}

function currentItem() {
  return items[index];
}

function scoreFor(alias) {
  return data.scores[alias] ?? null;
}

function allScored() {
  return items.every((item) => item.scored);
}

function firstUnscored() {
  const found = items.findIndex((item) => !item.scored);
  return found === -1 ? null : found;
}

function updateProgress() {
  const scored = items.filter((item) => item.scored).length;
  progressFill.style.width = `${(scored / items.length) * 100}%`;
  progressText.textContent = `${scored} / ${items.length} scored`;
}

function updateNav() {
  prevButton.disabled = index === 0;
  const last = index === items.length - 1;
  nextButton.textContent = last && allScored() ? "See summary" : "Next →";
  if (!draft?.score) {
    navHint.textContent = "Pick a score to continue";
  } else if (allScored()) {
    navHint.textContent = last
      ? `All ${items.length} scored`
      : `All ${items.length} scored · summary at the end`;
  } else {
    navHint.textContent = "Enter for next · scores save automatically";
  }
}

function applyControls() {
  for (const button of $$("#scoreButtons button")) {
    button.classList.toggle("selected", draft?.score === Number(button.dataset.score));
  }
  for (const button of $$("#acceptableButtons button")) {
    const value = button.dataset.acceptable === "yes" ? true : false;
    button.classList.toggle("selected", draft?.acceptable === value);
  }
  for (const button of tagButtons.querySelectorAll("button")) {
    button.classList.toggle("selected", draft?.tags.includes(button.dataset.tag));
  }
  if (draft?.score) {
    scoreHint.textContent = `${LABELS[draft.score]} · press 1–5 to change`;
  } else {
    scoreHint.textContent = "Press 1–5 to score";
  }
}

function setZoom(actual) {
  zoomed = actual;
  stage.classList.toggle("actual", actual);
  zoomButton.textContent = actual ? "Fit" : "100%";
  zoomButton.classList.toggle("active", actual);
  stageHint.textContent = actual ? "100% · scroll to pan" : "Fit · double-click for 100%";
}

function compare(on) {
  if (!draft || !loadedAlias) return;
  comparing = on;
  mainImage.src = on ? `/o/${loadedAlias}` : `/i/${loadedAlias}.png`;
  stageLabel.textContent = on ? "Original" : "Cutout";
  compareButton.classList.toggle("active", on);
}

function setBackground(name) {
  stage.classList.remove("checker", "white", "black");
  stage.classList.add(name);
  for (const button of $$("#bgModes button")) {
    button.classList.toggle("selected", button.dataset.bg === name);
  }
}

function showItem(nextIndex) {
  index = Math.max(0, Math.min(items.length - 1, nextIndex));
  const item = currentItem();
  loadedAlias = item.alias;
  const stored = scoreFor(item.alias);
  draft = stored
    ? { score: stored.score ?? null, acceptable: stored.acceptable ?? null, tags: [...(stored.tags ?? [])], notes: stored.notes ?? "" }
    : { score: null, acceptable: null, tags: [], notes: "" };
  dirty = false;

  localStorage.setItem(`bgcut-review-index-${data.reviewer}`, String(index));
  position.textContent = `Image ${index + 1} of ${items.length}`;
  dimensions.textContent = item.width && item.height ? `${item.width}×${item.height}` : "";
  mainImage.src = `/i/${item.alias}.png`;
  mainImage.alt = `Automatic cutout ${index + 1} of ${items.length}`;
  originalImage.src = `/o/${item.alias}`;
  originalImage.alt = `Original photo ${index + 1} of ${items.length}`;
  notes.value = draft.notes;
  setZoom(false);
  stageLabel.textContent = "Cutout";
  compareButton.classList.remove("active");
  applyControls();
  updateProgress();
  updateNav();
  setSaveStatus("", scoreFor(item.alias) ? "Saved" : "Not scored yet");

  const preload = [items[index + 1], items[index - 1]].filter(Boolean);
  for (const neighbour of preload) {
    const image = new Image();
    image.src = `/i/${neighbour.alias}.png`;
    const original = new Image();
    original.src = `/o/${neighbour.alias}`;
  }
}

function markScored(alias) {
  const item = items.find((entry) => entry.alias === alias);
  if (item) item.scored = true;
  updateProgress();
  updateNav();
}

function saveNow() {
  if (!draft || draft.score === null) return Promise.resolve(true);
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  const alias = loadedAlias;
  const payload = {
    alias,
    score: draft.score,
    acceptable: draft.acceptable,
    tags: [...draft.tags],
    notes: draft.notes,
  };
  const seq = ++saveSeq;
  setSaveStatus("saving", "Saving…");
  dirty = false;
  saveChain = saveChain.then(async () => {
    try {
      const response = await fetch("/api/score", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(`Save failed (${response.status})`);
      data.scores[alias] = { ...payload, updatedAt: new Date().toISOString() };
      markScored(alias);
      if (seq === saveSeq) setSaveStatus("", "Saved");
      return true;
    } catch (error) {
      dirty = true;
      setSaveStatus("error", "Not saved — check the server");
      console.error(error);
      return false;
    }
  });
  return saveChain;
}

function saveSoon() {
  dirty = true;
  setSaveStatus("saving", "Unsaved changes");
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveNow();
  }, 280);
}

async function flushSave() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
    return saveNow();
  }
  if (dirty) return saveNow();
  return saveChain.then(() => true);
}

function pulseScores() {
  scoreButtons.classList.remove("pulse");
  void scoreButtons.offsetWidth;
  scoreButtons.classList.add("pulse");
}

async function navigate(delta) {
  if (delta > 0 && !draft?.score) {
    pulseScores();
    scoreHint.textContent = "Pick a score first";
    return;
  }
  const ok = await flushSave();
  if (!ok) return;
  let next = index + delta;
  if (next >= items.length) {
    if (allScored()) {
      await openReport();
      return;
    }
    next = firstUnscored();
    if (next === null) {
      await openReport();
      return;
    }
  }
  if (next < 0) return;
  showItem(next);
}

function chooseScore(score) {
  if (!draft) return;
  if (draft.score !== score) draft.acceptable = score >= 3;
  draft.score = score;
  applyControls();
  saveSoon();
}

function chooseAcceptable(value) {
  if (!draft) return;
  draft.acceptable = value;
  applyControls();
  saveSoon();
}

function toggleTag(tag) {
  if (!draft) return;
  if (draft.tags.includes(tag)) {
    draft.tags = draft.tags.filter((entry) => entry !== tag);
  } else {
    draft.tags.push(tag);
  }
  applyControls();
  saveSoon();
}

function openModal(element) {
  element.hidden = false;
}

function closeModal(element) {
  element.hidden = true;
}

function closeTopModal() {
  const visible = [helpModal, allModal, reportModal].find((element) => !element.hidden);
  if (visible) closeModal(visible);
}

async function openAll() {
  const ok = await flushSave();
  if (!ok) return;
  allGrid.innerHTML = "";
  items.forEach((item, itemIndex) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.alias.replace(/^q/, "");
    const stored = scoreFor(item.alias);
    button.classList.toggle("scored", item.scored);
    button.classList.toggle("current", itemIndex === index);
    button.classList.toggle("low", Boolean(stored && stored.score <= 2));
    button.title = stored?.score ? `Score ${stored.score} of 5` : "Not scored";
    button.addEventListener("click", async () => {
      closeModal(allModal);
      showItem(itemIndex);
    });
    allGrid.append(button);
  });
  openModal(allModal);
}

function gateMarkup(report) {
  const gate = report.gate;
  const status = gate.status;
  const className = status === "pass" ? "pass" : status === "fail" ? "fail" : "";
  const title =
    status === "pass" ? "Gate 1 quality: PASS" : status === "fail" ? "Gate 1 quality: FAIL" : "Review incomplete";
  const text =
    status === "incomplete"
      ? `${report.metrics.unscored} of ${report.metrics.total} images still unscored.`
      : status === "pass"
        ? "All four quality thresholds pass for this reviewer."
        : gate.reason || "One or more quality thresholds fail for this reviewer.";
  return `<div class="gate ${className}"><h3>${title}</h3><p>${escapeHtml(text)}</p></div>`;
}

function metric(value, suffix, label) {
  const shown = value === null || value === undefined ? "—" : `${value}${suffix ?? ""}`;
  return `<div class="metric"><b>${shown}</b><span>${escapeHtml(label)}</span></div>`;
}

function checksMarkup(report) {
  if (!report.gate.checks?.length) return "";
  const items = report.gate.checks
    .map(
      (check) =>
        `<div class="check ${check.pass ? "yes" : "no"}"><span>${check.pass ? "✓" : "✗"} ${escapeHtml(
          check.label,
        )}</span><b>${escapeHtml(check.value)}</b></div>`,
    )
    .join("");
  return `<div class="checks">${items}</div>`;
}

function categoryMarkup(report) {
  const rows = report.categories
    .map(
      (category) =>
        `<tr><td>${escapeHtml(category.category)}</td><td class="num">${category.scored}/${category.total}</td><td class="num">${category.acceptablePct === null ? "—" : `${category.acceptablePct}%`}</td><td class="num">${category.goodPct === null ? "—" : `${category.goodPct}%`}</td><td class="num">${category.averageScore ?? "—"}</td></tr>`,
    )
    .join("");
  return `<table class="report-table"><thead><tr><th>Category</th><th class="num">Scored</th><th class="num">Accept.</th><th class="num">4–5</th><th class="num">Avg</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function lowMarkup(report) {
  if (report.lowScores.length === 0) {
    return `<p class="muted">Nothing scored 1 or 2.</p>`;
  }
  const buttons = report.lowScores
    .map((row) => {
      const itemIndex = items.findIndex((item) => item.alias === row.alias);
      const tags = row.tags.length ? row.tags.join(" · ") : "";
      return `<button type="button" data-index="${itemIndex}"><span class="badge">${row.score}</span><span>${escapeHtml(
        row.alias.toUpperCase(),
      )} · ${escapeHtml(row.category)}</span><span class="meta">${escapeHtml(tags)}</span></button>`;
    })
    .join("");
  return `<div class="low-list">${buttons}</div>`;
}

function renderReport(report) {
  const m = report.metrics;
  const incomplete = m.scored < m.total;
  const pending = report.gate.status === "incomplete";
  const hairFur = m.hairFur.acceptablePct;
  reportBody.innerHTML = `
    <p class="muted" style="margin-top:0">Reviewer: <strong>${escapeHtml(report.reviewer)}</strong> · ${escapeHtml(
      report.benchmark.deviceNote ?? "benchmark run",
    )} · ${m.total} images</p>
    ${pending ? `<div class="warning">${m.unscored} image${m.unscored === 1 ? "" : "s"} still unscored. The gate is evaluated only when all images have a score.</div>` : ""}
    ${gateMarkup(report)}
    <div class="metrics">
      ${metric(m.acceptablePct, "%", "Acceptable")}
      ${metric(m.goodPct, "%", "Scored 4–5")}
      ${metric(m.catastrophic, "", "Catastrophic (1s)")}
      ${metric(hairFur, "%", "Hair / fur acceptable")}
    </div>
    ${checksMarkup(report)}
    <h3>By category</h3>
    ${categoryMarkup(report)}
    <h3>Needs a second look</h3>
    ${lowMarkup(report)}
    <p class="muted" style="font-size:12.5px;margin-top:18px">
      Gate 1 requires two independent blind reviewers. This summary covers one reviewer;
      export the CSV and have the second reviewer run <code>npm run review -- --reviewer "Name"</code>.
    </p>
    <div class="report-actions">
      <a class="primary" href="/api/export.csv">Download scorecard CSV</a>
      <a href="/api/report.json">Download report JSON</a>
      <button type="button" data-close>Keep reviewing</button>
    </div>
  `;

  for (const button of reportBody.querySelectorAll(".low-list button")) {
    button.addEventListener("click", () => {
      closeModal(reportModal);
      showItem(Number(button.dataset.index));
    });
  }
  for (const button of reportBody.querySelectorAll("[data-close]")) {
    button.addEventListener("click", () => closeModal(reportModal));
  }
}

async function openReport() {
  const ok = await flushSave();
  if (!ok) return;
  try {
    const response = await fetch("/api/report");
    if (!response.ok) throw new Error(`Report failed (${response.status})`);
    const report = await response.json();
    renderReport(report);
    openModal(reportModal);
  } catch (error) {
    console.error(error);
    setSaveStatus("error", "Could not load the summary");
  }
}

function bindEvents() {
  scoreButtons.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-score]");
    if (button) chooseScore(Number(button.dataset.score));
  });
  acceptableButtons.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-acceptable]");
    if (button) chooseAcceptable(button.dataset.acceptable === "yes");
  });
  tagButtons.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-tag]");
    if (button) toggleTag(button.dataset.tag);
  });
  notes.addEventListener("input", () => {
    if (!draft) return;
    draft.notes = notes.value;
    saveSoon();
  });
  notes.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      navigate(1);
    }
  });

  prevButton.addEventListener("click", () => navigate(-1));
  nextButton.addEventListener("click", () => navigate(1));

  $("#bgModes").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-bg]");
    if (button) setBackground(button.dataset.bg);
  });
  zoomButton.addEventListener("click", () => setZoom(!zoomed));
  stage.addEventListener("dblclick", () => setZoom(!zoomed));

  compareButton.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    compareButton.setPointerCapture?.(event.pointerId);
    compare(true);
  });
  const release = () => compare(false);
  compareButton.addEventListener("pointerup", release);
  compareButton.addEventListener("pointercancel", release);
  compareButton.addEventListener("lostpointercapture", release);

  $("#helpButton").addEventListener("click", () => openModal(helpModal));
  $("#allButton").addEventListener("click", openAll);
  for (const modal of [helpModal, allModal, reportModal]) {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) closeModal(modal);
    });
  }
  for (const button of document.querySelectorAll("[data-close]")) {
    button.addEventListener("click", () => closeModal(button.closest(".modal")));
  }

  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const typing = event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement;
    if (event.key === "Escape") {
      closeTopModal();
      return;
    }
    if (typing) return;
    if (event.key >= "1" && event.key <= "5") {
      event.preventDefault();
      chooseScore(Number(event.key));
    } else if (event.key.toLowerCase() === "y") {
      chooseAcceptable(true);
    } else if (event.key.toLowerCase() === "n") {
      chooseAcceptable(false);
    } else if (event.key === "Enter") {
      event.preventDefault();
      navigate(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      navigate(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      navigate(1);
    } else if (event.key.toLowerCase() === "z") {
      event.preventDefault();
      setZoom(!zoomed);
    } else if (event.key.toLowerCase() === "c") {
      if (!event.repeat) compare(true);
    }
  });
  document.addEventListener("keyup", (event) => {
    if (event.key.toLowerCase() === "c") compare(false);
  });
  window.addEventListener("blur", () => compare(false));

  window.addEventListener("beforeunload", (event) => {
    if (!dirty) return;
    event.preventDefault();
    event.returnValue = "";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && dirty) {
      const alias = loadedAlias;
      if (alias && draft?.score != null) {
        fetch("/api/score", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            alias,
            score: draft.score,
            acceptable: draft.acceptable,
            tags: draft.tags,
            notes: draft.notes,
          }),
          keepalive: true,
        }).catch(() => {});
      }
    }
  });
}

async function init() {
  const response = await fetch("/api/state");
  if (!response.ok) throw new Error(`Could not load review state (${response.status})`);
  data = await response.json();
  items = data.items;
  reviewerLabel.textContent = data.reviewer;
  updateProgress();
  const saved = Number(localStorage.getItem(`bgcut-review-index-${data.reviewer}`));
  const start =
    Number.isInteger(saved) && saved >= 0 && saved < items.length ? saved : (firstUnscored() ?? 0);
  showItem(start);
  bindEvents();
}

init().catch((error) => {
  console.error(error);
  document.body.innerHTML = `<div style="padding:40px;font-family:system-ui">
    <h1>Review could not start</h1>
    <p>${escapeHtml(error.message)}</p>
    <p>Run <code>npm run bench</code> first, then <code>npm run review</code>.</p>
  </div>`;
});
