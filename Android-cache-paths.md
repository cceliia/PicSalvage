# PicSalvage · 安卓相册缓存路径速查

**刚误删照片时，先保留能读出的缓存副本。** 暂停拍照、录像、删图和频繁浏览相册，不要清缓存、清相册数据或使用一键清理。只处理自己拥有或获准访问的文件。

以下路径以手机共享内部存储为起点，通常对应 `/storage/emulated/0/`。表中的位置来自已验证样本、特定版本的公开记录或厂商说明，无法覆盖同一品牌的所有机型。相册应用可以独立于系统更新。请优先记录相册包名、应用版本、系统版本和实际文件位置。

## 先判断应该选什么

| 目录特征 | 在 PicSalvage 中的操作 |
|---|---|
| 少量大文件，常见 `imgcache.0`、`screennailcache.0`、同名 `.1` | 选「选择文件」，可同时选 .0 和 .1。单个文件可能含多张预览。索引建议一并保留备份。 |
| 大量长文件名，后缀为 `.0` 或无后缀 | 选「选择文件夹」，批量读取副本。按文件内容判断图片格式。单张已确认 JPEG 的文件也可直接将副本改成 .jpg。 |
| 普通 .jpg、.png 等独立图片 | 直接复制即可。需要归类或去重时也可使用网页。 |
| `.db`、`.idx`、`journal` 等 | 数据库、索引或日志并不等价。PicSalvage 只识别连续的图片字节，不能重建数据库分页或用日志还原已消失的数据。 |

## 优先核对的共享存储目录

| 适用范围 | 路径或文件名 | 结构与证据 |
|---|---|---|
| OPPO · ColorOS 16 | `Android/data/com.coloros.gallery3d/files/blob cache/screennailcache.0` | 本项目验证过的多图文件，含普通 JPEG 和带 HDR 增益图的预览。一加国行与部分 realme 机型若使用相同相册包名可检查，尚未验证是同样布局。 |
| OPPO · 其他版本线索 | `Android/data/com.coloros.gallery3d/cache/` | [OPPO 社区记录](https://community.oppo.com/thread/1817272508571713536)提到从 `imgcache.1` 提取多张图。也可检查 `imgcache.0`、`tilecache` 系列。 |
| 小米、Redmi、POCO | `Android/data/com.miui.gallery/files/gallery_disk_cache/full_size/` | 已验证红米 MIUI 样本为独立 JPEG。另有 [2023 年目录观察](https://www.zhihu.com/en/article/658113329)、[MIUI 14 与早期澎湃 OS 的记录](https://www.xatakandroid.com/tutoriales/libera-espacio-tu-movil-xiaomi-asi-facil-este-trucazo)、[小米 15 Pro · OS2.0.117.0 用户报告](https://web.vip.miui.com/page/info/mio/mio/detail?app_version=dev.20051&fromBoardId=&fromPage=mioPcSearch&fromPathname=mioPcSearch&isTop=0&postId=49563532)。这些记录不能证明所有澎湃 OS 3 版本沿用该布局。 |
| 三星 Gallery3D · 部分旧版 | `Android/data/com.sec.android.gallery3d/cache/` | [Note 4 / Edge，Android 5.1.1](https://cheeky4n6monkey.blogspot.com/2016/07/a-timestamp-seeking-monkey-dives-into.html) 和 [S7、Note5，Android 6.0.1](https://society.kisti.re.kr/sv/SV_svpsbs03V.do?cn1=JAKO201710758143465&method=download#page=2)。查找 `imgcache.0`、`imgcache.1`、`mini`、`micro` 等多图缓存。新版 One UI 未验证。 |
| LG G3 · Android 6.0.1 | `Android/data/com.android.gallery3d/cache/` | [研究表 1](https://society.kisti.re.kr/sv/SV_svpsbs03V.do?cn1=JAKO201710758143465&method=download#page=2)列出 `imgcache`、`imgcache_screen`、`smallimgcache`。仅作旧设备线索。 |
| Huawei · 部分 EMUI 10–12、HarmonyOS 2–4.0、旧 Magic UI | `Android/data/com.huawei.photos/files/thumbdb/photoshare.db` 和 `.photoShare/` | [华为官方说明](https://consumer.huawei.com/cn/support/content/zh-cn00803961/)确认前者是缩略图数据库，后者关联云图库同步。未确认库中是否有可直接读取的完整图片。不能推广到鸿蒙 NEXT 或新荣耀 MagicOS。 |
| 安卓 MediaProvider | `Pictures/.thumbnails/<媒体编号>.jpg` | [Android 开源实现](https://android.googlesource.com/platform/packages/providers/MediaProvider/+/refs/heads/main/src/com/android/providers/media/MediaProvider.java#8237)中有按需生成的独立 JPEG，系统也会清理失效缩略图。不保证删图后仍在。 |

## 应用私有目录与其他品牌

以下仅用于判断已有合法备份的文件结构。**应用私有目录不能在共享存储的 Android/data 下直接照抄。** [Android 11 及以上的文件限制](https://developer.android.com/about/versions/11/privacy/storage)也可能让普通相册缓存无法从文件管理器或网页选择。网页不会改变系统权限。

- [三星后续版本样本](https://cheeky4n6monkey.blogspot.com/2022/01/mike-monkey-dumpster-dive-into-samsung.html)中，相册私有数据区 `com.sec.android.gallery3d/cache/0/` 与 `cache/1/` 是分别存放大小缩略图的文件夹。这里的 0 是目录，不能与旧版的 `imgcache.0` 文件混用。
- [Google Photos 分析工具 ALEAPP](https://github.com/abrignoni/ALEAPP/blob/main/scripts/artifacts/googlePhotos.py)列出了 `com.google.android.apps.photos/cache/glide_cache/` 缓存目录及 `databases/disk_cache` 索引。[特定版本的演示报告](https://static1.squarespace.com/static/574d60aef85082d3b6cb20d2/t/62fcc0fd6fd02c7c0c08ddfc/1660731657824/MOBILedit%2BForensic%2BAndroid%2BDemo%2BReport_ver.9.0.0.23279_NEW.pdf#page=151)记录了独立 JPEG。不要把它当作每台手机都能直接打开的路径。
- 一加不同地区的相册包名有差异。[一加 Ace 3V 样本](https://github.com/shisheng820/oppo-gallery-metadata-repair/blob/main/docs/validation.md)与 [OnePlus 13 OxygenOS 15 样本](https://github.com/localsend/localsend/issues/3574)分别出现 `com.coloros.gallery3d` 与 `com.oneplus.gallery`。包名不能证明缓存结构相同。
- vivo / iQOO、魅族 Flyme、新荣耀 MagicOS 和当前版三星 One UI 未确认可靠的通用缓存子目录。不要把猜测出的包名路径标为已适配。

## 小米批量操作

将 `full_size` **复制**到电脑或手机「下载」文件夹。选择此副本，或直接选择父文件夹 `gallery_disk_cache`。选择父文件夹时只处理其中的 `full_size`，跳过 `small_size`、`remote_data` 和日志。受浏览器限制，部分手机可能只支持多选文件。不要选择整个手机存储。

「缓存月份」按所选文件的最后修改时间筛选，只在有多个月份时出现。复制可能更改时间。目录中出现跨度数月的文件，只能说明文件时间不同，不能证明所有删除照片保留了数月。文件数也不等于可恢复照片数。

