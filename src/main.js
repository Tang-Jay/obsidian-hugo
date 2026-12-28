"use strict";

const { Plugin, PluginSettingTab, Setting, Notice, Modal, TFile, MarkdownView, FuzzySuggestModal, addIcon, removeIcon } = require("obsidian");
const { execFile } = require("child_process");
const { existsSync } = require("fs");
const { buildIndex, resolveRoute, formatLink } = require("./routes");

class HugoNotFoundError extends Error {}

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
    this.addCommand({
      id: "insert-link", name: "插入 Hugo 站内链接",
      editorCallback: (editor, ctx) => this.insertLink(editor, ctx)
    });
    addIcon(ribbonIcon, ribbonDrawing);
    this.register(() => removeIcon(ribbonIcon));
    this.addRibbonIcon(ribbonIcon, "Hugo Local Links · 刷新网址映射", refreshMapping);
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

  async insertLink(editor, ctx) {
    const source = ctx.file;
    const selection = editor.getSelection();
    const from = editor.getCursor("from");
    if (/[\r\n]/.test(selection) || editor.listSelections().length !== 1) {
      new Notice("请选择一处单行文字，或将光标放在要插入链接的位置。");
      return;
    }
    if (!this.data.index?.pages) await (this.refreshing || this.refresh(false));
    if (this.stopped) return;
    const pages = (this.data.index?.pages || []).filter((page) => this.resolve(page.href)?.path === page.path);
    if (!pages.length) {
      if (this.missingHugoPath) return this.showHugoHelp();
      new Notice("没有可插入的文章，请检查 Hugo Local Links 设置并刷新网址映射。");
      return;
    }
    const modal = new LinkPicker(this.app, pages, (page) => {
      if (this.stopped) return;
      const cursor = editor.getCursor("from");
      if (source !== ctx.file || editor.listSelections().length !== 1 || cursor.line !== from.line ||
          cursor.ch !== from.ch || editor.getSelection() !== selection) {
        new Notice("原稿或选区已改变，请重新插入链接。");
        return;
      }
      if (this.resolve(page.href)?.path !== page.path) {
        new Notice("文章路径已改变，请刷新网址映射后重试。");
        return;
      }
      editor.replaceSelection(formatLink(page, selection));
    });
    modal.open();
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
        const link = links.find((l) => l.position.start.offset <= offset && offset < l.position.end.offset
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
      new Notice("Hugo Local Links：无法打开对应笔记");
    });
  }

  listPages(hugoPath) {
    return new Promise((resolve, reject) => {
      this.child = execFile(hugoPath, ["list", "all"], {
        cwd: this.root, timeout: 30000, maxBuffer: 16 * 1024 * 1024,
        env: { ...process.env, NO_COLOR: "1" }
      }, (error, stdout, stderr) => {
        this.child = null;
        // ENOENT can also mean that the process working directory disappeared.
        if (error?.code === "ENOENT" && existsSync(this.root)) {
          reject(new HugoNotFoundError(`找不到 Hugo 程序「${hugoPath}」。请安装 Hugo 或检查程序路径。`));
        } else if (error) reject(new Error(stderr.trim() || error.message));
        else resolve(stdout);
      });
    });
  }

  showHugoHelp() {
    if (this.stopped || this.hugoHelp) return;
    const modal = new Modal(this.app);
    this.hugoHelp = modal;
    modal.onClose = () => { this.hugoHelp = null; };
    modal.titleEl.setText("未检测到 Hugo");
    const el = modal.contentEl;
    el.createEl("p", { text: "Hugo Local Links 需要 Hugo 才能建立网页地址与本地笔记的映射。" });
    el.createEl("p", { text: "尚未安装？点击「安装 Hugo」查看官方安装指南。" });
    el.createEl("p", { text: "已经安装？在插件设置中填写 Hugo 可执行文件的完整路径，再点「保存并刷新」。" });
    el.createEl("p", { cls: "setting-item-description", text: "当前程序路径为 " + this.missingHugoPath });
    const actions = new Setting(el);
    actions.controlEl.createEl("a", {
      text: "安装 Hugo", href: "https://gohugo.io/installation/", cls: "external-link",
      attr: { target: "_blank", rel: "noopener noreferrer" }
    });
    actions.addButton((button) => button.setButtonText("打开插件设置").setCta().onClick(() => {
      modal.close();
      const settings = this.app.setting;
      if (!settings?.open || !settings.openTabById) {
        new Notice("请前往「设置 → Hugo Local Links」填写 Hugo 程序路径。");
        return;
      }
      if (!settings.isOpen) settings.open();
      settings.openTabById(this.manifest.id);
    }));
    modal.open();
  }

  refresh(notify = false, requestedPath) {
    if (this.stopped) return Promise.resolve();
    const pendingEdit = this.timer != null;
    clearTimeout(this.timer);
    this.timer = null;
    this.notifyRefresh ||= notify;
    if (requestedPath) this.nextPath = requestedPath;
    if (this.refreshing) {
      // Share manual clicks. Edits during a run need one more pass before resolving.
      this.refreshAgain ||= !notify || pendingEdit || this.nextPath !== this.runningPath;
      return this.refreshing;
    }
    this.nextPath ||= this.hugoPath;
    this.refreshing = this.runRefresh();
    return this.refreshing;
  }

  async runRefresh() {
    const previousError = this.lastError;
    const previouslyMissing = this.missingHugoPath;
    try {
      do {
        this.refreshAgain = false;
        const hugoPath = this.runningPath = this.nextPath;
        try {
          const csv = await this.listPages(hugoPath);
          if (this.stopped || this.refreshAgain) continue;
          const index = buildIndex(csv);
          const { updatedAt, ...previous } = this.data.index || {};
          if (hugoPath !== this.data.hugoPath || JSON.stringify(previous) !== JSON.stringify(index)) {
            index.updatedAt = new Date().toISOString();
            const next = { ...this.data, hugoPath, index };
            await this.saveData(next);
            if (this.stopped) return;
            this.data = next;
            this.hugoPath = hugoPath;
            this.routes = new Map(index.routes);
            this.origins = new Set(index.origins);
          }
          this.lastChecked = new Date();
          this.lastError = null;
          this.missingHugoPath = null;
        } catch (error) {
          if (this.stopped) return;
          this.lastError = error.message || String(error);
          this.missingHugoPath = error instanceof HugoNotFoundError ? hugoPath : null;
          if (!this.missingHugoPath && !this.refreshAgain && (this.notifyRefresh || previousError !== this.lastError)) {
            console.error("[hugo-local-links] 映射更新失败", error);
          }
        }
      } while (this.refreshAgain && !this.stopped);
      if (this.stopped) return;
      if (this.missingHugoPath) {
        if (!previouslyMissing) this.showHugoHelp();
        else if (this.notifyRefresh && !this.hugoHelp) new Notice(this.lastError, 8000);
        return;
      }
      this.hugoHelp?.close();
      if (this.lastError) {
        if (this.notifyRefresh || previousError !== this.lastError) {
          new Notice("Hugo Local Links：刷新失败，已保留原设置和映射。请在插件设置中查看原因。", 8000);
        }
      } else if (this.notifyRefresh) {
        const count = this.data.index.conflicts.length;
        const detail = count ? `，跳过 ${count} 个重复网址（详见插件设置）` : "";
        new Notice(`Hugo Local Links：已核对 ${this.routes.size} 个网址${detail}`);
      }
    } finally {
      this.nextPath = this.runningPath = this.refreshing = null;
      this.notifyRefresh = false;
    }
  }

  onunload() {
    this.stopped = true;
    this.hugoHelp?.close();
    clearTimeout(this.timer);
    this.child?.kill();
  }
};

class LinkPicker extends FuzzySuggestModal {
  constructor(app, pages, insert) {
    super(app);
    this.pages = pages;
    this.insert = insert;
    this.setPlaceholder("搜索文章标题、网址或原稿文件名");
  }
  getItems() { return this.pages; }
  getItemText(page) { return [page.title, page.href, page.path].join(" "); }
  renderSuggestion({ item }, el) {
    el.createDiv({ text: (item.draft ? "〔草稿〕" : "") + item.title });
    el.createDiv({ cls: "suggestion-note", text: item.href + " · " + item.path });
  }
  onChooseItem(page) { this.insert(page); }
}

class HugoSettings extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const p = this.plugin, el = this.containerEl;
    el.empty();
    el.createEl("p", { text: "在命令面板中搜索「插入 Hugo 站内链接」。选中文本后插入可保留链接文字。阅读时直接点击，编辑时按住 Cmd 或 Ctrl 点击即可打开原稿。" });
    let path = p.hugoPath;
    let input;
    new Setting(el).setName("Hugo 程序路径").setDesc("填入可执行文件路径，点击「保存并刷新」。成功后才会保存新路径。")
      .addText((text) => {
        input = text;
        text.setValue(path).onChange((value) => { path = value.trim() || "hugo"; });
      });
    new Setting(el).setName("网址映射").setDesc(`已索引 ${p.routes.size} 个网址。启动或修改文章、网站配置后自动刷新。`)
      .addButton((button) => button.setButtonText("保存并刷新").onClick(async () => {
        button.setDisabled(true).setButtonText("正在检查…");
        input.setDisabled(true);
        await p.refresh(true, path);
        if (!p.stopped) this.display();
      }));
    if (p.lastChecked) el.createEl("p", { text: "最近核对时间为 " + p.lastChecked.toLocaleString() });
    else if (p.data.index?.updatedAt) el.createEl("p", { text: "上次保存映射的时间为 " + new Date(p.data.index.updatedAt).toLocaleString() });
    const conflicts = p.data.index?.conflicts || [];
    if (conflicts.length) {
      el.createEl("p", { text: "多篇笔记共用以下网址，已跳过本地跳转：" });
      const list = el.createEl("ul");
      for (const url of conflicts) list.createEl("li", { text: url });
    }
    if (p.lastError) el.createEl("p", { text: "更新失败：" + p.lastError });
    el.createEl("p", { text: "悬停预览、反向链接及无源笔记的分类页暂不支持。本地能打开的文章可能还没有发布。" });
  }
}
