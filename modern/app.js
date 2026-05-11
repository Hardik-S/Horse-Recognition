const LABELS = [
  { id: "arabian", name: "Arabian" },
  { id: "mustang", name: "Mustang" },
  { id: "unicorn", name: "Unicorn" },
  { id: "other", name: "Other" },
];

const SAMPLE_DATASET = {
  arabian: [
    "https://cdn.example.com/horses/arabi_headshot.jpg",
    "https://media.example.net/arabian/stable_park_walk.png",
    "https://media.barnshare.org/stable/arabian_pose_01.jpg",
  ],
  mustang: [
    "https://assets.example.org/western/mustang_portrait.webp",
    "https://openimagery.test/media/mustangs/range_ride_2.jpeg",
    "https://photo-lab.local/mustang/hardground-shot.jpg",
  ],
  unicorn: [
    "https://fantasybucket.test/images/rainbow_unicorn.png",
    "https://cdn.example.com/pony/unicorn-profile.svg",
    "https://media.demo.io/illustrations/foal_unicorn.png",
  ],
};

const STORAGE_KEY = "legacy_rebuild_horse_recognition_session_v1";

const mode = document.getElementById("mode");
const inputUrls = document.getElementById("inputUrls");
const classifyBtn = document.getElementById("classifyBtn");
const resetBtn = document.getElementById("resetBtn");
const sampleBtn = document.getElementById("sampleBtn");
const statusNode = document.getElementById("status");
const datasetTotal = document.getElementById("datasetTotal");
const datasetModeLabel = document.getElementById("datasetModeLabel");
const bucketSummary = document.getElementById("bucketSummary");
const topClass = document.getElementById("topClass");
const avgConfidence = document.getElementById("avgConfidence");
const itemCount = document.getElementById("itemCount");
const conflicts = document.getElementById("conflicts");
const runPanel = document.getElementById("runPanel");
const resultsBody = document.getElementById("resultsBody");
const confusionBars = document.getElementById("confusionBars");
const exportBtn = document.getElementById("exportBtn");
const restoreBtn = document.getElementById("restoreBtn");

const fileInputs = {
  arabian: document.getElementById("arabianFile"),
  mustang: document.getElementById("mustangFile"),
  unicorn: document.getElementById("unicornFile"),
};

let buckets = {
  arabian: [...SAMPLE_DATASET.arabian],
  mustang: [...SAMPLE_DATASET.mustang],
  unicorn: [...SAMPLE_DATASET.unicorn],
};

let runs = [];

function hashToNormalized(input) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 0xffffffff;
}

function scoreClass(url, label, index) {
  const hash = hashToNormalized(url + label + index);
  const lower = url.toLowerCase();
  let score = hash * 0.45;
  if (label === "arabian" && /(arab|arabian|desert|dune)/.test(lower)) score += 0.34;
  if (label === "mustang" && /(mustang|western|must|pony)/.test(lower)) score += 0.31;
  if (label === "unicorn" && /(unicorn|pegasus|magic|rainbow)/.test(lower)) score += 0.34;
  if (label === "other" && /(gif|svg|pdf|doc)/.test(lower)) score -= 0.22;
  return Math.min(1, Math.max(0, score));
}

function currentReferenceMode() {
  const total = buckets.arabian.length + buckets.mustang.length + buckets.unicorn.length;
  datasetTotal.textContent = String(total);
  datasetModeLabel.textContent = mode.value === "samples" ? "Samples + custom overlay" : "Custom only";
  return mode.value === "samples" ? "sample+custom" : "custom-only";
}

function collectUrls() {
  return inputUrls.value.split(/\r?\n/).map((u) => u.trim()).filter(Boolean);
}

function classify(url, idx) {
  const candidates = LABELS.map((label) => ({ ...label, score: scoreClass(url, label.id, idx) }));
  const ordered = candidates.sort((a, b) => b.score - a.score);
  const [best, second] = ordered;
  return {
    source: url,
    top: best,
    alt: ordered[1],
    labels: ordered,
    conflict: Math.abs(best.score - second.score) < 0.08,
    confidence: best.score,
  };
}

function persist() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ input: inputUrls.value, mode: mode.value, buckets, runs })
  );
}

function restore() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  const parsed = JSON.parse(raw);
  inputUrls.value = parsed.input || "";
  mode.value = parsed.mode || "samples";
  if (parsed.buckets) buckets = parsed.buckets;
  runs = parsed.runs || [];
}

function updateSummary(rows) {
  if (!rows.length) {
    topClass.textContent = "-";
    avgConfidence.textContent = "-";
    itemCount.textContent = "0";
    conflicts.textContent = "0";
    confusionBars.innerHTML = "";
    return;
  }

  const byLabel = LABELS.reduce((acc, l) => ({ ...acc, [l.name]: 0 }), {});
  rows.forEach((r) => byLabel[r.top.name]++);
  const sorted = Object.entries(byLabel).sort((a, b) => b[1] - a[1]);
  const total = rows.length;

  topClass.textContent = `${sorted[0][0]} (${sorted[0][1]})`;
  avgConfidence.textContent = `${Math.round(rows.reduce((sum, r) => sum + r.confidence, 0) / total * 1000) / 10}%`;
  itemCount.textContent = String(rows.length);
  conflicts.textContent = String(rows.filter((r) => r.conflict).length);

  confusionBars.innerHTML = "";
  Object.entries(byLabel).forEach(([label, count]) => {
    const pct = Math.round((count / total) * 100);
    const line = document.createElement("div");
    line.className = "bar";
    line.innerHTML = `<div>${label}</div><span class="bar-fill" style="width:${pct}%"></span><div>${count} (${pct}%)</div>`;
    confusionBars.appendChild(line);
  });
}

function renderRows(rows) {
  resultsBody.innerHTML = "";
  rows.forEach((row, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>${row.source}</td>
      <td><strong>${row.top.name}</strong></td>
      <td>${Math.round(row.confidence * 1000) / 10}%</td>
      <td>${row.labels.slice(0, 2).map((x) => `${x.name}: ${Math.round(x.score * 1000) / 10}%`).join(" / ")}</td>
      <td>${row.conflict ? "close tie" : "clear lead"}</td>
    `;
    resultsBody.appendChild(tr);
  });
}

function renderRuns() {
  runPanel.innerHTML = "";
  runs.slice(-6).forEach((run) => {
    const item = document.createElement("div");
    item.className = "log-item";
    item.textContent = `${run.createdAt} • ${run.results.length} rows • ${run.mode}`;
    runPanel.appendChild(item);
  });
}

function pushRun(rows, modeName) {
  runs.push({ id: Date.now().toString(), createdAt: new Date().toLocaleTimeString(), mode: modeName, results: rows });
  if (runs.length > 20) runs = runs.slice(-20);
  persist();
  renderRuns();
}

function sampleRows() {
  inputUrls.value = [...SAMPLE_DATASET.arabian, ...SAMPLE_DATASET.mustang, ...SAMPLE_DATASET.unicorn].join("\n");
  statusNode.textContent = "Sample URLs loaded";
}

function parseUpload(ev, bucket) {
  const file = ev.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const parsed = String(reader.result || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    buckets[bucket] = parsed.length ? parsed : SAMPLE_DATASET[bucket];
    statusNode.textContent = `Loaded ${buckets[bucket].length} references for ${bucket}`;
    updateBuckets();
    persist();
  };
  reader.readAsText(file);
}

function run() {
  const modeName = currentReferenceMode();
  let rows = collectUrls();
  if (!rows.length && modeName === "sample+custom") {
    statusNode.textContent = "No input rows. Paste URLs or click load sample batch.";
    return;
  }
  if (modeName === "sample+custom") {
    const refs = [...buckets.arabian, ...buckets.mustang, ...buckets.unicorn].slice(0, 6);
    rows = rows.concat(refs);
  }
  const predictions = rows.map((r, idx) => classify(r, idx)).filter(Boolean);
  renderRows(predictions);
  updateSummary(predictions);
  pushRun(predictions, modeName);
  statusNode.textContent = `Completed ${predictions.length} rows`;
}

function clearRun() {
  inputUrls.value = "";
  resultsBody.innerHTML = "";
  updateSummary([]);
  statusNode.textContent = "Cleared";
}

function exportLast() {
  if (!runs.length) {
    statusNode.textContent = "No run yet";
    return;
  }
  const latest = runs[runs.length - 1];
  const blob = new Blob([JSON.stringify(latest, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `horse-recognition-${Date.now()}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  statusNode.textContent = "Export complete";
}
function updateBuckets() {
  const total = buckets.arabian.length + buckets.mustang.length + buckets.unicorn.length;
  bucketSummary.textContent = `Loaded URL references: Arabian ${buckets.arabian.length} / Mustang ${buckets.mustang.length} / Unicorn ${buckets.unicorn.length} (total ${total})`;
}

classifyBtn.addEventListener("click", run);
resetBtn.addEventListener("click", clearRun);
sampleBtn.addEventListener("click", sampleRows);
exportBtn.addEventListener("click", exportLast);
restoreBtn.addEventListener("click", () => {
  restore();
  updateBuckets();
  updateSummary(runs.length ? runs[runs.length - 1].results : []);
  renderRuns();
  if (runs.length) renderRows(runs[runs.length - 1].results);
  statusNode.textContent = "Session restored";
});
mode.addEventListener("change", currentReferenceMode);

Object.entries(fileInputs).forEach(([bucket, el]) => {
  el.addEventListener("change", (ev) => parseUpload(ev, bucket));
});

currentReferenceMode();
updateBuckets();
restore();
updateSummary([]);
renderRuns();
statusNode.textContent = "Ready with sample datasets.";
