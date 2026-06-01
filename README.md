# valentine-face

一个可直接静态部署的互动表白页面（纯 HTML/CSS/JS）：

- 黄色圆脸笑脸 SVG（带渐变）
- 文案：**六一儿童节，你要给我买旺仔牛奶吗**
- 绿色「接受」按钮 + 红色「拒绝」按钮
- 「拒绝」按钮会逃跑/躲避（PC 端鼠标靠近就躲；移动端点击会随机移动）

## 本地运行

直接双击打开 `index.html`，或用任意静态服务器：

```bash
# Python 3
python -m http.server 5173
```

然后浏览器打开：`http://localhost:5173`

## 修改文案

- 主标题：`index.html` 里 `data-question` 或 `#question`
- “爱你哟~❤️”：`#subtitle`

## 部署到 GitHub Pages

1. 进入仓库 Settings → Pages
2. Build and deployment 选择：Deploy from a branch
3. Branch 选择：`main` / `(root)`
4. 保存后等待部署完成即可访问。
