# Hugo Local Links

Click a Hugo permalink in Obsidian to open the Markdown file behind it. Suppose your travel journal links to `/trips/chengdu/`, but the source is `content/travel/weekend.md`. If Hugo lists them as the same page, clicking the link opens that file. The published article keeps its original URL.

[Download the latest release](https://github.com/Tang-Jay/obsidian-hugo/releases/latest) · [Read in Simplified Chinese](README.zh-CN.md)

<table width="100%">
  <thead>
    <tr>
      <th width="33.33%" align="center">Overview</th>
      <th width="33.33%" align="center">Before</th>
      <th width="33.33%" align="center">After</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td width="33.33%" align="center" valign="top"><a href="assets/obsidian-hugo-cover.png"><img src="assets/obsidian-hugo-cover.png" width="100%" alt="The source note, the link in Obsidian and the published page side by side"></a></td>
      <td width="33.33%" align="center" valign="top"><a href="assets/obsidian-hugo-compare.png"><img src="assets/obsidian-hugo-compare.png" width="100%" alt="The published URL /cn/2022/06/17/glimpse/ differs from the source path content/cn/2022-06-17-glimpse.md"></a></td>
      <td width="33.33%" align="center" valign="top"><a href="assets/obsidian-hugo-enabled.png"><img src="assets/obsidian-hugo-enabled.png" width="100%" alt="The same permalink opens the Markdown source in Obsidian and the published article in a browser"></a></td>
    </tr>
  </tbody>
</table>

The illustrations use the former name **obsidian-hugo**. Find the plugin in the community directory as [Hugo Local Links](https://community.obsidian.md/plugins/hugo-local-links).

## Installation

1. Install Hugo and open your **Hugo project root** as a vault in Obsidian Desktop 1.5.0 or later. Run `hugo list all` from that directory. For an article you want to open, check that the same row contains its permalink and a Markdown path under `content/`.
2. In the vault, create `.obsidian/plugins/hugo-local-links/`. Download [main.js](https://github.com/Tang-Jay/obsidian-hugo/releases/latest/download/main.js) and [manifest.json](https://github.com/Tang-Jay/obsidian-hugo/releases/latest/download/manifest.json) into that folder. Keep this folder name when upgrading from **obsidian-hugo**.
3. Reload Obsidian and enable **Hugo Local Links** under **Settings → Community plugins**. The plugin builds its first URL map on startup. Its settings and notices are in Chinese.

To update an existing installation, replace the same two files and reload the plugin. Keep `data.json` to retain your Hugo executable path and cached map.

## Open a linked article

| Where you are | What to do |
| --- | --- |
| Reading view | Click the article link to open its source. |
| Live Preview | Hold Command on macOS or Ctrl on Windows/Linux and click the link to open its source in a new tab. |
| Either view, with a mouse | Middle-click the link to open its source in a new tab. |

Both root-relative paths and full URLs on your Hugo site work. Opening a link leaves your Markdown unchanged. The plugin never publishes the site.

## Insert a link

In version 1.2.0 or later, place the cursor in your article or select a single line of link text. Open the command palette, search for `Hugo Local Links` and choose the insert command in the editor. Search by title, URL or source filename. Check the URL under the title and press Enter, or press Escape to cancel.

For example, choosing *Weekend in Chengdu* inserts `[Weekend in Chengdu](/trips/chengdu/)`. Select *last weekend* first to use those words as the label instead. Undo works as usual. Drafts are marked and conflicting URLs are omitted. Check publication status separately.

## Refresh the map

<img src="assets/ribbon.svg" width="28" alt="Folded note with a chain link">

Click this icon in the left ribbon to refresh immediately. The notice shows how many URLs were indexed. The map also refreshes when the plugin starts and after Obsidian detects changes to articles or Hugo configuration. In the plugin settings you can see the most recent refresh time and any conflicting URLs.

## If a link does not open

- **Hugo cannot be found.** In 1.2.1, the setup dialog links to the [Hugo installation guide](https://gohugo.io/installation/) and the plugin settings. If Hugo is already installed, enter the full path to the executable and save to refresh. Repeated automatic refreshes keep using your last successful map without reopening the dialog.
- **Refresh fails.** Run `hugo list all` from the vault root. If it succeeds in your terminal, enter the full path to the Hugo executable in the plugin’s path field and press the button below it. Version 1.2.0 saves the path after a successful refresh. If the refresh fails, the previous path and map remain available.
- **Only one URL fails.** Find that permalink in the command output and confirm its source file exists in the vault. If two files share the URL, give them distinct permalinks and refresh. The plugin lists those conflicts in its settings and skips them until resolved.
- **A link points to an image, an external site, or a generated category page.** Local navigation applies to URLs with a matching Markdown source under `content/`. Other links keep their usual behavior.

## Local access and privacy

Use this desktop plugin only in a trusted Hugo project. It runs the configured Hugo executable on your computer with `hugo list all` in the vault root. Hugo may read project files and use its own configuration, modules and caches outside the vault. Projects that rely on remote modules may require network access through Hugo.

The plugin stores the executable path, local file paths, titles, draft flags and URLs in its local `data.json`. It makes no network requests of its own, sends no analytics and requires no account or payment. Only choosing an article in the insert command edits your note.

Released under the [MIT license](LICENSE).

## Development

With Node.js 22 and npm, run `npm ci`, `npm test` and `npm run build`. To test the build, copy the generated `main.js` and the repository’s `manifest.json` into the folder in [Installation](#installation), then reload the plugin.
