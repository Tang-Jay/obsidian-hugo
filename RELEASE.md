## Hugo Local Links 1.2.1

If Obsidian cannot find Hugo, a setup dialog now links to the [official installation guide](https://gohugo.io/installation/) and opens the plugin settings. If Hugo is already installed, enter its full executable path and save to refresh the map.

- Dismiss the dialog once to keep writing. Automatic retries stay quiet until Hugo is available again.
- Continue opening notes with the last successful map. A failed refresh keeps the saved executable path.
- See the source path and published URL side by side in the [illustrated guide](https://github.com/Tang-Jay/obsidian-hugo/blob/1.2.1/README.md).

Tested on macOS with Obsidian Desktop 1.16.2. All 13 automated tests passed.

### 中文说明

找不到 Hugo 时，可以从弹窗打开安装指南，或直接前往插件设置填写程序路径。连续自动刷新失败只提醒一次，原有路径和网址映射会保留。

[查看中文图解](https://github.com/Tang-Jay/obsidian-hugo/blob/1.2.1/README.zh-CN.md)
