# 本地打包与目录约定

## SDK 版本

最低兼容、编译和目标 SDK 均为 `26.0.0`，工程模型版本也为 `26.0.0`。
应用仅面向支持 API `26.0.0` 及以上版本的设备。
构建使用配套的 DevEco Studio 26.0.0 Release 和 HarmonyOS SDK 26.0.0。
本机若仅安装 26.0.1 Beta1 套件，需另外安装或指定 26.0.0 Release 套件，不能用 Beta 产物代替正式发布包。

在项目根目录执行`python scripts/package_release.py`。需要Git、Python及DevEco Studio；SDK及Node使用DevEco安装目录，支持`DEVECO_STUDIO_HOME`或`DEVECO_STUDIO_PATH`覆盖默认安装位置。

## 签名和输出

签名材料集中在Git忽略目录`sign_tools/`：`MuNetRelease.p12`、`MuNetRelease.cer`、`MuNetRelease.p7b`、`signing-config.json`和配套`material/`。配置中的`storeFile`、`certpath`和`profile`使用相对于该目录的文件名；脚本在构建时解析为当前项目下的路径，不绑定开发者桌面位置。

每次打包在`sign_tools/`内创建新的构建副本，使用当前源码，完成或失败后自动清理。`oh_modules`通过目录联接共享，清理副本只移除联接，不删除真实依赖。已删除的源码不会从旧副本带入下一次构建。

正式APP、HAP及`release-manifest.json`输出到`dist/`；SDK验签日志及提取的证书／Profile保存在`sign_tools/verification/`。这些目录不进入Git。默认打包无需仓库外的签名副本或其他项目的脚本。

显式指定`--project <路径>`仍可打包其他已配置签名的副本；`--skip-build`仅可与此参数一起使用。默认流程始终从当前源码重新构建。

## 开发设备

可用 `node scripts/test_regressions.cjs` 在本机运行 Ping 统计与解析、设备名称保留、历史导出完整写入及失败清理的回归用例。
测试复用 DevEco SDK 内置 TypeScript，并模拟平台接口，不会访问设备或真实历史数据库；不能代替真机验证。
支持 `DEVECO_STUDIO_HOME` 或 `DEVECO_STUDIO_PATH` 指定 DevEco 安装目录。

`node scripts/test_scan_lifecycle.cjs` 覆盖 DNS 失败、取消后计数、旧进度回调隔离、mDNS 解析与停止超时、CIDR 校验和清空操作的顺序及回滚。

原生核心测试位于 `entry/src/main/cpp/tests/scan_core_test.cpp`，直接复用生产实现。
可在 Linux/WSL 下用 g++ 编译运行；将 `SDK_NATIVE_INCLUDE` 指向 SDK 的 `openharmony/native/sysroot/usr/include`：

```sh
mkdir -p artifacts
g++ -std=c++17 -O2 -ffunction-sections -fdata-sections -pthread -Wl,--gc-sections \
  -idirafter "$SDK_NATIVE_INCLUDE" entry/src/main/cpp/tests/scan_core_test.cpp -o artifacts/scan_core_test
./artifacts/scan_core_test
```

测试只使用本机回环地址，通过填满测试监听端口的连接队列构造等待连接，验证取消无需等待完整超时；不向局域网发起探测。

设备调试包和ohosTest包使用本项目DevEco调试签名，按连接设备配置Profile。正式app_gallery发布Profile不用于替代设备调试Profile。
