## Hugo Local Links 1.2.0

- Search by title, URL or filename to insert a Hugo permalink. Select text first to keep it as the link label.
- See draft markers and source paths before inserting. Conflicting URLs are excluded.
- Reuse concurrent refreshes, skip unchanged cache writes and keep the previous settings and map on failure.
- Handle quoted titles and Windows paths, and leave malformed external links alone.

The plugin now appears as **Hugo Local Links**. Existing installations keep the same ID and settings. To upgrade manually, replace `main.js` and `manifest.json` in `.obsidian/plugins/hugo-local-links/` and reload the plugin. Keep `data.json`.

Requires Obsidian Desktop and a local Hugo executable. Tested on macOS with Obsidian Desktop 1.16.2. [中文使用说明](https://github.com/Tang-Jay/obsidian-hugo/blob/1.2.0/README.zh-CN.md)
