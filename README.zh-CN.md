# 从站内链接打开本地原稿

读者点击《初遇本站架构》的链接，打开网页。你在笔记库里点击**同一个链接**，打开原稿。

[从插件市场安装](https://community.obsidian.md/plugins/hugo-local-links) · [下载最新版本](https://github.com/Tang-Jay/obsidian-hugo/releases/latest) · [查看英文版](README.md)

<table width="100%">
  <thead>
    <tr>
      <th width="33.33%" align="center">同一篇文章</th>
      <th width="33.33%" align="center">两种地址</th>
      <th width="33.33%" align="center">一个链接</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td width="33.33%" align="center" valign="top"><a href="assets/obsidian-hugo-cover.png"><img src="assets/obsidian-hugo-cover.png" width="100%" alt="《初遇本站架构》的原稿、正文链接和发布网页"></a></td>
      <td width="33.33%" align="center" valign="top"><a href="assets/obsidian-hugo-compare.png"><img src="assets/obsidian-hugo-compare.png" width="100%" alt="启用前，网页地址和本地原稿路径不同"></a></td>
      <td width="33.33%" align="center" valign="top"><a href="assets/obsidian-hugo-enabled.png"><img src="assets/obsidian-hugo-enabled.png" width="100%" alt="启用后，笔记里的网页链接可以直接打开《初遇本站架构》的原稿"></a></td>
    </tr>
  </tbody>
</table>

**启用前**，网页地址和本地路径写法不同。**启用后**，正文只需写网页地址，原稿不用改名或移动。

*点击图片可放大。图中沿用旧名，[查看当前插件名](manifest.json)。*

## 安装与更新

1. [安装建站程序](https://gohugo.io/installation/)，将**网站项目根目录**作为笔记库打开。插件需要桌面版笔记应用 1.5.0 或更高版本。
2. 在根目录运行[页面列表命令](README.md#installation)，确认同一行能看到文章的网址和原稿路径。
3. 从[社区插件市场](https://community.obsidian.md/plugins/hugo-local-links)安装并启用插件。首次启用时，插件会自动建立网址映射。

### 手动安装与更新

在笔记库中创建[插件目录](README.md#manual-installation-and-updates)，将[插件主程序](https://github.com/Tang-Jay/obsidian-hugo/releases/latest/download/main.js)和[插件清单](https://github.com/Tang-Jay/obsidian-hugo/releases/latest/download/manifest.json)放入该目录。重新载入笔记应用，在「设置 → 第三方插件」中启用插件。

更新时，只需替换这两个文件并重新加载插件。保留原目录名和设置文件，就能沿用程序路径和网址映射。

## 打开文章

| 当前视图 | 操作 |
| --- | --- |
| 阅读视图 | 直接点击文章链接，打开本地原稿。 |
| 实时预览 | 苹果电脑按住 ⌘ 键，其他桌面系统按住控制键，再点击链接，在新标签页打开原稿。 |
| 两种视图 | 使用鼠标时，也可以用中键点击链接，在新标签页打开原稿。 |

以斜杠开头的站内路径和本站完整网址都能跳转。打开链接时，插件只在本机查找原稿，不改写正文，也不发布网站。

## 插入站内链接

从 1.2.0 版起，可以按标题搜索文章并插入站内链接。

1. 把光标放在要插入链接的位置，或在同一行内选中要用作链接的文字。
2. 打开命令面板，搜索「站内链接」，选择插入命令。输入文章标题、网址或原稿文件名。
3. 核对标题下方的网址，按回车插入，按退出键取消。插入后可以撤销。

例如，先选中「此篇日志」，再选择《初遇本站架构》，读者看到的链接文字就是「此篇日志」。如果没有选中文字，链接会显示「初遇本站架构」。

列表会标出草稿，跳过有冲突的网址。能找到本地原稿，并不代表文章已经发布。

## 刷新网址映射

<img src="assets/ribbon.svg" width="28" alt="右下方带链环的折角笔记">

点击左侧栏的这个图标，提示会显示本次更新了多少个网址。启动插件时，以及笔记应用检测到文章或网站配置有变化时，也会自动刷新。在插件设置中可以查看最近更新时间和重复的网址。

## 链接打不开时

- **提示未检测到建站程序。** 从 1.2.1 版起，弹窗提供[官方安装指南](https://gohugo.io/installation/)和「打开插件设置」入口。如果已经安装，填写可执行文件的完整路径，再点「保存并刷新」。连续自动刷新失败时只弹出一次，已有映射仍可使用。
- **提示映射更新失败。** 先在笔记库根目录运行[页面列表命令](README.md#installation)。如果终端能列出文章，在插件设置顶部填入建站程序的完整路径，再点「保存并刷新」。从 1.2.0 版起，刷新成功后才会保存新路径。刷新失败时仍可使用原路径和上一次成功建立的映射。
- **只有某篇文章打不开。** 在页面列表中查找它的网址，确认对应原稿仍在库里。如果设置中把它列为重复网址，给两篇文章分别设置唯一的网址，再刷新。
- **点到图片、外部网站或自动生成的分类页。** 只有能对应到内容目录下笔记原稿的网址才会打开本地文件。其他链接沿用原来的打开方式。

## 本地访问与隐私

请只在可信的网站项目中启用。插件会在笔记库根目录运行电脑上安装的建站程序，读取网站页面清单。建站程序可能访问库外的配置、模块和缓存，依赖远程模块的项目可能由建站程序联网下载依赖。

插件把程序路径、原稿路径、标题、草稿标记和网址保存在本地设置文件中。插件本身不联网，不发送使用统计，无需账号或付费。只有在插入命令中确认选择文章时才会编辑笔记。

[查看开源许可证](LICENSE)

## 开发

从源码构建后，将生成的主程序和仓库里的插件清单放入安装目录，再重载插件即可测试。[查看构建环境与命令](README.md#development)
