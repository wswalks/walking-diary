import fs from "node:fs";
import path from "node:path";

const INPUT_PATH = process.argv[2] || "Thursday Walks Spreadsheet.csv";
const OUTPUT_PATH = process.argv[3] || "walks.js";

const MONTHS = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      if (row.some((v) => v.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((v) => v.trim() !== "")) rows.push(row);
  }
  return rows;
}

function norm(h) {
  return String(h || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function pick(rec, keys) {
  for (const k of keys) {
    if (rec[k] !== undefined && String(rec[k]).trim() !== "") {
      return String(rec[k]).trim();
    }
  }
  return "";
}

function formatDate(raw) {
  const s = raw.replace(/^"+|"+$/g, "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  const monMatch = s.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),\s*(\d{4})$/);
  if (monMatch) {
    const m = MONTHS[monMatch[1].slice(0, 3).toLowerCase()];
    if (m) return `${monMatch[3]}-${m}-${monMatch[2].padStart(2, "0")}`;
  }

  const ukMatch = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (ukMatch) {
    return `${ukMatch[3]}-${ukMatch[2].padStart(2, "0")}-${ukMatch[1].padStart(2, "0")}`;
  }
  return s;
}

function formatDecimalHours(raw) {
  const n = Number.parseFloat(raw);
  if (Number.isNaN(n)) return raw;
  let totalMins = Math.round(n * 60);
  const h = Math.floor(totalMins / 60);
  totalMins %= 60;
  return `${h}h ${String(totalMins).padStart(2, "0")}m`;
}

function toNum(raw, asInt = false) {
  const cleaned = String(raw || "").replace(/,/g, "").trim();
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return 0;
  return asInt ? Math.round(n) : Math.round(n * 100) / 100;
}

function formatWalkFile(rawNo) {
  const s = rawNo.trim();
  if (s.includes(".")) {
    const [whole, frac] = s.split(".", 2);
    return `walks/walk-${String(Number.parseInt(whole, 10) || 0).padStart(3, "0")}-${frac}.html`;
  }
  return `walks/walk-${String(Number.parseInt(s, 10) || 0).padStart(3, "0")}.html`;
}

function formatWalkTitle(rawNo, rawTitle) {
  const num = rawNo.trim();
  const title = String(rawTitle || "").trim();
  if (!title) return `Walk ${num}`;
  const prefix = `Walk ${num} - `;
  return title.toLowerCase().startsWith(prefix.toLowerCase())
    ? title
    : `${prefix}${title}`;
}

function escapeJs(str) {
  return String(str)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, " ");
}

const raw = fs.readFileSync(INPUT_PATH, "utf8").replace(/^\uFEFF/, "");
const [headerRow, ...rows] = parseCsv(raw);
const headers = headerRow.map(norm);

const entries = [];
for (const cells of rows) {
  const rec = {};
  headers.forEach((h, i) => {
    rec[h] = cells[i] ?? "";
  });

  const noRaw = pick(rec, ["no", "walkno", "number"]);
  if (!/^\d+(\.\d+)?$/.test(noRaw)) continue;

  const rawTitle = pick(rec, ["walk", "name", "walkdescription"]);

  const walk = {
    date: formatDate(pick(rec, ["date"])),
    title: formatWalkTitle(noRaw, rawTitle),
    place: pick(rec, ["area", "place"]),
    distance: toNum(pick(rec, ["miles", "distance"])),
    time: formatDecimalHours(pick(rec, ["time", "timedecimal"])),
    ascent: toNum(pick(rec, ["asc", "ascent"]), true),
    descent: toNum(pick(rec, ["dsc", "descent"]), true),
    rating: toNum(pick(rec, ["rating"]), true),
    ratingText: pick(rec, ["difficulty", "ratingdescription"]),
    file: formatWalkFile(noRaw),
  };

  entries.push(
    `  { date:"${escapeJs(walk.date)}", title:"${escapeJs(walk.title)}", place:"${escapeJs(walk.place)}", ` +
      `distance:${walk.distance}, time:"${escapeJs(walk.time)}", ascent:${walk.ascent}, descent:${walk.descent}, ` +
      `rating:${walk.rating}, ratingText:"${escapeJs(walk.ratingText)}", file:"${escapeJs(walk.file)}" }`
  );
}

fs.mkdirSync(path.dirname(path.resolve(OUTPUT_PATH)), { recursive: true });
fs.writeFileSync(OUTPUT_PATH, `const WALKS = [\n${entries.join(",\n")}\n];\n`, "utf8");
console.log(`Wrote ${entries.length} walks to ${OUTPUT_PATH}`);
