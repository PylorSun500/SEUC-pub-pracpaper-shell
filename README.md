# 刷题本

**md题库的公开交互刷题壳**。本仓库只放纯静态练习页。打开后默认进入示例模式；连接私有仓库后，浏览器直接读取其中的 Markdown 题目。题目更新只需改私有仓库文件，不必重新构建公开站点。网页继续从 `main` 的 `docs/` 发布，不使用 Pages 工作流。

构建使用相对路径（`base: './'`），因此可以放在 GitHub Pages 子路径 `/SEUC-pub-pracpaper-shell/` 下。

## 本地开发

```bash
npm install
npm test
npm run build
```

重新构建后，把 `dist/` 里的文件覆盖到 `docs/`，并保留 `docs/.nojekyll`。

## Android 安装包

网页版继续用 `docs/` 发布。Android 包用同一套页面。

需要 JDK 21、Android SDK，以及本机保存的签名文件。

```bash
npm install
npm run build
npx cap sync android
cd android
./gradlew assembleRelease
```