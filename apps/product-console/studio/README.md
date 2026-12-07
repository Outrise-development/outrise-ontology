# 素材制作单页 UI 试作

此试作用于审阅 Outrise 新工作台的视觉与交互方向。它是独立 Vite 入口，不替换现有 Console，也不代表完整改造计划已经实施。

同一独立分支已增加[产品管理 Console Demo](../catalog/README.md)，可打开 <http://127.0.0.1:4330/catalog.html>；两个页面通过左侧导航互通。

## 启动与隔离

在 `apps/product-console` 执行：

```sh
npm install
npm run dev:studio
```

打开 <http://127.0.0.1:4330/studio.html>。构建使用 `npm run build:studio`，预览构建使用 `npm run preview:studio`。现有 `npm run dev`、入口、后端和工作区保持原状；试作只监听本机，使用独立的 `.local/studio-vite-cache` 和 `dist-studio`。

实施分支为 `codex/product-composer-ui`，在独立 Git worktree 中开发。当前机器复用原项目已安装依赖的目录链接，不修改依赖版本或锁文件；新 checkout 可按上面的正常安装方式启动。

## 可审阅的交互

- 浅色业务框架、产品上下文导航、深色媒体预览。
- 左侧模块列表，中间方案画面，右侧内容与依据；窄屏变成纵向布局。
- 编辑标题、辅助文案、制作要求；替换素材、选择支持卖点、查看原始来源。
- 新增已注册模块，选择模块，上下调整顺序和移除模块。首个主视觉固定，不能移动、删除，也不能被其他模块跨越；内容仍可编辑。
- 宽幅／竖幅预览、素材原图查看、素材搜索，以及当前方案交付成品的明确空状态。
- 保存到当前浏览器，刷新后恢复；未保存内容离开页面有浏览器提示；恢复示例及下载独立 MD 草稿。

其他产品分区展示导航方向，暂未开放。排序使用明确的上移／下移按钮，列表上的点阵是顺序提示，不提供自由拖放。制作预览不生成图片，也不表示已确认或已发布。

## 文档与业务来源

`ui.md` 声明本页文案、分区、模块类型和字段标签，`plan.md` 声明初始方案块、稳定 ID、固定位置、素材与卖点选择及正文。`src/studio/parse.js` 复用现有 `shared/protocol.js`，`data.js` 从已有 `examples/inuk` MD 和媒体文件派生 NAVI 产品、策略和素材。没有第二套手写业务 JSON，也没有改动原有事实、素材、确认快照或 `.local` 业务工作区。

本页刻意使用一个明确的 NAVI fixture，尚未接入跨产品路由、通用模板继承维护、服务器 CAS／权限、确认或 Listing 发布。`fixed` 是本页试作交互约束，不是替代服务端权限的安全边界。正式接入时继续使用现有后端协议和统一权限规则。

方案文案是未确认的编排草稿，原始产品资料保持待核实状态。媒体来自已有 INUK 资料包，具体来源和使用说明沿用各 Asset MD；这些品牌素材不是开源素材授权。原始素材与既有成品分开标注，当前方案不会自动把它们当作自己的交付成果。

视觉组织参考 [zgg-ai-console-templates 固定版本 1ad85c8](https://github.com/zarockfat/zgg-ai-console-templates/tree/1ad85c82014cf7d988961bcfe78c72cdc5d65f9e) 的控制台导航、工作区和检查面板模式；用现有 React、Ant Design 重新实现，没有引入该库代码、字体、运行时或新依赖。

## 草稿和导出约定

浏览器仅在 `outrise:studio-preview:strategy_inuk_navi_studio_preview:v1` 保存 MD。页面没有业务 API 请求，不上传图片、不确认事实、不启动 Agent，也不把导出自动导入工作区。导出为 `preview_only: true` 的独立 Strategy 草稿；块 ID、正文、选择、顺序和未知属性保留，生成的 `studio-*` 引用根据当前模块选择重新收集，并包含卖点背后的事实／素材依据。人工维护的其他引用不被覆盖。

属性通过 Markdown directive 字符实体保存，支持引号、多行文案、中文、emoji 和 Windows 路径；保存前检查块边界，不能用正文插入额外业务块。MD 是审阅与后续接入材料，不是平台发布文件。导出后需经既有工作区的校验、候选审核与确认流程。

## 验证记录（2026-12-06）

- `node --test tests/studio-data.test.js`：10 项通过，覆盖真实资料投影、引用、固定块、MD 往返、未知属性、引号／多行／CRLF／emoji 和块注入拒绝。
- `npm run build:studio`、现有 `npm run build`：通过；现有打包体积警告仍存在，此试作没有处理全站拆包。
- 浏览器实测：固定块操作禁用、模块排序、新增和删除、编辑引号与多行文案、保存并刷新恢复、素材替换、来源抽屉保留输入、MD 下载及恢复示例。导出包含实际新素材、块顺序和输入文本。
- 1440、1280 和 760 CSS 像素宽度无整页横向溢出；图片加载正常，检查期间无浏览器 error 日志。窄屏模块列表可单独横向滚动。
- 全量测试首次为 57/58：新 worktree 的 Windows `core.autocrlf=true` 将 `demo/entities/sku-sand.md` 转成 CRLF，既有 gallery 测试硬编码 LF。单独将该未修改 fixture 恢复到 HEAD 的 LF 原始字节后复验；不修改共享协议、测试断言、原仓库或全局 Git 配置。复验 58/58 通过，退出码 0。

完整业务集成、键盘／读屏全面审计和生产性能优化不在这次单页试作的验收范围内。
