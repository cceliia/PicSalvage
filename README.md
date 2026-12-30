# PicSalvage

直接从安卓相册缓存中找回误删的照片。纯本地离线运行，无需安装、无需联网、不上传任何文件。

🔗 **在线使用**：[点击打开 PicSalvage](https://cceliia.github.io/PicSalvage/)（也可以直接下载本仓库的 `index.html` 在本地浏览器打开）

> ⚠️ **此刻请勿清理手机！**
> 暂停拍照、录像、删图和反复浏览相册，不要一键清理或清除相册数据，避免残留缓存被覆盖。

## 三步上手

1. **导出缓存文件**
   强烈建议使用 **MT 管理器** 找到手机里的相册缓存文件或文件夹，复制到手机「下载」目录或电脑上（Android 11 及以上系统可能限制直接访问 `Android/data` 目录）。
2. **导入扫描**
   打开网页，选择或直接拖入缓存文件/文件夹（小米、Redmi 可直接选 `full_size` 或整个 `gallery_disk_cache` 目录）。不确定怎么用可先点页面上的「试用示例」体验。
3. **筛选并保存**
   点击缩略图查看大图，支持按月份筛选、只看高清、自动隐藏重复图片。勾选后单张直接下载，多张自动打包成 ZIP（原样提取，不压缩画质）。

## 常见安卓缓存路径（仅供参考）

网页教程内支持一键复制搜索关键词，以下为常见机型的参考路径：

| 品牌 / 系统 | 参考路径 | 说明 |
| :--- | :--- | :--- |
| **小米 / Redmi / POCO**<br>（MIUI / HyperOS） | `Android/data/com.miui.gallery/files/gallery_disk_cache/full_size/` | 单图独立 `.0` 文件，直接选整个文件夹批量扫描 |
| **OPPO / 一加**<br>（ColorOS） | `Android/data/com.coloros.gallery3d/files/blob cache/`<br>`Android/data/com.coloros.gallery3d/cache/` | 多图合并缓存，重点选 `screennailcache`、`imgcache` 等数据文件（`.0` / `.1`） |
| **华为 / 荣耀** | `Android/data/com.huawei.photos/files/thumbdb/photoshare.db`<br>`.photoShare/` | 数据库或缩略图目录，可直接尝试扫描 |
| **三星 / 通用安卓** | `Android/data/com.sec.android.gallery3d/cache/`<br>`Pictures/.thumbnails/` | 旧版多图缓存或系统通用缩略图目录 |

更多机型、系统版本与访问条件见：[安卓相册缓存路径速查](./cache-paths.md)

## 特性说明

- **支持格式**：JPEG（含部分 Ultra HDR 增益图配对）、PNG、WebP、GIF。
- **隐私安全**：纯静态网页，无后端、无统计脚本，所有解析均在本地完成。
- **大批量优化**：支持直接扫描数千张缓存文件，自动跳过索引与无效文件，支持按修改月份筛选和大文件自动分包导出。
- **恢复范围**：仅提取缓存中尚存的完整预览图，具体能找回多少取决于手机缓存残留情况。

<details>
<summary>技术原理与细节</summary>

- 使用专用 Web Worker 按 4 MiB 窗口分块扫描并按需扩展，大文件不卡顿页面；单次最多 50,000 张，单图上限 64 MiB / 1 亿像素。
- JPEG 按段解析以跳过 EXIF 内嵌缩略图；支持识别连续双图封装的 Ultra HDR（通过 XMP 与 MPF 联合配对增益图）；按完整字节去重，导出保留原字节与元数据，不重编码。
- 缩略图按需解码并自动释放内存；超高像素图片（移动端 2,000 万 / 桌面端 4,000 万像素以上）跳过预览以防爆内存，仍可正常导出。
- 「高清」指长边至少 1440 像素；ZIP 导出超过 180 MiB 自动分包。

</details>

## 部署与开发

**部署到 GitHub Pages**
无需构建环境或后端。Fork 本仓库后，进入 `Settings → Pages`，选择分支和根目录保存即可访问。

**本地离线运行**
直接下载根目录的 `index.html`，使用新版 Chrome、Edge 等浏览器打开即可（部分手机自带文件预览器不支持脚本，请用浏览器打开）。

**修改源码**
项目使用原生 HTML / CSS / JavaScript / SVG，无第三方依赖，成品已打包为单文件 `index.html`。
- 源码位于 `src/` 目录（页面与样式 `page.html` / `styles.css`，交互与预览 `app.js` / `thumbs.js`，核心识别引擎 `engine.js`，打包导出 `export.js` / `pack.js`）。
- 修改后运行以下命令重新生成根目录的 `index.html`（仅需 Python 标准库）：

```bash
python src/build.py