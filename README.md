# Hugo Local Links

Click a Hugo link in Obsidian to edit the original Markdown file. On your site, **the same link** opens the published page.

[Install](https://community.obsidian.md/plugins/hugo-local-links) · [Releases](https://github.com/Tang-Jay/obsidian-hugo/releases/latest) · [Read in Simplified Chinese](README.zh-CN.md)

<table width="100%">
  <thead>
    <tr>
      <th width="33.33%" align="center">One article</th>
      <th width="33.33%" align="center">Two paths</th>
      <th width="33.33%" align="center">One link</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td width="33.33%" align="center" valign="top"><a href="assets/obsidian-hugo-cover.png"><img src="assets/obsidian-hugo-cover.png" width="100%" alt="The source file, the link in the note and the published article side by side"></a></td>
      <td width="33.33%" align="center" valign="top"><a href="assets/obsidian-hugo-compare.png"><img src="assets/obsidian-hugo-compare.png" width="100%" alt="Before enabling the plugin, the Hugo URL and the local Markdown path differ"></a></td>
      <td width="33.33%" align="center" valign="top"><a href="assets/obsidian-hugo-enabled.png"><img src="assets/obsidian-hugo-enabled.png" width="100%" alt="With the plugin, the published URL opens the source note in Obsidian"></a></td>
    </tr>
  </tbody>
</table>

Hugo publishes `content/cn/2022-06-17-glimpse.md` at `/cn/2022/06/17/glimpse/`. The plugin follows that URL back to the file without renaming or moving it.

*Click an image to enlarge it. The illustrations use the plugin’s former name, obsidian-hugo.*

## Installation

1. Install [Hugo](https://gohugo.io/installation/) and open your **Hugo project root** as a vault in Obsidian Desktop 1.5.0 or later.
2. Run `hugo list all` in that directory. Find an article and check that its row includes a permalink and a Markdown path under `content/`.
3. Open [Hugo Local Links](https://community.obsidian.md/plugins/hugo-local-links) in the community directory, then install and enable it. The plugin builds its first URL map automatically. The settings and notices are in Chinese.

### Manual installation and updates

Create `.obsidian/plugins/hugo-local-links/` in your vault and download [main.js](https://github.com/Tang-Jay/obsidian-hugo/releases/latest/download/main.js) and [manifest.json](https://github.com/Tang-Jay/obsidian-hugo/releases/latest/download/manifest.json) into it. Reload Obsidian and enable **Hugo Local Links** in **Settings → Community plugins**.

To update, replace just those two files and reload the plugin. Keep the folder name and `data.json` to preserve your Hugo path and cached map.

## Open a linked article

| Where you are | What to do |
| --- | --- |
| Reading view | Click the article link to open its source. |
| Live Preview | Hold Command on macOS or Ctrl on Windows/Linux and click the link to open its source in a new tab. |
| Either view, with a mouse | Middle-click the link to open its source in a new tab. |

Both root-relative paths and full URLs on your Hugo site work. Opening a link leaves your Markdown unchanged. The plugin never publishes the site.

## Insert a link

Since version 1.2.0, you can find an article by title and insert its Hugo URL directly in the editor.

1. Place the cursor where the link should go, or select text on a single line to use as the label.
2. Open the command palette, search for `Hugo Local Links` and choose the insert command. Search by article title, URL or filename.
3. Check the path below the title. Press Enter to insert the link or Escape to cancel. You can undo the insertion as usual.

For example, select *this article* and choose the page shown in the illustrations. The command inserts `[this article](/cn/2022/06/17/glimpse/)`. With no selection, the article title becomes the label.

The picker marks drafts and omits conflicting URLs. Finding an article locally does not mean it has been published.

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
