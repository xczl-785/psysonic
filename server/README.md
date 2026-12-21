# 本机音乐服务器（Windows x64）

在原生本地曲库功能实现前，用 Navidrome 给 Psysonic 提供本机音乐。服务仅监听 127.0.0.1，不注册系统服务。启动和停止 Psysonic 不会控制它。

1. 双击同目录的 `Start-Server.cmd`，保留窗口。首次启动需要联网，从 [Navidrome 官方发布页](https://github.com/navidrome/navidrome/releases/tag/v0.65.0) 下载 0.65.0 便携版并校验 SHA-256。后续使用本地程序。
2. 打开 [本机管理页](http://127.0.0.1:4533)。空数据库首次使用时创建管理员，已有数据库继续用原账号。
3. 把音乐复制到 `server/music/`，在管理页发起扫描。确认能看到歌曲后，在 Psysonic 中填写 `http://127.0.0.1:4533` 和同一账号，连接并播放。
4. 在服务窗口按 Ctrl+C 停止。端口占用时检查是否已有实例运行。

## 本地数据

- `music/` 保存原始音乐，`data/` 保存账号、曲库索引和缓存，`bin/` 保存程序及其许可证。Git 不同步这些目录。换电脑时先停服，再自行备份或迁移 music 和 data。
- **不要在此工作区执行会清除忽略文件的 git clean -fdx。** 删除工作区前先备份音乐和数据库。
- 此目录使用独立的 [Navidrome](https://github.com/navidrome/navidrome/blob/v0.65.0/LICENSE) 进程。更新时同时核对版本、发布包和可执行文件的 SHA-256。校验失败时不要绕过检查。
- 只下载和核验、不启动服务，可在仓库根目录运行 `powershell.exe -NoProfile -ExecutionPolicy Bypass -File server/start.ps1 -PrepareOnly`。
