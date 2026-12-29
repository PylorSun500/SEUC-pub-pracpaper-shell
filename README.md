# 刷题本

**md题库的公开交互刷题壳**的静态页。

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