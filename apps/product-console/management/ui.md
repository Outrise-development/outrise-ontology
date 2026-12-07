---
format: outrise/1
id: ui_management_preview
kind: ui
defaultBrand: brand_inuk
navigation:
  - { id: profile, label: 品牌档案 }
  - { id: catalog, label: 产品目录 }
profileSections:
  - { id: basic, label: 基础信息 }
  - { id: story, label: 故事与理念 }
  - { id: identity, label: 识别与规范 }
  - { id: sources, label: 来源与附件 }
productSections:
  - { id: facts, label: 产品资料 }
  - { id: skus, label: SKU 差异 }
  - { id: media, label: 图片与附件 }
matrixFields: [color, sku_code, volume, weight, dimensions]
text:
  title: Outrise · 品牌与产品管理
  wordmark: outrise
  workspace: 管理工作台
  brand: 项目 / 品牌
  switchBrand: 切换项目或品牌
  management: 信息管理
  lines: 产品线
  allProducts: 全部产品
  profile: 品牌档案
  catalog: 产品目录
  catalogSubtitle: 在一处维护产品资料，清楚看见每一个差异。
  profileSubtitle: 从基本信息到已有资料，建立共同的品牌认知。
  preview: 交互预览
  previewHint: 修改仅以 MD 草稿暂存在当前浏览器，不写入原工作区。
  draft: 浏览器草稿
  sourceFixture: 来源资料
  saveDraft: 保存草稿
  saved: 已保存浏览器草稿
  saveSku: 保存当前 SKU
  savedHint: 当前浏览器可恢复此草稿，原始来源资料未修改。
  storageError: 浏览器未能保存草稿，请先导出当前 MD。
  loadError: 暂存草稿无法完整读取，已保留本地数据并显示初始资料。可导出后重置。
  conflict: 此资料已有较新浏览器草稿。当前输入已保留，请导出输入后重新打开。
  externalChange: 另一窗口更新了浏览器草稿；当前编辑保留，保存时会检查版本。
  reset: 重置演示草稿
  resetTitle: 清除当前浏览器的演示修改？
  resetHint: 恢复仓库中的初始资料；不会影响原工作区。未导出的浏览器草稿将被清除。
  resetDone: 已恢复初始资料
  download: 导出 MD
  downloaded: 已导出当前 MD
  exportInput: 导出当前输入
  about: 预览说明
  aboutTitle: 先审阅页面，再连接业务
  aboutBody: 本轮包含项目／品牌档案与产品目录。切换品牌、检索产品、查看 SKU 差异、侧栏编辑与恢复继承均可试用。资料来自已有 INUK 与虚构 ORBIT 示例；修改仅暂存为浏览器 MD 草稿。图片上传仅在本次页面会话预览。人工确认、正式文件写入和自动化流程尚未接入。
  aboutDesign: 参考 Loopo、Reeve、Counter 的公开设计，以及张滚滚模板的目录和 SKU 交互，使用现有 React 组件独立实现。
  search: 搜索产品名称、型号或 SKU
  searchLabel: 搜索当前品牌产品
  lineFilter: 筛选产品线
  allLines: 所有产品线
  all: 全部
  withIssues: 有待核实事项
  withDrafts: 有浏览器草稿
  tableView: 列表视图
  gridView: 卡片视图
  newProduct: 新建产品
  newLine: 新建产品线
  newBrand: 新建项目 / 品牌
  newSku: 新增 SKU
  create: 创建草稿
  createHint: 创建为当前浏览器的演示档案，确认页面交互后再接入正式存储。
  name: 名称
  namePlaceholder: 输入名称
  parentLine: 所属产品线
  parentProduct: 所属产品
  required: 请填写必填项
  invalidFields: 字段格式不正确，请检查数值、单位和必填内容
  editFailed: 暂不能保存这项修改，请检查字段规则
  product: 产品
  productName: 产品 / 型号
  specifications: 关键规格
  line: 产品线
  variants: SKU
  status: 资料状态
  action: 操作
  openProduct: 查看产品
  productsUnit: 款产品
  skusUnit: 个 SKU
  assetsUnit: 份图片与附件
  resultCount: 当前显示
  emptyProducts: 还没有产品
  emptyProductsHint: 在当前品牌下建立产品线，然后添加第一款产品。
  noResults: 没有找到符合条件的产品
  noResultsHint: 尝试其他关键词，或清除筛选。
  clearFilters: 清除筛选
  unverified: 待核实
  issueStatus: 来源有争议
  fictional: 虚构演示资料
  unverifiedHint: 资料来自已有来源；不等同于系统中的人工确认。
  missing: 未提供
  yes: 是
  no: 否
  noImage: 暂无图片
  edit: 编辑本节
  editBasic: 编辑基本信息
  editLine: 编辑产品线
  editSku: 编辑 SKU
  cancel: 取消
  close: 关闭
  done: 完成
  save: 保存
  backCatalog: 返回产品目录
  source: 来源与版本
  seeSource: 查看来源
  sourceDescription: 来源记录供追溯，浏览器演示不会产生正式确认快照。
  sourceLink: 打开原始资料
  sourceVersion: 来源版本
  sourceDate: 资料日期
  sourceEmpty: 尚未记录外部来源
  sourceFile: 来源文件
  advanced: 高级信息 / 原始 MD
  rawMd: 原始 Markdown
  documentId: 文档 ID
  fields: 基础字段
  description: 简介
  brandName: 品牌名称
  brandProfile: 当前品牌档案
  story: 已有品牌故事与理念
  storyHint: 保留原始表述与来源，逐节查看和编辑。
  storyEmpty: 尚未录入品牌故事
  notesEmpty: 尚未录入补充说明
  identity: 品牌识别资料
  identityHint: 已有标志、视觉资料与规范附件统一关联到品牌。
  identityEmpty: 暂无品牌识别资料
  identityMissing: 完整的字体、色彩与使用规范尚未录入。
  relatedLines: 所属产品线
  lineDescription: 产品线说明
  noLines: 尚未建立产品线
  viewLine: 查看产品线
  details: 产品资料
  sharedFacts: 共享规格
  sharedHint: 此处维护 SPU 的共同事实；没有覆盖值的 SKU 持续继承。
  skuHint: 比较颜色与规格，点击任意 SKU 在右侧编辑。
  skuEmpty: 暂无 SKU
  skuEmptyHint: 先录入一个实际变体，再比较它与共享规格的差异。
  compare: 差异比较
  sharedColumn: SPU 共享值
  inherited: 继承自产品
  own: SKU 专属
  override: SKU 覆盖
  createOverride: 创建覆盖
  restoreInheritance: 恢复继承
  restoreHint: 保存后移除这个 SKU 的覆盖值，重新使用所属产品的值。
  readonlyShared: 共享字段在产品中维护
  currentProduct: 所属产品
  pending: 尚未保存
  leaveTitle: 还有未保存的输入
  leaveHint: 离开会丢弃当前编辑器的输入，已保存的浏览器草稿不受影响。
  keepEditing: 继续编辑
  discard: 放弃输入
  editorHint: 每次只保存当前档案，相关资料通过引用关联。
  skuEditorHint: 专属属性仅属于这个 SKU。共享属性可查看来源，允许时可创建覆盖。
  blockEditor: 编辑说明
  mdHint: 支持 Markdown；保存只更新当前内容块。
  editMode: 编辑
  readMode: 预览
  clearValue: 清除字段值
  quantityValue: 数值
  quantityUnit: 单位
  arrayHint: 每行一项
  attachments: 图片与附件
  attachHint: 浏览已有资料；新增文件仅在本次页面会话预览。
  upload: 添加预览文件
  sessionOnly: 本次会话
  uploadDone: 已加入本次会话预览，刷新后不保留
  uploadUnsupported: 此格式可作为附件预览记录，暂不能直接展示内容
  previewMedia: 查看媒体
  file: 附件
  removePreview: 移除会话文件
  noAttachments: 暂无图片与附件
  mediaInfo: 文件信息
  mediaName: 文件名称
  mediaOrigin: 关联来源
  downloadFile: 打开文件
  issues: 已记录的待核实事项
  issuesHint: 保留来源中的争议，普通编辑不会自动解除。
  noIssues: 暂无明确记录的争议
  noIssuesHint: 不代表资料已完成核实。
  related: 关联信息
  relationHint: 品牌 → 产品线 → 产品 → SKU
  blockReadonly: 原始内容只读保留
  confirmPreview: 查看确认范围
  confirmTitle: 确认范围预览
  confirmHint: 正式接入后将只确认当前文档，并记录来源版本。本次原型不创建确认快照，也不改变资料核实状态。
  currentDocument: 当前文档
  affectedSkus: 继承此产品的 SKU
  closePreview: 返回资料
  countSuffix: 项
  footerNote: 一份资料，清楚的关联。
fieldLabels:
  brand: 品牌
  model: 型号
  material: 主体材质
  weight: 重量
  volume: 容量
  dimensions: 尺寸
  water_resistant: 防泼水
  features: 产品特性
  sku_code: SKU 编码
  color: 颜色
  description: 简介
---
