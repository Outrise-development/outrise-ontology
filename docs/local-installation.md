# 本地安装

仓库包含两个 Skill：`lingxing-chrome-erp` 和 `ppt-master`。本次按用户要求全部启用，通过 `scripts/skills.py` 安装到工作区 Codex、工作区 Claude Code 和本机 Codex 全局目录；中央源码仍为 `skills/`。

## 依赖范围

- `requirements-local.txt` 汇总 PPT Master 的上游依赖、字体工具的固定依赖，以及源码中使用的浏览器渲染、SVG/PDF 处理、token 计数和字幕依赖。
- `requirements-macos-intel-py312.txt` 是已安装环境的版本快照，适用于 Intel macOS、CPython 3.12。包含 112 个运行依赖包及 `pip`、`uv`；不是其他操作系统的通用锁文件。
- `lingxing-chrome-erp` 无额外 Python/npm 依赖，使用现有 Chrome 控制工具和用户已登录的领星会话。
- 没有独立 npm 应用需要安装。历史演示文稿脚本使用 Codex 随附的 `@oai/artifact-tool` 和 `skia-canvas`；运行时路径通过 `load_workspace_dependencies` 获取。

## 重建 Intel Mac 环境

使用 Python 3.12，不要使用 macOS 自带的 Python 3.9。在仓库根目录执行：

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install uv==0.13.13
.venv/bin/uv pip install --python .venv/bin/python \
  -r requirements-macos-intel-py312.txt \
  --only-binary cryptography,numba,llvmlite,torch,torchaudio,onnxruntime,pymupdf

.venv/bin/python scripts/skills.py select \
  --skill lingxing-chrome-erp --skill ppt-master
.venv/bin/python scripts/skills.py sync --global-codex

for outrise_skill_dir in \
  "$PWD/.agents/skills/ppt-master" \
  "$PWD/.claude/skills/ppt-master" \
  "$HOME/.codex/skills/ppt-master"; do
  .venv/bin/uv venv --python python3.12 "$outrise_skill_dir/.venv" || exit 1
  .venv/bin/uv pip install --python "$outrise_skill_dir/.venv/bin/python" \
    -r requirements-macos-intel-py312.txt \
    --only-binary cryptography,numba,llvmlite,torch,torchaudio,onnxruntime,pymupdf || exit 1
done

.venv/bin/python -m playwright install chromium
.venv/bin/python scripts/skills.py check --installed --global-codex
```

如果目标环境已经存在，先使用后面的检查命令确认状态，不覆盖已有环境。同步脚本会保留未变化副本中的 `.venv`；技能源码发生更新导致副本被替换后，需要重建对应环境。不要将 `.venv` 放入中央 `skills/` 源码目录。

根目录 `.venv` 供仓库文档和字体脚本使用；运行 Skill 脚本时使用该 Skill 自己的 `.venv/bin/python`。需要在终端使用 `uv` 时可先运行 `source .venv/bin/activate`。

主动升级依赖时，以 `requirements-local.txt` 重新解析并验证，再更新平台快照。Intel Mac 的字幕环境使用 PyTorch / torchaudio 2.2.2、NumPy 1.26.4 和 numba 0.60.0；这组版本已验证可导入并完成 NumPy ↔ Tensor 转换。预编译包限制用于避免在这台平台上意外编译最新的原生依赖。

## 外部程序与使用边界

本机已具备并复用 Cairo、Pandoc 和 FFmpeg；Codex 运行时另提供 LibreOffice 与 Poppler。Chromium 已通过 Playwright 单独下载，使用独立缓存，不复用用户的 Chrome 账号。

- AI 图片生成需要使用者自己的服务账号/API Key；领星业务操作需要有效登录。这次安装未配置或测试这些账号。
- 字幕库已安装，Whisper 模型按首次实际使用下载；本次未下载模型或调用在线语音服务。
- 历史 v7 生成器包含 Windows 字体嵌入要求，部分历史脚本也保留 Windows 路径。PPT Master 的 Windows PowerPoint 视频导出流程不适用于当前 Mac；依赖安装不会改变这些限制。
- 未安装 ImageMagick。仓库仅用它做可选 EMF/WMF 预览，而其 [EMF 支持限于 Windows](https://imagemagick.org/formats/)，[Conda-forge 构建禁用了 WMF](https://github.com/conda-forge/imagemagick-feedstock/blob/main/recipe/build.sh)。缺少该工具时，仓库转换器会保留原媒体。这不影响一般 SVG、PNG、PDF 和 PPTX 功能。

## 安装检查

```sh
.venv/bin/python scripts/skills.py check --installed --global-codex
.venv/bin/python -m pip --disable-pip-version-check --no-cache-dir check

for outrise_skill_dir in \
  "$PWD/.agents/skills/ppt-master" \
  "$PWD/.claude/skills/ppt-master" \
  "$HOME/.codex/skills/ppt-master"; do
  "$outrise_skill_dir/.venv/bin/python" -m pip --disable-pip-version-check --no-cache-dir check || exit 1
  "$outrise_skill_dir/.venv/bin/python" "$outrise_skill_dir/scripts/attribution_guard.py" || exit 1
done
```

本次已通过 Codex `skills/list` 验证两个 Skill 在 `repo` 和 `user` 范围均启用、无解析错误。Claude Code 的副本完整性已校验，未启动 Claude Code 会话验证发现。

三份技能环境均通过 `pip check` 与上游完整性检查。使用全局安装副本完成了合成 SVG → 原生可编辑 PPTX（质量检查与导出检查通过、回读确认一页和原生文本）、PDF → Markdown、Cairo SVG 渲染和 Playwright Chromium 截图验证；字幕库导入与 NumPy/Tensor 互转、内置 Node 库导入和 Skia PNG 渲染也已通过。

本地运行目录、同步状态、浏览器缓存和凭据不入库；只提交启用清单、依赖清单和安装说明。
