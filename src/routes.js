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
  const rows = parseCSV(csv.replace(/^\uFEFF/, ""));
  const header = rows.shift() || [];
  const pathCol = header.indexOf("path"), urlCol = header.indexOf("permalink");
  const titleCol = header.indexOf("title"), draftCol = header.indexOf("draft");
  if (pathCol < 0 || urlCol < 0) throw new Error("Hugo 输出缺少 path 或 permalink 列");
  const pages = new Map(), origins = new Set(), conflicts = new Set();
  for (const row of rows) {
    const file = row[pathCol]?.replace(/\\/g, "/");
    if (!file || !file.startsWith("content/") || !/\.md$/i.test(file) ||
        file.split("/").some((part) => !part || part === "." || part === "..")) continue;
    const url = new URL(row[urlCol]);
    if (!/^https?:$/.test(url.protocol) || url.pathname.startsWith("//")) continue;
    origins.add(url.origin);
    const key = routeKey(url.pathname);
    if (pages.has(key) && pages.get(key).path !== file) conflicts.add(key);
    // Keep Hugo's original escaping and trailing slash for insertion, not the lookup key.
    const title = row[titleCol]?.replace(/\s+/g, " ").trim() || file.split("/").pop().slice(0, -3);
    pages.set(key, { path: file, title, href: url.pathname + url.search + url.hash, draft: row[draftCol] === "true" });
  }
  if (!pages.size) throw new Error("没有找到可映射的 Markdown 页面");
  for (const key of conflicts) pages.delete(key);
  const routes = [...pages].map(([key, page]) => [key, page.path]);
  return { routes, pages: [...pages.values()], origins: [...origins], conflicts: [...conflicts] };
}

function resolveRoute(raw, routes, origins) {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  // URL() treats backslashes as slashes and strips embedded tabs/newlines.
  if (/[\\\t\r\n]/.test(value)) return null;
  let url;
  try {
    if (/^https?:\/\//i.test(value)) {
      url = new URL(value);
      if (url.username || url.password || !origins.has(url.origin)) return null;
    } else if (value.startsWith("/") && !value.startsWith("//")) {
      url = new URL(value, "https://local.invalid");
    } else return null;
  } catch { return null; }
  const path = routes.get(routeKey(url.pathname));
  return path ? { path, fragment: decode(url.hash.slice(1)) } : null;
}

function formatLink(page, selection = "") {
  const label = (selection || page.title).replace(/[\\[\]]/g, "\\$&");
  const href = page.href.replace(/\(/g, "%28").replace(/\)/g, "%29");
  return "[" + label + "](" + href + ")";
}

module.exports = { parseCSV, buildIndex, resolveRoute, formatLink };
