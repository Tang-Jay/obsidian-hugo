"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildIndex, resolveRoute, formatLink } = require("../src/routes");

const header = "path,title,permalink,draft\n";
const site = "https://example.org";
const lookup = (index, href) => resolveRoute(href, new Map(index.routes), new Set(index.origins));

test("Hugo titles, UTF-8 BOM, Windows paths, Chinese URLs and fragments", () => {
  const index = buildIndex("\uFEFF" + header + 'content\\cn\\a.MD,"One, ""two""\r\nthree",https://example.org/中文/,true\r\n');
  const page = index.pages[0];
  assert.equal(page.title, 'One, "two" three');
  assert.equal(page.draft, true);
  assert.equal(page.href, "/%E4%B8%AD%E6%96%87/");
  assert.equal(lookup(index, "/中文").path, "content/cn/a.MD");
  assert.deepEqual(lookup(index, site + page.href + "?v=1#%E6%A0%87%E9%A2%98"),
    { path: page.path, fragment: "标题" });
});

test("preserve Hugo's path, escape delimiters and support custom link text", () => {
  const [page] = buildIndex(header + "content/a.md,第[一]篇,https://example.org/cn/p(1)/,false").pages;
  assert.equal(formatLink(page), String.raw`[第\[一\]篇](/cn/p%281%29/)`);
  assert.equal(formatLink(page, "此篇日志"), "[此篇日志](/cn/p%281%29/)");
  const [home] = buildIndex("path,permalink\ncontent/_index.md,https://example.org/").pages;
  assert.equal(formatLink(home), "[_index](/)");
});

test("never intercept other sites, malformed host prefixes or ordinary vault links", () => {
  const index = buildIndex(header + "content/a.md,A,https://example.org/a/,false");
  for (const value of ["https://example.net/a/", "http://example.org/a/", "//example.net/a/",
    "/\\example.net/a/", "/\n/example.net/a/", "https://u@example.org/a/", "a", "[[a]]", "content/a.md", null]) {
    assert.equal(lookup(index, value), null, value);
  }
  assert.equal(lookup(index, site + "/a").path, "content/a.md");
});

test("omit every conflicting or invalid source from navigation and suggestions", () => {
  const index = buildIndex(header + ["content/a.md,A,https://example.org/a/,false",
    "content/b.md,B,https://example.org/a,false", "content/../bad.md,C,https://example.org/b/,false",
    "static/test.md,D,https://example.org/d/,false", "content/e.md,E,https://example.org/e,false"].join("\n"));
  assert.deepEqual(index.conflicts, ["/a"]);
  assert.deepEqual(index.pages.map(p => p.href), ["/e"]);
  assert.equal(lookup(index, "/a"), null);
  assert.equal(lookup(index, "/e/").path, "content/e.md");
});

test("reject incomplete or unusable Hugo output", () => {
  for (const csv of ["", header, header + 'content/a.md,"oops', "path,title\ncontent/a.md,Title"]) {
    assert.throws(() => buildIndex(csv));
  }
});
