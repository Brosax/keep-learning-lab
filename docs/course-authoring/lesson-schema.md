# 课程数据格式

共享阅读器从 `content/<课程>.json` 取正文，从 `zh/<课程>/assets/` 加载本课专属互动。可执行代码和分步图解在 `scripts/oracles/<课程>.mjs` 有独立数值校验。
运行 `python scripts/build-courses.py` 后，会生成 `zh/<课程>/index.html` 和 `data.js`。

## 课程层级

```jsonc
{
  "id": "cme295",
  "code": "CME295",
  "title": "Transformer 与大语言模型",
  "subtitle": "…",
  "description": "…",
  "year": "2026 秋季",
  "institution": "MIT",                      // 按需，覆盖现有 Stanford 课程的默认院校名
  "category": "工程与计算机",                  // 按需，覆盖首页目录中的 AI 分类
  "sourceUrl": "https://…",                 // 官方课程主页
  "instructors": ["…"],
  "prerequisites": ["…"],
  "modules": [{"id": "foundations", "title": "…", "description": "…"}],
  "lessons": [ /* 见下 */ ],
  "assignments": [ … ],
  "resources": [ … ],                        // 课程级资料
  "notice": "本站是基于官方公开讲义的中文导学，不是官方课程…",
  "lectureAligned": true,                    // 按讲义对齐修订后设为 true，测试会强制检查出处
  "experimentsMode": "lesson",               // 图示和代码按讲次显式绑定
  "experimentScripts": ["assets/labs-01-03.js"],  // 没有任何模块时可以是空数组
  "quizRevision": "2026-11-07-lecture-aligned"    // 修改题目时更新
}
```

## 讲次层级

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | ✅ | `"01"`、`"02"`…… **不能改** |
| `module` | ✅ | 对应 `modules[].id` |
| `date` | 按需 | 官方课表日期（YYYY-MM-DD），显示在目录和讲次页 |
| `title` | ✅ | 中文标题，反映讲义主题 |
| `originalTitle` | ✅ | 课表上的英文原标题 |
| `summary` | ✅ | 一句话：这一讲解决什么问题 |
| `objectives` | ✅ | 学习目标，学习者可以勾选。新课 3–4 条；修订已有课程时**保持原有数量** |
| `sections` | ✅ | 正文段落，顺序跟随讲义，数量不固定 |
| `quiz` | ✅ | 至少 2 题 |
| `resources` | ✅* | 本讲讲义链接，带 `#page=` 锚点。*没有讲义时可以为空，但必须写 `sourceStatus` |
| `sourceStatus` | 按需 | 讲义没公开、不完整，或者用的是往年讲义时**必须**写，会作为提示框显示在讲次页头。要写成给读者看的完整句子；讲义已正常发布时**不要写这个字段**（不要写 `"published"` 这类标记）。有替代资料时，各段仍然要写 `source` |
| `activity` | 按需 | 章节互动。包含专属的 `title`、`source`、整数 `after` 和本课需要的配置 |
| `notePrompt` | 有章节互动时 | 围绕这个实验留一个问题，给学习者一个值得记录的观察 |
| `motion` | 按需 | 讲义某段内部的动态插图。`{id, section, title, prompt}` 对应标识、从 1 起的小节序号、目录标题和图旁的预测问题 |
| `visualAfter` / `codeAfter` | 按需 | 分步图、代码实验前已经读完的小节数 |
| `visual` | 按需 | 交互图示的键，固定为 `"<课程>-<id>"` |
| `codeDemo` | 按需 | 可运行代码的键，固定为 `"<课程>-<id>"` |
| `exercise` | 按需 | 课后动手练习：`{title, instructions[], deliverable}` |

`visual`、`codeDemo`、`exercise` 都是按需字段：构建脚本、`validate-courses.py` 和 `test-reviewed-course.mjs` 只在字段存在时校验它们。

### 对照讲义放置交互

```jsonc
{
  "activity": {
    "title": "把 5 次尝试排成所有可能的组合",
    "after": 4,
    "source": "Lecture 7 (2026) · p. …（请按实际讲义填写，说明站内改编的部分）"
  },
  "notePrompt": "同一批回答，为什么多试一次会让两种通过率朝相反方向变化？"
}
```

- `activity.after` 为 0 时可以直接动手。需要先理解两段背景就填 2。`visualAfter` 和 `codeAfter` 规则相同，省略时分步图在最前，代码在正文末尾。
- 课程开场放在 `assets/overview.js`，注册 `window.COURSE_OVERVIEW.mount(host, course)`。各讲的 `assets/studio.js` 注册 `window.COURSE_STUDIO.mount(host, lesson)`。可按讲次 ID 或 `activity.kind` 选择模型。相关样式写在同目录同名 CSS 中。
- 例题里的动画使用 `assets/motion.js` 和 `window.COURSE_MOTION.mount(host, lesson)`。例如 `{"id":"bridge","section":3,"title":"翻转底座，逐层检查桥接","prompt":"底座怎么摆，第 7 层才不用跨过槽口？"}` 将它放在第 3 节首段后。读者从搜索直达画面时，应当能从问题看出要观察什么。变换前后的量应当可读，允许暂停和手动检查。优先支持键盘操作和减少动态效果设置。
- 每个 `mount` 可返回清理函数。离开这讲时取消动画、计时器和外部事件监听。同讲跳转共用已经显示的模型，保留编辑器内容。交互故障时，正文、资料和笔记仍能阅读。
- 课堂入口 `#lesson-04` 后面可加 `/activity`、`/motion`、`/visual`、`/code`、`/part-3`、`/notes`、`/quiz`、`/exercise`、`/materials` 或 `/review`。只链接实际存在的内容。`#overview/path` 直达课程目录。
- 对正文已经给出数据的地方，可把表格变成就地对照。CS230 的 `section.interactiveTable` 在 `studio.js` 找到对应的 `batch-stats`、`cost` 或 `case-mix`，屏幕下加入可变参数，打印时仍显示原表。

## 段落（`sections[]`）

```jsonc
{
  "title": "自注意力：query、key、value",
  "body": ["第一段……", "第二段……"],          // 字符串或字符串数组
  "source": "Lecture 1 · p.62–78（Self-attention）",  // lectureAligned 课程必填
  "kind": "worked-example",                 // 可选：worked-example = 手算例题
  "math": ["\\mathrm{Attention}(Q,K,V)=\\mathrm{softmax}\\left(\\frac{QK^\\top}{\\sqrt{d_k}}\\right)V"],  // 可选：行间公式，TeX，一行一个
  "figure": {"src": "figures/l01-encoder.webp", "width": 960, "height": 640, "alt": "编码器结构图", "caption": "读图要看什么", "source": "Lecture 1 (2026) · p.80"},  // 可选；多张用 figures 数组
  "flow": ["分词", "嵌入", "自注意力", "前馈层", "输出分布"],    // 可选：静态流程链
  "table": {"columns": ["方法", "优点", "代价"], "rows": [["…", "…", "…"]]},  // 可选：对比表
  "code": "x = …",                          // 可选：静态代码片段（只展示，不运行）
  "bullets": ["要点或常见误区"]                // 可选
}
```

### 公式

- **行间公式**用 `math`：TeX 字符串数组，一个等式或一步推导占一行；多步计算可以用 `\begin{aligned}…\end{aligned}` 对齐等号。中文写在 `\text{…}` 里，科学计数法写成 `70\times10^{9}`。
- **行内公式**在正文、要点、表格、流程、学习目标、自测题和图注里用 `\(` … `\)` 包住（JSON 里写成 `\\(` … `\\)`）。普通数字、单位和代码标识符不要包。**讲次的 `title` / `originalTitle` 不能用公式**：它们会出现在导航、首页目录和浏览器标签页标题里，这些地方不渲染公式，需要时用 Unicode 字符（如 `n ≫ m`）。
- 旧字段 `formula`（等宽纯文本）只为兼容未修订的课程而保留，新内容不要再用。
- KaTeX 放在 `zh/ai/vendor/katex/`，测试会检查公式全部能编译。

### 配图

- 只在图比文字更能说明问题时加：架构图、流程或时序图、硬件结构、讲义里的关键实验曲线。不加装饰图，也不加和交互图示重复的图。每讲 0–3 张。
- 图必须放在本站 `zh/<课程>/figures/`，不能外链。格式用 webp，宽度不超过 1200px，单张尽量不超过 150 KB。
- PDF 讲义：用 `pdftoppm -f N -l N -r 120 -png` 渲染该页，再用 `magick` 裁掉标题栏和页脚，只留图本身。
- 讲稿仓库里讲师自己的图可以下载，并登记到 `sources.json`（`type: "figure"`）。第三方网站的图不要下载。
- `width` 和 `height` 填入原图像素尺寸，浏览器据此在延迟加载前留出空间。可在弹窗中放大或缩小图片和分步图解。
- 每张图都要写 `alt`（图里画了什么）、`caption`（读图要看什么）和 `source`（出处）。测试会检查这三项都有，并且文件存在。

### 出处（`source`）

`source` 的写法是 `<讲义名> · p.<页码>（<讲义里的小节名>）`：
- 一段跨越多个小节标题时，用 ` / ` 连接，例如 `Lecture 4 (2026) · p.41–66（PPO computes advantages / PPO prevents large updates）`
- 讲稿是 `.py` 文件时，写函数名，例如 `lecture_06.py · triton_softmax()`
- 引用考试题时写清楚，例如 `Midterm (2026) · II.5`
- 往年讲义要写年份，例如 `Lecture 8 (2025) · p.157（pass^k）`
- 不连续的页码用逗号分隔，例如 `p.18, 22, 24`
- 一段引用多份文件时用 `；` 分隔，例如 `cs229-notes3 · p.1–13；cs229-cvxopt · p.7–11`
- **页码一律用 PDF 的页序**（第几页文件页，也就是 `#page=` 用的数字），不用幻灯片角上印的编号；两者可能差 1
- `.pptx` 没有 `#page=` 锚点，写幻灯片序号，例如 `Section 1 (2025) · 幻灯片 18–22`
- 引用代码文件写函数和行号，例如 `train.py · train()（第 40–72 行）`
- 引用考试题写题号；有官方答案时可以附上答案页，例如 `Midterm (2024) · Q5（答案 Solutions p.6）`
- 引用作业、官方代码仓库时写清楚位置，例如 `HW1 讲义 · Problem 7`、`lecture5-frameworks · lecture5.ipynb · Part 1`
- 讲义未发布、只能依据课表和阅读材料的讲次，例如 `课表 · 2026-11-09 条目`、`阅读材料 · Zheng et al. 2023 §3`；嘉宾讲座注明讲者，例如 `Guest lecture slides（讲者姓名）· p.12`

`resources` 链接 PDF 讲义时带 `#page=` 锚点。HTML 讲义注明小节标题或使用原站已有的锚点。`.py` 讲稿链接源码或官方 trace 页。

当同一节有多份年份相近的讲义、课表或勘误时，可在小节或 `activity` 中用 `sourceRef` 指定要打开的版本。`source` 保留可读的出处说明。`ref` 必须与本讲 `resources` 的 `local` 或 `url` 完全相同，`page` 和 `label` 可选。`page` 使用从 1 开始的 PDF 文件页序。

```json
{
  "source": "Fall 2025 公开课表 · Lecture 19–20",
  "sourceRef": {
    "ref": "https://cs229.stanford.edu/index.html-fall25#schedule",
    "label": "对照当期课表"
  }
}
```

阅读器通过 `zh/ai/assets/references.js` 将能唯一确定的文字出处关联到 `resources` 中的文件或链接。请核对点击后能到达正确学期、文件和页码。自拟分析、没有可靠页码的补充内容要说清依据，可保留纯文字出处。

## 交互图示（`visual`）

在 `zh/<课程>/assets/labs-*.js` 里注册：

```js
const V = window.COURSE_VISUALS ||= {};
V['cme295-03'] = {
  title: '…',                         // 每讲唯一
  param: '参数名', min: 0, max: 1, step: 0.1, value: 0.5,   // 滑块（默认值必须落在步长网格上）
  steps: ['第一步', '第二步', …],     // 至少 2 步
  render(step, value) {
    return { svg, formula, body, result, note, metrics };   // metrics 供 oracle 校验
  }
};
```

绘图辅助函数在 `window.MLVis`（定义在 `zh/ai/assets/lab-core.js`）。

## 代码演示（`codeDemo`）

```js
const C = window.COURSE_CODE ||= {};
C['cme295-03'] = {
  name: '…',                          // 每讲唯一
  instructions: ['改一下 X，观察 Y'],
  expected: '默认输出……',
  code: `/* 浏览器沙箱里运行的 JS，用 console.log 输出对象 */`
};
```

代码在隔离的 iframe + worker 里运行，1 秒超时，不能联网。测试会在 Node 的 `vm` 里再跑一遍，只提供 `console`：**不要用** `TextEncoder`、`fetch`、`setTimeout`、DOM 等全局对象，需要时自己实现（例如手写 UTF-8 编码）。只能写纯 JS，不能用 PyTorch / NumPy。

## 数值校验（`scripts/oracles/<课程>.mjs`）

每个带 `visual` 或 `codeDemo` 的讲次都要有一段 `mark('<id>')`，用**独立推导出的数值**核对 `metrics(...)` 和 `logged(...)`，不能复用被测代码。没有模块的讲次不要 `mark`。

"独立"的优先顺序：
1. 讲义上印出来的数字
2. 闭式解或手算结果
3. 用另一种语言（例如 Python）单独重新实现、算出数值后**写死**在 oracle 里

不能在 oracle 里 `import` 或复制 labs 里的函数。
