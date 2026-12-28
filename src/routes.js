"use strict";

// Hugo emits CSV, including quoted titles with commas and embedded newlines.
function parseCSV(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (c === ',' && !quoted) { row.push(field); field = ""; }
    else if (c === '\n' && !quoted) {
      row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (quoted) throw new Error("Hugo 返回了不完整的 CSV");
  if (field || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  return rows;
}

function decode(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

function routeKey(pathname) {
  return decode(pathname).normalize("NFC").replace(/\/+$/, "") || "/";
}

function buildIndex(csv) {
  const rows = parseCSV(csv);
  const header = rows.shift() || [];
  const pathCol = header.indexOf("path"), urlCol = header.indexOf("permalink");
  if (pathCol < 0 || urlCol < 0) throw new Error("Hugo 输出缺少 path 或 permalink 列");
  const routes = new Map(), origins = new Set(), conflicts = new Set();
  for (const row of rows) {
    const file = row[pathCol];
    if (!file || !file.startsWith("content/") || !file.endsWith(".md") || file.split("/").includes("..")) continue;
    const url = new URL(row[urlCol]);
    origins.add(url.origin);
    const key = routeKey(url.pathname);
    if (routes.has(key) && routes.get(key) !== file) conflicts.add(key);
    routes.set(key, file);
  }
  if (!routes.size) throw new Error("没有找到可映射的 Markdown 页面");
  for (const key of conflicts) routes.delete(key);
  return { routes: [...routes], origins: [...origins], conflicts: [...conflicts], updatedAt: new Date().toISOString() };
}

function resolveRoute(raw, routes, origins) {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  let url;
  try {
    if (/^https?:\/\//i.test(value)) {
      url = new URL(value);
      if (!origins.has(url.origin)) return null;
    } else if (value.startsWith("/") && !value.startsWith("//")) {
      url = new URL(value, "https://local.invalid");
    } else return null;
  } catch { return null; }
  const path = routes.get(routeKey(url.pathname));
  return path ? { path, fragment: decode(url.hash.slice(1)) } : null;
}

module.exports = { parseCSV, buildIndex, resolveRoute };
