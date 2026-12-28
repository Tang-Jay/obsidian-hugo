# Hugo Local Links

[Read in Simplified Chinese](README.zh-CN.md)

Open a published Hugo link in Obsidian and jump to the Markdown note behind it. Your article keeps the same URL when you publish it.

## Installation

1. Install Hugo and open the Hugo project root as an Obsidian desktop vault. The plugin expects Markdown sources under `content/`. Run `hugo list all` in the project root to check that Hugo can list your pages.
2. Download `main.js` and `manifest.json` from the [latest release](https://github.com/Tang-Jay/hugo-local-links/releases/latest). Place both files in `.obsidian/plugins/hugo-local-links/` inside this vault.
3. Reload Obsidian and enable the plugin under **Community plugins**. It requires Obsidian 1.5.0 or later. If the map fails to refresh, enter the full path to your Hugo executable in the plugin settings. The plugin interface is in Chinese.

## Open a link

Click a site link in Reading view, or Cmd-click (macOS) or Ctrl-click (Windows/Linux) in Live Preview. Root-relative paths and full URLs from the Hugo site both work. A URL must map to a Markdown source file in this vault. Duplicate URLs are skipped and listed in the plugin settings.

<img src="assets/ribbon.svg" width="28" alt="Note with chain links">

Click the note-and-chain icon in the left ribbon to refresh immediately. A notice shows how many URLs were indexed. The map also refreshes at startup and after edits under the content directory. The plugin runs Hugo locally and caches the map in its settings. If Hugo fails, the previous map stays available.

## Development

With Node.js 22 and npm installed, run `npm ci`, then `npm run build`. The output file bundles the route parser. To test in Obsidian, use the two files listed in [Installation](#installation).
