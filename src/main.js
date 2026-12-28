"use strict";

const { Plugin, PluginSettingTab, Setting, Notice, TFile, MarkdownView, addIcon, removeIcon } = require("obsidian");
const { execFile } = require("child_process");
const { existsSync } = require("fs");
const { buildIndex, resolveRoute } = require("./routes");

const ribbonIcon = "hugo-local-links-note";
const ribbonDrawing = `
  <g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M28 85H16a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6h34l20 20v6M50 9v19h19"/>
    <path d="m64 55 8-8a12 12 0 0 1 17 17l-9 9M66 82l-8 8a12 12 0 0 1-17-17l9-9M55 78l20-20"/>
  </g>`;

module.exports = class HugoLocalLinks extends Plugin {
  async onload() {
    this.stopped = false;
    this.root = this.app.vault.adapter.getBasePath();
    this.data = (await this.loadData()) || {};
    this.routes = new Map(this.data.index?.routes || []);
    this.origins = new Set(this.data.index?.origins || []);
    this.hugoPath = this.data.hugoPath || ["/usr/local/bin/hugo", "/opt/homebrew/bin/hugo"].find(existsSync) || "hugo";
    const refreshMapping = () => this.refresh(true);
    this.addCommand({ id: "refresh", name: "刷新网址映射", callback: refreshMapping });
    addIcon(ribbonIcon, ribbonDrawing);
    this.register(() => removeIcon(ribbonIcon));
    this.addRibbonIcon(ribbonIcon, "obsidian-hugo · 刷新网址映射", refreshMapping);
    this.addSettingTab(new HugoSettings(this.app, this));

    // Covers editor Ctrl/Cmd-click and Obsidian's internal open-link commands.
    const workspace = this.app.workspace;
    const original = workspace.openLinkText;
    const plugin = this;
    function wrapped(link, sourcePath, newLeaf, openViewState) {
      const target = !plugin.stopped && plugin.resolve(link);
      if (target) return original.call(this, plugin.localLink(target), sourcePath, newLeaf, openViewState);
      return original.call(this, link, sourcePath, newLeaf, openViewState);
    }
    workspace.openLinkText = wrapped;
    this.register(() => {
      if (workspace.openLinkText === wrapped) workspace.openLinkText = original;
    });

    // Capture rendered anchors before Obsidian opens them as external URLs.
    const documents = new WeakSet();
    const attach = (doc) => {
      if (documents.has(doc)) return;
      documents.add(doc);
      for (const event of ["click", "auxclick"]) {
        this.registerDomEvent(doc, event, (ev) => this.handleClick(ev), true);
      }
    };
    workspace.onLayoutReady(() => {
      if (this.stopped) return;
      attach(document);
      workspace.iterateAllLeaves((leaf) => attach(leaf.view.containerEl.ownerDocument));
      this.refresh(false);
    });
    this.registerEvent(workspace.on("window-open", (_win, win) => attach(win.document)));

    const schedule = (file, oldPath) => {
      const relevant = (p) => p && (p === "content" || p.startsWith("content/") || /^(config|hugo)\.(yaml|yml|toml|json)$/.test(p) || p.startsWith("config/"));
      if (!relevant(file.path) && !relevant(oldPath)) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.refresh(false), 2500);
    };
    for (const event of ["create", "modify", "delete", "rename"]) {
      this.registerEvent(this.app.vault.on(event, schedule));
    }
  }

  resolve(link) {
    const target = resolveRoute(link, this.routes, this.origins);
    return target && this.app.vault.getAbstractFileByPath(target.path) instanceof TFile ? target : null;
  }

  localLink(target) {
    // Translate common Hugo heading slugs to Obsidian heading text when possible.
    if (!target.fragment) return target.path;
    const file = this.app.vault.getAbstractFileByPath(target.path);
    const headings = this.app.metadataCache.getFileCache(file)?.headings || [];
    const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "").replace(/\s/g, "-");
    const heading = headings.find((h) => h.heading === target.fragment || slug(h.heading) === target.fragment);
    return target.path + "#" + (heading?.heading || target.fragment);
  }

  handleClick(ev) {
    if (ev.defaultPrevented || (ev.type === "click" && ev.button !== 0) || (ev.type === "auxclick" && ev.button !== 1)) return;
    const element = ev.target?.closest?.("a[data-href], a[href], .cm-link, .cm-hmd-internal-link, .cm-url");
    if (!element) return;
    // Preserve normal text editing: live preview uses Cmd/Ctrl-click.
    if (element.closest(".markdown-source-view") && !ev.metaKey && !ev.ctrlKey && ev.button !== 1) return;
    let target = this.resolve(element.getAttribute("data-href")) || this.resolve(element.getAttribute("href"));
    if (!target && element.closest(".cm-editor")) {
      // Live preview renders Markdown links as spans. Match their source position
      // against Obsidian's parsed links instead of guessing from the display text.
      this.app.workspace.iterateAllLeaves((leaf) => {
        const view = leaf.view;
        if (!(view instanceof MarkdownView) || !view.containerEl.contains(element)) return;
        const cm = view.editor?.cm;
        if (!cm) return;
        const offset = cm.posAtDOM(element);
        const links = this.app.metadataCache.getFileCache(view.file)?.links || [];
        const link = links.find((l) => l.position.start.offset <= offset && offset <= l.position.end.offset
          && cm.state.sliceDoc(l.position.start.offset, l.position.end.offset) === l.original);
        if (link) target = this.resolve(link.link);
      });
    }
    if (!target) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const newLeaf = ev.button === 1 || ev.metaKey || ev.ctrlKey;
    const source = this.app.workspace.getActiveViewOfType(MarkdownView)?.file?.path || "";
    this.app.workspace.openLinkText(this.localLink(target), source, newLeaf).catch((error) => {
      console.error("[hugo-local-links] 打开失败", error);
      new Notice("obsidian-hugo：无法打开对应笔记");
    });
  }

  async refresh(notify) {
    if (this.stopped) return;
    if (this.refreshing) {
      this.refreshAgain = true;
      this.notifyAgain = this.notifyAgain || notify;
      return this.refreshing;
    }
    this.refreshing = (async () => {
      try {
        const csv = await new Promise((resolve, reject) => {
          this.child = execFile(this.hugoPath, ["list", "all"], {
            cwd: this.root, timeout: 30000, maxBuffer: 16 * 1024 * 1024,
            env: { ...process.env, NO_COLOR: "1" }
          }, (error, stdout, stderr) => {
            this.child = null;
            if (error) reject(new Error(stderr.trim() || error.message));
            else resolve(stdout);
          });
        });
        if (this.stopped) return;
        const index = buildIndex(csv);
        this.routes = new Map(index.routes);
        this.origins = new Set(index.origins);
        this.data = { hugoPath: this.hugoPath, index };
        await this.saveData(this.data);
        this.lastError = null;
        if (notify && !this.stopped) {
          const detail = index.conflicts.length ? `，跳过 ${index.conflicts.length} 个重复网址（详见插件设置）` : "";
          new Notice(`obsidian-hugo：已更新 ${this.routes.size} 个网址${detail}`);
        }
      } catch (error) {
        if (this.stopped) return;
        this.lastError = error.message;
        console.error("[hugo-local-links] 映射更新失败", error);
        new Notice("obsidian-hugo：映射更新失败，保留上次结果。请在插件设置中检查 Hugo 路径。", 8000);
      }
    })();
    try { await this.refreshing; }
    finally {
      this.refreshing = null;
      if (this.refreshAgain && !this.stopped) {
        const again = this.notifyAgain;
        this.refreshAgain = this.notifyAgain = false;
        return this.refresh(again);
      }
    }
  }

  onunload() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.child?.kill();
  }
};

class HugoSettings extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const p = this.plugin, el = this.containerEl;
    el.empty();
    el.createEl("p", { text: "在阅读视图点击 Hugo 链接可打开本地笔记；编辑时使用 Cmd/Ctrl + 点击。支持站内路径和本站完整网址。" });
    new Setting(el).setName("Hugo 程序路径").setDesc("此电脑上的 Hugo 可执行文件；使用 list all 获取网址，不发布网站。")
      .addText((text) => text.setValue(p.hugoPath).onChange(async (value) => {
        p.hugoPath = value.trim() || "hugo";
        p.data.hugoPath = p.hugoPath;
        await p.saveData(p.data);
      }));
    new Setting(el).setName("网址映射").setDesc(`已索引 ${p.routes.size} 个网址。启动、修改文章或网站配置后自动刷新。`)
      .addButton((button) => button.setButtonText("立即刷新").onClick(async () => {
        button.setDisabled(true);
        await p.refresh(true);
        this.display();
      }));
    if (p.data.index?.updatedAt) el.createEl("p", { text: "最近更新：" + new Date(p.data.index.updatedAt).toLocaleString() });
    const conflicts = p.data.index?.conflicts || [];
    if (conflicts.length) {
      el.createEl("p", { text: "多篇笔记共用以下网址，已跳过本地跳转：" });
      const list = el.createEl("ul");
      for (const url of conflicts) list.createEl("li", { text: url });
    }
    if (p.lastError) el.createEl("p", { text: "更新失败：" + p.lastError });
    el.createEl("p", { text: "插件只处理本地打开操作。悬停预览、反向链接及无源笔记的分类页面不在支持范围内。" });
  }
}
