# 刷题本

**md题库的公开交互刷题壳**。本仓库只放纯静态练习页。打开后默认进入示例模式；连接私有仓库后，浏览器直接读取其中的 Markdown 题目。题目更新只需改私有仓库文件，不必重新构建公开站点，也不需要 CI。

构建使用相对路径（`base: './'`），因此可以放在 GitHub Pages 子路径 `/SEUC-pub-pracpaper-shell/` 下。

## 本地开发

```bash
npm install
npm test
npm run build
```

重新构建后，把 `dist/` 里的文件覆盖到 `docs/`，并保留 `docs/.nojekyll`。
