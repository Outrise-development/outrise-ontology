# 品牌与产品管理交互预览

本轮按用户已经确认的结构直接构建前端，供先审阅页面与操作习惯。项目和品牌是同一个基本单位；首版只有**品牌档案**和**产品目录**。管理资料的操作与 AI 优化、自动化、素材制作和发布执行分开。

## 打开

在本目录运行：

```sh
npm run dev:studio
```

访问 http://127.0.0.1:4330/management.html 。入口位于隔离分支 `codex/product-composer-ui`，保留原 `catalog.html`、`studio.html` 及正式工作台入口。这个预览不调用业务 API，不更改 `.local/workspace/`。

## 页面与关系

- 左侧选择项目／品牌。切换后档案、产品线和产品集合一起切换。
- 品牌档案分为基础信息、故事与理念、识别与规范、来源与附件；资料来自已有品牌 MD，没有来源的内容显示缺项。
- 产品目录以列表为默认，支持卡片视图、名称／型号／SKU 搜索、产品线筛选、明确争议和浏览器草稿筛选。
- 进入产品后查看共享规格、原始说明、SKU 差异、图片与附件。关联区可回到品牌或产品线。
- SKU 差异表保持阅读态；单个 SKU 在右侧编辑。区分专属、继承、覆盖，允许的共享字段可创建覆盖或恢复继承。
- 品牌、产品线、SPU、SKU 可以创建浏览器演示草稿；无需手填文档 ID。
- 基础字段和已有可编辑正文各自保存；来源抽屉可以覆盖在编辑器上方，关闭来源后输入仍在。
- 图片使用深色预览。新增附件只是本次页面会话的 object URL，不上传、不持久化。
- 关闭编辑器、切换内容和浏览器后退会处理未保存输入。页面卸载使用浏览器原生离开提示。
- “查看确认范围”只说明将来一次确认的文档范围，不改变资料状态，也不制造确认快照。

URL 使用 `brand/page/product/tab/section/line/sku` 参数。旧 `#entity=<id>` 的品牌、产品线、SPU、SKU 链接继续解析到对应位置。SKU 链接刷新后可以直接恢复侧栏。

## MD 与原型状态

- `management/ui.md` 保存导航、页签、矩阵字段顺序、字段标签和应用文案。
- `src/management/data.js` 在 Vite 开发／构建时读取 `demo/entities/` 与 `examples/inuk/entities/` 的 MD 和本地媒体；不是另造一份 JSON 产品数据库。
- `model.js` 复用 `shared/protocol.js` 的解析、字段继承和保留原文的修改方法。未改正文、未知属性和来源记录保留。
- `helpers.js` 负责路由和浏览器草稿。localStorage 键为 `outrise:management-preview:md:v1`，值是 ID 到完整 MD 字符串的映射。
- 已保存草稿在同浏览器刷新后恢复。导出按钮下载当前 MD。
- 保存检查当前浏览器存储中的基础版本；检测到另一窗口较早已保存的更新时拒绝覆盖，保留编辑输入。localStorage 的读写不是跨窗口原子事务，不能替代正式 API 写锁。
- 无效暂存数据不会被自动删除；界面提示异常并显示初始资料。
- 右上角重置入口清除本预览的浏览器草稿，原始文件不受影响。
- INUK 来源状态保持待核实；CRUISER、WUUL3 的来源争议继续显示。ORBIT 明确为虚构演示资料。

后续连接正式后端时，应替换加载／保存适配层，接入运行时 MD、expectedRevision、规则校验、SSE、确认快照及媒体持久化。当前原型不冒充这些服务，也不引入 Campaign、Listing、自动化或生产工作流入口。当前页签组合是前端演示配置，尚未接通正式模板继承／维护 API；现有系统的相关能力保留在原工作台。

## 设计参考与使用边界

本轮没有取得 Loopo 商业源码授权。用户选择“暂未授权，先按公开设计参考构建”；因此页面是在现有 React／Ant Design 上独立实现，没有导入 Loopo、Reeve、Counter 的受限组件源码、设计 token 或付费素材。

- [Loopo 公开介绍](https://ingotui.com/systems/loopo)、[用户指定的 Figma 页面](https://www.figma.com/community/file/1707021146274870386/loopo-free-dashboard-ui-kit-figma-react-code)：参考浅色业务界面、轻量组件与清晰层次。
- [Reeve](https://iliasconfidency.gumroad.com/l/reeve-workforce-ui)：参考档案、状态与来源分区。
- [Counter](https://craftwork.design/product/counter-e-commerce-admin-dashboard-ui-kit)：参考缩略图产品列表和紧凑筛选工具条。
- [张滚滚模板](https://github.com/zarockfat/zgg-ai-console-templates)：参考 SKU 矩阵、选中反馈和独立数据适配思路；本轮没有复制其模板源文件。

## 验收

```sh
npm test
npm run build
npm run build:studio
```

新增模型／辅助测试覆盖两个品牌的目录隔离、媒体引用、继承与覆盖、恢复继承、只读规则、未知正文保留、草稿基础版本检查、无效存储、旧链接和下载。

浏览器实际检查包含：目录与产品阅读态、品牌切换、来源抽屉保留输入、未保存关闭拦截、浏览器后退拦截、创建产品、SKU 覆盖保存、刷新恢复、恢复继承、演示重置及常用桌面／窄窗口显示。验收草稿已清除，预览保留初始示例。
