# Keep Learning Lab · 电子与智能系统开放课程

全站共 10 门课、196 个章节。可以跟着原始讲义学 AI，用图示和数值题理解工程问题，或通过造句与错题重练学习西班牙语语法。

在线访问：https://seei-comunidad.vercel.app

- `zh/<课程>/`：中文版（`ei` 智能环境、`micro` 微控制器、`emp` 嵌入式 Linux）
- `en/emp/`、`es/emp/`：嵌入式 Linux 的英文和西班牙文版
- `api/progress.js`、`sync.js`：登录后的多端进度同步（Vercel Function）

这是学生自己整理的社区版笔记，不是任何大学或课程的官方资料。页面由生成脚本产生，请不要直接修改；发现错误欢迎提 issue。

内容按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 共享。

## Stanford AI 学习路径

入口：`/zh/ai/`。新增 CS229、CS230、CME295、CS336、CS329Z 的中文社区导学、来源资料库、实践任务、自测、笔记和本地学习进度。课程内容与原始资料的学期、公开范围以各课说明和 `sources.json` 为准；这不是 Stanford 官方授课或完整课堂录像的替代品。

- `content/<course>.json`：可维护的课程源数据。先编辑这里，再运行生成器。
- `zh/<course>/materials/`：已下载并验证的公开原始资料。
- `zh/<course>/sources.json`：资料来源、下载状态与文件元数据。
- `zh/ai/assets/`：五门课共用的阅读器、样式和交互实验。
- `scripts/build-courses.py`：生成课程网页和首页目录，不访问网络。
- `docs/course-authoring/`：**课程制作指南**——新增或修订课程的流程、数据格式、模块取舍规则和给 AI 的提示词。

```bash
python scripts/build-courses.py
python scripts/validate-courses.py
npm install --prefix /tmp/openseei-qa --cache /tmp/npm-cache linkedom
node scripts/test-courses.mjs
node scripts/test-playground.mjs
node scripts/test-visuals.mjs
node scripts/test-reviewed-course.mjs cs229
node scripts/test-reviewed-course.mjs cs230
node scripts/test-reviewed-course.mjs cme295
node scripts/test-reviewed-course.mjs cs336
node scripts/test-reviewed-course.mjs cs329z
```

浏览器中的新课程进度和笔记默认保存在本机 `localStorage`。原站已有 Google/Neon 同步功能保持原样；新课程阅读器未接入登录同步。交互实验是简化的教学模型，不调用任何付费 API。

五门 AI 课程已按老师讲义逐讲修订（`lectureAligned`）：CS229 22 讲、CS230 18 讲、CME295 9 讲、CS336 17 讲、CS329Z 19 讲，共 85 讲。正文顺序跟随讲义，每段注明讲义出处与页码；交互图示、代码演示和练习按内容需要配置，不是每讲固定（全课共 15 个图示、20 段代码、19 个练习）。讲义未公开或使用往年讲义的讲次在页头显示资料说明。新增或修订课程请按 [`docs/course-authoring/`](docs/course-authoring/README.md) 的流程。章节通过 `visual` / `codeDemo` 显式绑定本课程实验，缺失配置不会回退到通用演示。更新题目时递增 `quizRevision`，仅清除旧答题记录，保留目标进度与笔记。

`test-reviewed-course.mjs <课程>` 检查真实生成数据、章节绑定、跨课程代码去重、独立数值基准、参数边界、切章清理、资料库去重及答题迁移；各课数值检查在 `scripts/oracles/`。使用 DOM 模拟和 Node VM，不代替浏览器排版检查。

### 来源与许可

新增中文导学与原创交互代码沿用本项目的 CC BY-NC-SA 4.0。下载的 Stanford、讲师或第三方课件、代码与作业 **不因归档而改用本项目许可**，仍按各原作者的版权、许可及课程要求使用。原始课件未翻译、未修改内容。视频保留原始链接；需要校内身份、Canvas、Coursera 或其他授权的材料未绕过限制下载。公开历年资料与当期资料分别标注。

当前整理范围：5 门课程、85 讲中文导学、226 道自测、175 份站内可下载文件（含课件、复习资料、源代码和补充阅读）。另有大型官方仓库原始包保留源站下载入口。截至 2026 年 11 月 20 日，CME295 第 1–8 讲按当季讲义编写，第 1–6 讲附当季官方录像，第 9 讲列出往年预习材料。CS329Z 的公开讲义与预习提纲在各讲标注。

## MIT MAS.863 · 数字制造：从设计到实物

入口：`/zh/htmaa/`。沿 MIT 2026 秋季 [How To Make (almost) Anything 课表](https://pub.cba.mit.edu/863.26/site/) 整理 15 周中文导学，涵盖 CAD、数控切割、3D 打印、PCB、输入输出、联网与系统集成。原创实践贯穿一个低压桌面环境提示器，配有分步交互图、可编辑代码、自测与可下载的制作记录模板。

`content/htmaa.json` 保存课程正文。`zh/htmaa/assets/experiments.js` 保存浏览器实验。`zh/htmaa/sources.json` 按周列出官方讲义、辅导和链接状态。官方材料保留原站链接。用 `python scripts/build-courses.py` 重新生成课程。

## 主页

主页分为课程、精选文章与交互实验三个入口，默认显示 6 门课程，可按分类浏览或展开全部。搜索支持全部 196 个章节，可用课程号与主题组合定位，例如 `CS229 PCA`。精选文章链接到现有课程笔记，实验卡直接打开该讲的互动图或代码编辑器。学习记录、备份与账号同步位于独立面板；现有课程均纳入本地备份；西班牙语课程的本地记录单独保留，不接入账号云端同步。

`index.html` 保留 `catalog-data` 数据块供课程生成器更新；主页交互与样式位于 `assets/home.js` 和 `assets/home.css`。运行 `node scripts/test-home.mjs` 检查筛选、章节搜索、语言、主题、跨课续读与实验入口。运行 `node scripts/test-engineering-drills.mjs` 检查工程课数值题的判分和单位换算。

## 西班牙语语法 · A1–C1 互动课程

入口：`/zh/spanish-grammar/`。中文讲解的语法专项课，按 A1、A2、B1、B2、C1 五个级别展开，共 32 个模块、64 节短课、384 道选择/填空练习和 64 项表达任务。提供先提示后解析、错题独立重练、重音字母输入、只错重音时的专门提示、新时态的完整变位表、表达草稿与自评。级别划分参考塞万提斯学院《课程计划》的语法清单，只覆盖语法，不代表等级认证。

- `content/spanish-grammar/course.json`：课程标题、范围、级别列表与设计参考。
- `content/spanish-grammar/levels/<级别>.json`：各级别的模块、规则、变位表、题目、答案、反馈与任务（每课固定 6 题：3 选择 + 3 填空）。
- `content/spanish-grammar/player.template.html`：课程播放器模板；请编辑源文件再生成。
- `scripts/build-spanish-course.py`：无网络依赖地校验数据并生成网页、公开 JSON、CSV 题库、教师用书（.docx）、离线课程包（.zip），并更新首页的课程卡片与目录数据。下载资料不要手改。

```bash
PYTHONUTF8=1 python scripts/build-spanish-course.py
node scripts/test-home.mjs
# 可选：安装 Python playwright 和 Chromium 后运行浏览器集成检查
python scripts/test-spanish-course.py
```

学习记录使用 `spanish-grammar-course-v1`，保留首次结果、重练记录和表达草稿，并映射到首页进度与续读。首页导入/导出备份包含本课程，但不将其数据传入原有 Google/Neon 云端同步。表达任务采用自评或教师评阅，无自动口语/作文评分。

课程讲解、题目与代码为原创，沿用本站 CC BY-NC-SA 4.0。调研来源列于课程 JSON 和教师用书，不含第三方课程原文或付费资料。
