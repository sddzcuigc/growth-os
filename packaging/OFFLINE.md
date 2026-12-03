# 成长 OS · 森林篇 V29

桌面和 APK 版本可以在断网时首次启动。首次运行无需安装 Node.js、Go 或访问 CDN。内置技能库、项目、练习、复盘和 Three.js 都在包内。

| 交付 | 使用 |
| --- | --- |
| macOS DMG | 将「Growth Forest」拖到应用程序后打开。Apple Silicon 与 Intel 通用，系统需 macOS 12 或以上。测试包使用临时签名，未做 Apple 公证。 |
| Windows EXE | 双击启动，保留启动窗口即可继续使用。页面在默认浏览器打开，关闭启动窗口停止服务。64 位，需启用 WebGL 2 的浏览器以显示 3D。 |
| Android APK | Android 8 或以上侧载安装。应用自带资源，使用系统 Android WebView。APK 使用本地测试签名。 |
| HTML5 ZIP | 解压后运行相应的 start 文件。也可以将 forest 目录原样部署到内网 HTTP 服务根目录，由 /forest/ 访问。 |

本机服务默认监听 127.0.0.1:8787。内网共享静态应用时，可以调用启动器并显式传入 `-serve -listen 192.168.1.10:8787`，将 IP 换成服务器实际地址。每台设备有自己的浏览器数据。在设置中导出与导入 JSON 可迁移进度。清除应用或浏览器数据前请备份。现有网页版可以继续使用原账号同步。

3D 森林支持拖动和旋转，系统启用减少动态效果时不会自动运动。WebGL 启动失败时显示内置静态场景，基本功能仍然可用。

## 复现构建

桌面及 HTML5 构建需要 Go 1.25。DMG 在安装 Xcode Command Line Tools 的 macOS 上构建。APK 使用 JDK 17、Android SDK Platform 35、Build Tools 35，配置 `JAVA_HOME`、`ANDROID_JAR`、`ANDROID_BUILD_TOOLS` 后运行 `bash packaging/build.sh android`。签名密钥保存在本地构建目录，不包含在交付包。

输入是 `forest/`。成长课程路径、每日活动和复盘记录复用原来的角色数据与备份结构。新角色可直接选一条四周路线；老角色可以继续原项目，也可打开「成长计划」选新路线。活动、候选和记录流程在本地执行。
