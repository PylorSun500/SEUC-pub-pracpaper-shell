# 刷题本

**公开空壳，私有题库。** 本仓库只放纯静态练习页，不含真实考题。打开后默认进入示例模式；连接私有仓库 `PylorSun500/SEUC-Computer-Science` 后，浏览器直接读取其中的 Markdown 题目。题目更新只需改私有仓库文件，不必重新构建公开站点，也不需要 CI。

构建使用相对路径（`base: './'`），因此可以放在 GitHub Pages 子路径 `/SEUC-pub-pracpaper-shell/` 下。

## 打开 GitHub Pages

1. 把本目录内容推到公开仓库 `PylorSun500/SEUC-pub-pracpaper-shell` 的 `main` 分支。
2. 打开仓库 **Settings → Pages**。
3. **Build and deployment** 选择 **Deploy from a branch**。
4. Branch 选 `main`，目录选 `/docs`，保存。

`docs/` 已包含刚构建好的静态文件和空的 `.nojekyll`，Pages 会直接发布这些文件。站点地址形如：

`https://pylorsun500.github.io/SEUC-pub-pracpaper-shell/`

## 创建只读 Token

1. 打开 GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens**。
2. 新建 token，Repository access 只选 `PylorSun500/SEUC-Computer-Science`。
3. 权限只勾选 **Contents: Read-only**。
4. 生成后，在刷题本 **设置** 中粘贴。Token 只保存在本机浏览器，请求只发往 `api.github.com`。

默认同步位置：

- Owner / Repo：`PylorSun500/SEUC-Computer-Science`
- Branch：`main`
- 路径：`-1x计算机学科错题/markdown`

## 本地开发

```bash
npm install
npm test
npm run build
```

重新构建后，把 `dist/` 里的文件覆盖到 `docs/`，并保留 `docs/.nojekyll`。
