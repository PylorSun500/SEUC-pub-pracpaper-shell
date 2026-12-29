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

网页版继续用 `docs/` 发布。Android 包用同一套页面，不改练习功能。

需要 JDK 21、Android SDK，以及本机保存的签名文件。签名库和密码不要提交到这个公开仓库。以后更新必须继续用同一把钥匙，否则无法覆盖安装。

```bash
npm install
npm run build
npx cap sync android
cd android
./gradlew assembleRelease
```

`android/keystore.properties` 只放在构建机器上，内容示例：

```
storeFile=/path/to/seuc-quiz-release.jks
storePassword=...
keyAlias=shuati
keyPassword=...
```

发布更新时：

1. 把 `android/app/build.gradle` 里的 `versionCode` 加 1，并提高 `versionName`。当前发布版本是 `1.0.2`，`versionCode` 为 `3`。
2. 用同一签名文件重新打包。
3. 在 GitHub Releases 新建与 `versionName` 对应的版本，例如 `v1.0.1`，并上传 APK。
4. 应用启动时会读取最新 Release；发现更高版本后可下载并交给系统安装。

Android 安装包也可以由 GitHub Actions 发布。推送 `v` 开头的标签，或手动运行 Android release 工作流。标签去掉 `v` 后必须等于 `versionName`，例如 `v1.0.1` 对应 `1.0.1`。工作流会生成以 `.apk` 结尾的 Release 附件。

签名材料只放在仓库 Secrets 里，不要提交：

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

`ANDROID_KEYSTORE_BASE64` 是现有签名库的 Base64。以后必须继续用同一把钥匙。
