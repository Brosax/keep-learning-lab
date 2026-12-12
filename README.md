# Keep Learning Lab · 电子与智能系统开放课程

[在线学习](https://seei-comunidad.vercel.app/) · [课程目录](https://seei-comunidad.vercel.app/#courses) · [交互实验](https://seei-comunidad.vercel.app/#labs)

全站 10 门课程，共 196 讲。课程由社区独立整理。首页按课程、文章、实验分区，搜索可以直接跳到一段实验。每次展示 4 个实验，点击「换一组」可浏览另外 12 个。

## 可以怎样学

| 课程 | 讲数 | 从一个问题开始 |
|---|---:|---|
| CS229 机器学习 | 22 | [听两段混合的声音，尝试将它们分离](https://seei-comunidad.vercel.app/zh/cs229/#lesson-17/activity) |
| CS230 深度学习 | 18 | [把最后一张图移到最前，看看最佳模型会不会变](https://seei-comunidad.vercel.app/zh/cs230/#lesson-07/activity) |
| CME295 Transformer 与大语言模型 | 9 | [改变采样温度，泰迪熊还有哪些可能的形容词？](https://seei-comunidad.vercel.app/zh/cme295/) |
| CS336 从零构建语言模型 | 17 | [从重复字节开始，给没见过的句子分词](https://seei-comunidad.vercel.app/zh/cs336/#lesson-01/activity) |
| CS329Z 智能体 | 19 | [逐条添加证据，观察助手什么时候改口](https://seei-comunidad.vercel.app/zh/cs329z/) |
| MIT MAS.863 数字制造 | 15 | [为三批板材挑选合适的槽宽](https://seei-comunidad.vercel.app/zh/htmaa/#lesson-02/activity) |
| 微控制器 | 12 | [在开发板模型上比较轮询和中断](https://seei-comunidad.vercel.app/zh/micro/#bench) |
| 智能环境 | 16 | [断开阅览室的网络，看看灯由谁控制](https://seei-comunidad.vercel.app/zh/ei/#reading-room) |
| 嵌入式 Linux | 4 | [两次加一，为什么计数器只增加了一次？](https://seei-comunidad.vercel.app/zh/emp/t2.html#lab) |
| 西班牙语语法 A1–C1 | 64 | [移动时间和事件，比较句意](https://seei-comunidad.vercel.app/zh/spanish-grammar/#lesson-m18-l1) |

[AI 学习路径](https://seei-comunidad.vercel.app/zh/ai/) 可以从选词、评分、推理速度三个问题切入。每条路径有一个可以改变条件的小实验，接着可以到四个相关章节对照原讲义、代码或论文。

## 内容和资料范围

- 五门 Stanford 课程有 85 讲、229 道自测和 180 份站内资料。2026 年 12 月 12 日核对时，CME295 第 1–9 讲已有当季讲义和录像链接。CS329Z 第 1–19 讲可从官方课表进入录像。第 14 讲提供听课记录，第 16 讲结合论文和作业练习，官方未列这两讲的幻灯片。
- MIT MAS.863 依照 [2026 秋季课表](https://pub.cba.mit.edu/863.26/site/) 整理。从 CAD、加工、电子设计到联网和集成，贯穿同一个桌面环境提示器。15 周共 31 道自测，提供一份原创 [制作记录](zh/htmaa/materials/build-log.md)。官方讲义保留原站入口，12 月 15 日的项目展示按公布要求准备。
- 以上六门课共 100 个章节互动，另有 6 个小节动画、20 个分步图解、23 个可编辑代码实验和 115 张可放大的配图。资料的版本、页码、例题来源和适用条件标在正文附近。对照讲义时，PDF 页码指文件页序。代码在浏览器中运行，无需付费 API。
- 三门工程课共 32 章。嵌入式 Linux 另有 [英文](en/emp/) 和 [西文](es/emp/) 版本。硬件和网络场景是教学模拟，具体设备行为请核对手册和实测数据。
- 西班牙语按 A1、A2、B1、B2、C1 覆盖 32 个模块。64 个语法情境有 205 个分支，包含对话、时间轴、语序重组等七种形式，另有 384 道选择和填空题、64 项表达任务。设备有本地西语语音时可听例句。级别划分参考塞万提斯学院《课程计划》，仅覆盖语法。可下载 [离线包](https://seei-comunidad.vercel.app/zh/spanish-grammar/materials/course-package.zip) 和 [教师用书](https://seei-comunidad.vercel.app/zh/spanish-grammar/materials/teacher-guide.docx)。

## 维护方式

- [课程制作指南](docs/course-authoring/README.md) 说明讲义核对、互动选择、出处、测试与进度兼容。
- 共享阅读器的课程编辑 `content/<课程>.json`。配套的 `overview.js`、`studio.js`、样式和实验在 `zh/<课程>/assets/`。`zh/ai/assets/` 提供阅读器、讲义链接解析、笔记、图示和代码运行功能。AI 路径页面来自 `content/ai/path.template.html`。
- 公开资料放在 `zh/<课程>/materials/`，下载状态与来源保存在 `sources.json`。修改每讲的资源列表后运行 `python scripts/sync-lesson-references.py <课程>`。归档文件的大小和 SHA-256 由 `validate-courses.py` 检查。
- 工程课直接维护 HTML 和对应资产，实验入口维护在 `content/engineering/experiments.json`。首页 `index.html` 的 `catalog-data` 由两份生成脚本更新，搜索和筛选位于 `assets/home.js`。
- 西语的场景、规则、题目和任务见 `content/spanish-grammar/levels/`。更新 `player.template.html` 和 `scenes.js`、`scenes.css` 后重新生成网页版、离线 ZIP、公开 JSON、题库和教师用书。

### 构建和检查

```bash
python scripts/build-spanish-course.py
python scripts/build-courses.py
python scripts/validate-courses.py
npm install --prefix /tmp/openseei-qa --cache /tmp/npm-cache linkedom
for suite in courses home engineering-drills visuals playground; do
  node "scripts/test-$suite.mjs" || exit 1
done
for course in cs229 cs230 cme295 cs336 cs329z htmaa; do
  node scripts/test-reviewed-course.mjs "$course" || exit 1
done
```

浏览器测试依赖 Python Playwright 和 Chromium，默认启用临时本地站点。系统已安装 Chromium 时可指定 `CHROMIUM_PATH`。

```bash
python -m pip install playwright
python -m playwright install chromium
python scripts/test-teaching.py
python scripts/test-spanish-course.py
```

用 `python scripts/test-teaching.py portal` 单独检查首页实验、AI 路径和工程课。也可在命令后列出共享阅读器课程，如 `cs230 htmaa`。设置 `KLL_TEST_ORIGIN` 可检查已部署站点。浏览器测试不登录账号。

## 进度与许可

首页支持学习记录备份、导入和续读。三门工程课保留 Google 登录及 Neon 同步，由 `sync.js` 与 `api/progress.js` 处理。AI、MIT 和西语课程的笔记、答题或表达草稿保存在当前浏览器。修订时保留讲次 ID、目标顺序和已有题目索引，避免打乱进度。

本站的原创课程内容和交互代码按 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 共享。大学、讲师或第三方的课件、附图、论文、软件与作业保留原作者的权利、许可和课程要求。视频保留原始链接。需要校内身份或其他授权的材料请通过课程方访问。
