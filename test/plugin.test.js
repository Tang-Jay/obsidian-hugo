"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const csv = "path,title,permalink\ncontent/a.md,Title,https://example.org/a/";
function fixture(execFile) {
  const notices = [], writes = [], modals = [];
  const stubs = {
    Plugin: class {}, PluginSettingTab: class {}, TFile: class {},
    Notice: class { constructor(text) { notices.push(text); } },
    Modal: class {
      constructor() {
        this.titleEl = { setText: title => { this.title = title; } };
        this.contentEl = { createEl() {} };
      }
      open() { modals.push(this); }
      close() { this.closed = true; this.onClose(); }
    },
    Setting: class {
      constructor() { this.controlEl = { createEl() {} }; }
      addButton() {}
    },
    FuzzySuggestModal: class { setPlaceholder() {} open() { modals.push(this); } }
  };
  const mod = {};
  runInNewContext(readFileSync(require.resolve("../src/main"), "utf8"), {
    module: mod, clearTimeout, process, console: { error() {} },
    require: id => {
      if (id === "obsidian") return stubs;
      if (id === "child_process" && execFile) return { execFile };
      return id === "./routes" ? require("../src/routes") : require(id);
    }
  });
  const p = new mod.exports();
  p.app = { vault: { getAbstractFileByPath: path => path === "content/a.md" ? new stubs.TFile() : null } };
  p.hugoPath = "hugo";
  p.root = __dirname;
  p.data = { otherSetting: true };
  p.saveData = async data => writes.push(data);
  if (!execFile) p.listPages = async () => csv;
  return { p, notices, writes, modals };
}

test("unchanged refresh skips disk and repeated clicks share the same run and notice", async () => {
  const { p, notices, writes } = fixture();
  let runs = 0;
  p.listPages = async () => { runs++; return csv; };
  const first = p.refresh(false);
  assert.equal(p.refresh(true), first);
  assert.equal(p.refresh(true), first);
  await first;
  assert.equal(runs, 1);
  assert.equal(notices.length, 1);
  await p.refresh(false);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].otherSetting, true);
  assert.equal(p.refreshing, null);
});

test("wait for edits and a changed executable before reporting the result", async () => {
  const { p, notices, writes } = fixture();
  const paths = [];
  p.listPages = async path => { paths.push(path); return path === "hugo" ? "obsolete" : csv; };
  const initial = p.refresh(false);
  p.refresh(false);
  const last = p.refresh(true, "/new/hugo");
  await last;
  assert.equal(initial, last);
  assert.deepEqual(paths, ["hugo", "/new/hugo"]);
  assert.equal(writes.length, 1);
  assert.equal(p.hugoPath, "/new/hugo");
  assert.equal(notices.length, 1);
  assert.equal(p.lastError, null);
});

test("failed execution or persistence retains the usable path and index, throttling repeated warnings", async () => {
  const { p, notices } = fixture();
  await p.refresh();
  const before = p.data;
  p.listPages = async () => { throw new Error("unavailable"); };
  await p.refresh(false, "/bad/hugo");
  await p.refresh(false);
  assert.equal(notices.length, 1);
  await p.refresh(true);
  assert.equal(notices.length, 2);
  p.listPages = async () => csv.replace("/a/", "/b/");
  p.saveData = async () => { throw new Error("disk full"); };
  await p.refresh(true, "/new/hugo");
  assert.equal(p.data, before);
  assert.equal(p.hugoPath, "hugo");
  assert.equal(p.lastError, "disk full");
  assert.equal(p.resolve("/a").path, "content/a.md");
  assert.equal(p.resolve("/b"), null);
});

test("unload during Hugo execution does not save or notify", async () => {
  const { p, notices, writes } = fixture();
  const pending = p.refresh(true);
  p.onunload();
  await pending;
  assert.equal(notices.length + writes.length, 0);
});

function failWith(code) {
  return (file, args, options, done) => {
    queueMicrotask(() => done(Object.assign(new Error("spawn " + file + " " + code), { code }), "", ""));
  };
}

test("missing Hugo prompts once per outage, retains cached routes and recovers", async () => {
  let missing = false;
  const { p, notices, modals, writes } = fixture((...args) => {
    if (missing) return failWith("ENOENT")(...args);
    queueMicrotask(() => args[3](null, csv, ""));
  });
  await p.refresh();
  missing = true;
  await p.refresh(false, "/missing/hugo");
  assert.equal(modals[0].title, "未检测到 Hugo");
  assert.match(p.lastError, /missing\/hugo/);
  modals[0].close();
  await p.refresh(false);
  await p.refresh(false);
  assert.equal(modals.length, 1);
  assert.equal(notices.length, 0);
  assert.equal(p.hugoPath, "hugo");
  assert.equal(p.resolve("/a").path, "content/a.md");
  assert.equal(writes.length, 1);
  await p.refresh(true);
  assert.equal(modals.length, 1);
  assert.match(notices[0], /找不到 Hugo/);
  missing = false;
  await p.refresh();
  assert.equal(p.lastError, null);
  missing = true;
  await p.refresh();
  assert.equal(modals.length, 2);
  missing = false;
  await p.refresh();
  assert.equal(modals[1].closed, true);
});

test("insert without an index shows one setup dialog, unload closes it", async () => {
  const { p, notices, modals } = fixture(failWith("ENOENT"));
  await p.insertLink({ getSelection: () => "", getCursor: () => ({}), listSelections: () => [{}] }, {});
  assert.equal(modals.length, 1);
  assert.equal(notices.length, 0);
  p.onunload();
  assert.equal(modals[0].closed, true);
});

test("permission, project, working directory and cache errors keep the normal error flow", async () => {
  for (const code of ["EACCES", 1, "ENOENT", "save"]) {
    const { p, notices, modals } = fixture(code === "save" ? undefined : failWith(code));
    if (code === "ENOENT") p.root = __dirname + "/missing-vault";
    if (code === "save") p.saveData = async () => { throw Object.assign(new Error("disk error"), { code: "ENOENT" }); };
    await p.refresh();
    assert.equal(modals.length, 0);
    assert.equal(notices.length, 1);
    assert.match(notices[0], /刷新失败/);
    assert.ok(p.lastError);
  }
});

test("insert only after a choice, and reject a changed selection or missing target", async () => {
  const { p, modals } = fixture();
  const changes = [], ctx = { file: {} };
  let selection = "此篇日志";
  const editor = { getSelection: () => selection, getCursor: () => ({ line: 0, ch: 0 }),
    listSelections: () => [{}], replaceSelection: value => changes.push(value) };
  await p.insertLink(editor, ctx);
  assert.equal(changes.length, 0);
  const picker = modals.pop(), page = picker.getItems()[0];
  picker.onChooseItem(page);
  assert.deepEqual(changes, ["[此篇日志](/a/)"]);
  await p.insertLink(editor, ctx);
  selection = "";
  modals.pop().onChooseItem(page);
  await p.insertLink(editor, ctx);
  p.app.vault.getAbstractFileByPath = () => null;
  modals.pop().onChooseItem(page);
  assert.equal(changes.length, 1);
});
