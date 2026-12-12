/* Keep Learning Lab course reader. Content is maintained in each course's data.js. */
(() => {
  'use strict';
  const course = window.COURSE;
  const root = document.getElementById('course-app');
  if (!course || !root) return;
  root.dataset.course = course.id;
  const lessons = Array.isArray(course.lessons) ? course.lessons : [];
  const courseDirectory = [
    {id: 'cs329z', title: 'CS329Z · AI Agent 工程'},
    {id: 'cs336', title: 'CS336 · 语言模型'},
    {id: 'cme295', title: 'CME295 · Transformer'},
    {id: 'cs229', title: 'CS229 · 机器学习'},
    {id: 'cs230', title: 'CS230 · 深度学习'},
    {id: 'htmaa', title: 'MAS.863 · 数字制造'},
    {id: 'micro', title: 'MICRO · 微控制器'},
    {id: 'emp', title: 'EMP · 嵌入式 Linux'},
    {id: 'ei', title: 'EI · 智能环境'},
    {id: 'spanish-grammar', title: '西班牙语语法'}
  ];
  const key = `${course.id}-web-v1`;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeUrl = value => {
    const url = String(value || '#');
    return /^(?:https?:\/\/|\.?\.?\/|#|[a-zA-Z0-9_-]+(?:\/|\.))/.test(url) && !/[\u0000-\u001f]/.test(url) ? url : '#';
  };
  const link = (url, text, cls = '') => `<a class="${esc(cls)}" href="${esc(safeUrl(url))}"${/^https?:/.test(String(url)) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`;
  let state = {obj: {}, quiz: {}, notes: {}, resume: ''};
  let storageAvailable = true;
  let quizUpdated = false;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      for (const field of ['obj', 'quiz', 'notes']) {
        if (saved[field] && typeof saved[field] === 'object' && !Array.isArray(saved[field])) state[field] = saved[field];
      }
      state.resume = typeof saved.resume === 'string' ? saved.resume : '';
      if (Number.isFinite(saved.resumeAt)) state.resumeAt = saved.resumeAt;
      if (typeof saved.quizRevision === 'string') state.quizRevision = saved.quizRevision;
    }
  } catch (_) { storageAvailable = false; }
  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch (_) { storageAvailable = false; }
  }
  if (course.quizRevision && state.quizRevision !== course.quizRevision) {
    quizUpdated = Object.keys(state.quiz).length > 0;
    state.quiz = {};
    state.quizRevision = course.quizRevision;
    save();
  }
  const objectives = lesson => Array.isArray(lesson.objectives) ? lesson.objectives : [];
  const objKey = (lesson, i) => `L${lesson.id}.${i + 1}`;
  const lessonCount = lesson => objectives(lesson).filter((_, i) => state.obj[objKey(lesson, i)]).length;
  const done = lesson => objectives(lesson).length > 0 && lessonCount(lesson) === objectives(lesson).length;
  const totalObjectives = lessons.reduce((sum, lesson) => sum + objectives(lesson).length, 0);
  const currentCount = () => lessons.reduce((sum, lesson) => sum + lessonCount(lesson), 0);
  const currentPercent = () => totalObjectives ? Math.round(currentCount() / totalObjectives * 100) : 0;
  const resourceIndex = new Map();
  function indexResource(resource, lesson) {
    const id = course.experimentsMode === 'lesson'
      ? resource.local || (resource.url && resource.url.split('#')[0]) || resource.title
      : resource.url || resource.local || resource.title;
    if (!resourceIndex.has(id)) {
      resourceIndex.set(id, {...resource, types: new Set(), uses: new Map(), terms: []});
    }
    const entry = resourceIndex.get(id);
    if (resource.type) entry.types.add(resource.type);
    entry.terms.push(resource.title, resource.note, resource.url, resource.type, resourceLabel(resource.type));
    if (!lesson) return;
    if (!entry.uses.has(lesson.id)) {
      entry.uses.set(lesson.id, {lesson, readings: []});
      entry.terms.push(lesson.title, lesson.originalTitle);
    }
    const readings = entry.uses.get(lesson.id).readings;
    if (!readings.some(item => item.title === resource.title && item.url === resource.url)) readings.push(resource);
  }
  for (const resource of course.resources || []) indexResource(resource);
  for (const lesson of lessons) {
    for (const resource of lesson.resources || []) indexResource(resource, lesson);
  }
  const resources = [...resourceIndex.values()];
  const modules = (course.modules || []).map(module => ({...module, lessons: lessons.filter(lesson => lesson.module === module.id)}));
  const extra = lessons.filter(lesson => !modules.some(module => module.id === lesson.module));
  if (extra.length) modules.push({id: 'more', title: '课程内容', description: '', lessons: extra});
  let lessonSearch = '';
  let resourceSearch = '';
  let resourceType = 'all';
  let activeLesson = null;
  let route = '';

  let theme = 'light';
  try { theme = localStorage.getItem('open-seei-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch (_) {}
  document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';

  function sidebar() {
    return `<div class="sidebar-head"><span class="eyebrow">${esc(course.code)} / 学习导航</span><p class="side-course-title">${esc(course.title)}</p><div class="progress-track" role="progressbar" aria-label="课程掌握进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${currentPercent()}"><span style="width:${currentPercent()}%"></span></div><div class="progress-caption"><span id="progress-caption">${currentCount()} / ${totalObjectives} 个目标</span><strong id="progress-percent">${currentPercent()}%</strong></div></div>
      <nav class="course-nav" aria-label="课程目录"><a href="#overview" data-route="overview">课程总览 <span>↗</span></a><a href="#resources" data-route="resources">原始资料库 <span>${resources.length}</span></a>
      ${modules.map((module, index) => `<p class="nav-section-title">${String(index + 1).padStart(2, '0')} / ${esc(module.title)}</p>${module.lessons.map(lesson => `<div class="nav-lesson"><a href="#lesson-${esc(lesson.id)}" data-lesson="${esc(lesson.id)}" class="${done(lesson) ? 'done' : ''}"><span class="nav-num">${done(lesson) ? '✓' : esc(lesson.id)}</span><span>${esc(lesson.title)}</span></a></div>`).join('')}`).join('')}</nav>
      <div class="sidebar-footer">中文社区导学 · 保留英文原始资料<br>进度与笔记保存在当前浏览器</div>`;
  }

  root.innerHTML = `<a class="sr-only skip-link" href="#main-content">跳到课程内容</a>
    <header class="course-header"><a class="brand" href="../../index.html" data-home-link><span class="brand-full">KEEP LEARNING LAB</span><span class="brand-short">KLL</span> <span>//</span></a><span class="course-code">OPEN COURSE / ${esc(course.code)}</span><div class="header-links"><div class="course-switch"><label class="sr-only" for="course-switch">切换课程</label><select id="course-switch">${courseDirectory.map(item => `<option value="${esc(item.id)}"${item.id === course.id ? ' selected' : ''}>${esc(item.title)}</option>`).join('')}</select></div><button class="theme-toggle" type="button" aria-label="切换深浅主题">◐</button><button class="menu-toggle" type="button" aria-label="展开课程目录" aria-expanded="false" aria-controls="course-sidebar">目录 ☰</button></div></header>
    <div class="nav-backdrop" aria-hidden="true"></div><div class="course-layout"><aside class="course-sidebar" id="course-sidebar">${sidebar()}</aside><main class="course-main" id="main-content" tabindex="-1"></main></div>`;
  // A course lives at /zh/<course>/; this remains valid on a subpath deployment.
  root.querySelector('[data-home-link]').setAttribute('href', '../../');
  root.querySelector('#course-switch').addEventListener('change', event => {
    if (courseDirectory.some(item => item.id === event.target.value)) location.href = `../${event.target.value}/`;
  });
  const main = root.querySelector('main');
  root.querySelector('.skip-link').addEventListener('click', event => {
    event.preventDefault();
    main.focus();
  });
  const menuButton = root.querySelector('.menu-toggle');
  const sidebarElement = root.querySelector('.course-sidebar');
  const compactLayout = window.matchMedia('(max-width: 760px)');
  function updateMenuAccessibility() {
    sidebarElement.inert = compactLayout.matches && !document.body.classList.contains('menu-open');
  }
  function closeMenu() {
    document.body.classList.remove('menu-open');
    menuButton.setAttribute('aria-expanded', 'false');
    updateMenuAccessibility();
  }
  menuButton.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    menuButton.setAttribute('aria-expanded', String(open));
    updateMenuAccessibility();
  });
  compactLayout.addEventListener('change', updateMenuAccessibility);
  root.querySelector('.nav-backdrop').addEventListener('click', closeMenu);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.body.classList.contains('menu-open')) {
      closeMenu(); menuButton.focus();
    }
  });
  root.querySelector('.theme-toggle').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('open-seei-theme', next); } catch (_) {}
  });

  function footer() {
    return `<footer class="course-footer"><span>KEEP LEARNING LAB / ${esc(course.code)}</span><p>${esc(course.notice || '本页为 Keep Learning Lab 中文社区导学，课程安排以开课机构为准。原始资料版权及许可归原作者。')}</p>${link(course.sourceUrl, '访问官方课程 ↗')}</footer>`;
  }
  function lessonCard(lesson) {
    const route = `#lesson-${esc(lesson.id)}`;
    const visual = window.COURSE_VISUALS?.[lesson.visual];
    const code = window.COURSE_CODE?.[lesson.codeDemo];
    const open = (id, name, title) =>
      `<a href="${route}/${id}" class="quick-${id}" title="${esc(title)}">${esc(name)} <span aria-hidden="true">↗</span></a>`;
    return `<article class="lesson-entry">
      <span class="lesson-index">${esc(lesson.id)}</span>
      <div class="lesson-copy">
        <h3><a class="lesson-card" href="${route}" title="${esc(lesson.originalTitle || lesson.title)}">${esc(lesson.title)}</a></h3>
        <p>${rich(lesson.summary)}</p>
        <div class="lesson-tags">
          ${lesson.date ? `<time datetime="${esc(lesson.date)}">${esc(lesson.date)}</time>` : ''}
          ${lesson.activity ? open('activity', lesson.activity.title, '直接动手试') : ''}
          ${lesson.motion ? open('motion', '动画 · '+lesson.motion.title, lesson.motion.title) : ''}
          ${visual ? open('visual', '分步图解', visual.title) : ''}
          ${code ? open('code', '运行代码', code.name) : ''}
          ${lesson.lab ? open('lab', '动手观察', '动手观察') : ''}
        </div>
      </div>
      <span class="status-chip">${done(lesson) ? '已掌握 ✓' : lessonCount(lesson) ? '学习中' : '开始学习'}</span>
      <span class="lesson-arrow" aria-hidden="true">↗</span>
    </article>`;
  }
  function lectureNumber(query) {
    const match = /^(?:第\s*(\d+)\s*讲|(\d+)\s*讲|(?:lecture|l)\s*0*(\d+)|(\d{1,2}))$/i.exec(query);
    return match ? Number(match.slice(1).find(Boolean)) : null;
  }
  function renderModuleList() {
    const query = lessonSearch.trim().toLocaleLowerCase();
    const number = lectureNumber(query);
    const html = modules.map((module, index) => {
      const matched = module.lessons.filter(lesson => number !== null ? Number(lesson.id) === number :
        [module.title, lesson.id, lesson.title, lesson.originalTitle, lesson.summary, lesson.activity?.title, lesson.motion?.title, ...(lesson.sections || []).map(section => section.title), ...objectives(lesson)].join(' ').toLocaleLowerCase().includes(query));
      if (!matched.length) return '';
      return `<section class="module"><div class="module-header"><span class="module-number">${String(index + 1).padStart(2, '0')}</span><div><h3>${esc(module.title)}</h3><p>${esc(module.description || '')}</p></div><span>${matched.length} 讲</span></div><div class="lesson-list">${matched.map(lessonCard).join('')}</div></section>`;
    }).join('');
    const list = main.querySelector('.modules-list');
    if (list) list.innerHTML = html || '<p class="search-empty" role="status">没有找到匹配的讲次，试试其他关键词。</p>';
  }
  function overview() {
    const next = lessons.find(lesson => lesson.id === state.resume) || lessons.find(lesson => !done(lesson)) || lessons[0];
    const prereqs = course.prerequisites || [];
    main.innerHTML = `<section class="course-intro">
      <div class="course-credit"><span>${esc(course.institution || 'STANFORD')} / ${esc(course.code)}</span>${esc(course.year)}</div>
      <h1 class="hero-title">${esc(course.title)}</h1>
      <p class="course-intro-copy">${esc(course.description)}</p>
      <div class="intro-actions">
        ${next ? `<a class="btn primary" href="#lesson-${esc(next.id)}">${state.resume ? `继续第 ${esc(next.id)} 讲` : '开始第一讲'} <span>↗</span></a>` : ''}
        <a href="#overview/path">全部 ${lessons.length} 讲 ↓</a>
        <a href="#resources">原始资料 <span>${resources.length}</span></a>
      </div>
      ${document.getElementById('update-index')?.innerHTML || ''}
      ${window.COURSE_OVERVIEW ? '<div class="course-opening"></div>' : ''}
      <details class="course-background">
        <summary>先修知识与课程出处</summary>
        <div><p>${esc(course.subtitle)} · ${(course.instructors || []).map(esc).join(' / ')}</p>
          ${prereqs.length ? `<ul>${prereqs.map(item => `<li>${esc(item)}</li>`).join('')}</ul>` : ''}
          ${link(course.sourceUrl, '在开课机构查看原课 ↗', 'text-link')}
        </div>
      </details>
    </section>
    <section class="course-path" aria-labelledby="curriculum-heading" tabindex="-1">
      <div class="section-heading"><h2 id="curriculum-heading">课程路径</h2><span>${modules.length} 个模块 · ${currentPercent()}% 目标已掌握</span></div>
      <div class="search-wrap"><label class="sr-only" for="lesson-search">搜索讲次、概念或实验</label>
        <input class="course-search" id="lesson-search" type="search" placeholder="搜索讲次、概念或实验…" value="${esc(lessonSearch)}"><span aria-hidden="true">⌕</span>
      </div>
      <div class="modules-list"></div>
    </section>
    ${(course.assignments || []).length ? `<section><div class="section-heading"><h2>作业与实践</h2></div>
      <div class="assignment-list">${course.assignments.map(assignment => `<article class="assignment-card"><h3>${esc(assignment.title)}</h3><p>${esc(assignment.description || '')}</p>${link(assignment.url, '打开原始任务 ↗')}</article>`).join('')}</div>
    </section>` : ''}${footer()}`;
    renderModuleList();
    main.querySelector('#lesson-search').addEventListener('input', event => { lessonSearch = event.target.value; renderModuleList(); });
    const opening = main.querySelector('.course-opening');
    if (opening) mountInteractive(window.COURSE_OVERVIEW, opening, course);
  }

  function resourceLabel(type) {
    return ({pdf: 'PDF 讲义', slides: '课件', lecture: '讲义', video: '视频', code: '代码', reading: '阅读', paper: '论文', assignment: '作业', notebook: 'Notebook', website: '网站', notes: '笔记', syllabus: '教学大纲', exam: '考试', license: '许可说明', archive: '归档', link: '链接'})[String(type).toLowerCase()] || type || '资料';
  }
  function resourceLessons(resource, number) {
    const uses = [...resource.uses.values()].filter(({lesson}) => number === null || Number(lesson.id) === number);
    if (!uses.length) return '';
    return `<details class="resource-lessons"${number !== null ? ' open' : ''}><summary>相关讲次（${uses.length}）</summary><ul>${uses.map(({lesson, readings}) => {
      const sections = readings.filter(item => item.url && (item.url.includes('#') || item.title !== resource.title));
      return `<li><a href="#lesson-${esc(lesson.id)}">第 ${esc(lesson.id)} 讲 · ${esc(lesson.title)}</a>${sections.map(item => link(item.url, esc(item.title), 'reading-link')).join('')}</li>`;
    }).join('')}</ul></details>`;
  }
  function resourceCard(resource, compact = false, number = null) {
    const local = resource.local;
    if (compact) return `<div class="resource-link"><span class="resource-type">${esc(resourceLabel(resource.type))}</span>${link(resource.url || local, esc(resource.title))}${local ? `<a class="resource-download" href="${esc(safeUrl(local))}" download>下载 ↓</a>` : ''}</div>`;
    const labels = [...resource.types].map(type => esc(resourceLabel(type))).join(' · ');
    return `<article class="resource-card"><div class="resource-card-head"><span class="resource-type">${labels || '资料'}</span><span>${local ? '已归档 ↓' : resource.status === 'unpublished' ? '尚未公开' : resource.status === 'restricted' ? '需原站授权' : '来源链接 ↗'}</span></div><h3>${esc(resource.title)}</h3>${resource.note ? `<p class="muted">${esc(resource.note)}</p>` : ''}${resourceLessons(resource, number)}<div class="resource-actions">${link(resource.url || local, '查看来源 ↗')}${local ? `<a href="${esc(safeUrl(local))}" download>下载文件 ↓</a>` : ''}</div></article>`;
  }
  function renderResourceList() {
    const query = resourceSearch.trim().toLocaleLowerCase();
    const number = lectureNumber(query);
    const matched = resources.filter(resource => (resourceType === 'all' || resource.types.has(resourceType)) &&
      (number !== null ? [...resource.uses.keys()].some(id => Number(id) === number) : resource.terms.join(' ').toLocaleLowerCase().includes(query)));
    main.querySelector('.resource-grid').innerHTML = matched.map(resource => resourceCard(resource, false, number)).join('') || '<p class="empty-state" role="status">没有匹配的资料。试试其他关键词或类型。</p>';
    main.querySelector('.resource-count').textContent = `${matched.length} / ${resources.length} 份资料`;
    main.querySelectorAll('[data-resource-filter]').forEach(button => {
      const selected = button.dataset.resourceFilter === resourceType;
      button.classList.toggle('active', selected); button.setAttribute('aria-pressed', String(selected));
    });
  }
  function resourcePage() {
    const types = [...new Set(resources.flatMap(resource => [...resource.types]))];
    main.innerHTML = `<header class="lesson-header"><span class="eyebrow">${esc(course.code)} / SOURCE LIBRARY</span><h1 class="lesson-title">原始资料库</h1><p class="lesson-summary">按类型查找课件、代码与延伸阅读。已归档文件可直接下载，其余入口跳转原始来源。</p><p><a href="sources.json" download>下载完整来源索引 JSON ↓</a> · ${course.institution ? link(course.sourceUrl, '查看官方课表 ↗') : '<a href="../ai/">AI 学习路径 ↗</a>'}</p><p class="muted">课程材料与许可归原作者；受限或尚未公开的材料不会作为可下载文件提供。</p></header><div class="resource-toolbar"><div class="search-wrap"><label class="sr-only" for="resource-search">搜索资料、讲次或关键词</label><input class="course-search" id="resource-search" type="search" placeholder="搜索资料、讲次（如第 2 讲）或关键词…" value="${esc(resourceSearch)}"><span aria-hidden="true">⌕</span></div><div class="resource-filters" aria-label="按资料类型筛选"><button type="button" data-resource-filter="all">全部</button>${types.map(type => `<button type="button" data-resource-filter="${esc(type)}">${esc(resourceLabel(type))}</button>`).join('')}</div><p class="resource-count" role="status"></p></div><div class="resource-grid"></div>${footer()}`;
    renderResourceList();
    main.querySelector('#resource-search').addEventListener('input', event => { resourceSearch = event.target.value; renderResourceList(); });
    main.querySelectorAll('[data-resource-filter]').forEach(button => button.addEventListener('click', () => { resourceType = button.dataset.resourceFilter; renderResourceList(); }));
  }

  // Math: display formulas come from section.math (TeX); inline TeX in prose is written as \( ... \).
  // KaTeX is optional at runtime: without it the TeX source is shown verbatim, never dropped.
  function tex(source, display) {
    const katex = window.katex || globalThis.katex;
    if (katex?.renderToString) {
      try { return katex.renderToString(String(source), {displayMode: display, throwOnError: false, output: 'htmlAndMathml'}); } catch (_) {}
    }
    return `<code class="tex-fallback">${esc(source)}</code>`;
  }
  function rich(value) {
    // Code examples such as <|vision_start|> are data, never HTML.
    return String(value ?? '').split(/(\\\([\s\S]+?\\\)|`[^`\n]+`)/).map((part,i) => {
      if (i % 2 === 0) return esc(part);
      if (part.startsWith('`')) return '<code class="inline-source">'+esc(part.slice(1,-1))+'</code>';
      return tex(part.slice(2,-2), false);
    }).join('');
  }
  function figureMarkup(figure) {
    if (!figure?.src) return '';
    const caption = figure.caption ? `<span>${rich(figure.caption)}</span>` : '';
    const credit = figure.source ? `<small>图源：${esc(figure.source)}</small>` : '';
    const size = Number.isInteger(figure.width) && Number.isInteger(figure.height) ? ` width="${figure.width}" height="${figure.height}"` : '';
    return `<figure class="lesson-figure"><button data-viewer type="button" class="view-figure" aria-haspopup="dialog"><img src="${esc(safeUrl(figure.src))}" alt="${esc(figure.alt || figure.caption || '')}"${size} loading="lazy" decoding="async"><span>放大查看 ⤢</span></button>${caption || credit ? `<figcaption>${caption}${credit}</figcaption>` : ''}</figure>`;
  }
  // Move the live diagram into a dialog and put it back unchanged. The
  // controls, keyboard handlers and simulation state survive a closer look.
  let dismissViewer;
  function showViewer(trigger) {
    const figure = trigger.closest('.lesson-figure');
    const lab = trigger.closest('.geometry-lab');
    if (!figure && !lab) return;
    if (typeof HTMLDialogElement === 'undefined') {
      if (figure) window.open(figure.querySelector('img').src, '_blank', 'noopener');
      return;
    }
    const dialog = document.createElement('dialog');
    dialog.className = 'reader-viewer';
    dialog.setAttribute('aria-label', figure ? '原课插图' : '交互图解');
    dialog.innerHTML = `<nav aria-label="图像大小">
      <button type="button" class="viewer-out" aria-label="缩小">−</button>
      <button type="button" class="viewer-fit" title="恢复适合窗口的大小" aria-label="适合窗口">适应窗口</button>
      <button type="button" class="viewer-in" aria-label="放大">＋</button>
      <output aria-label="相对窗口宽度"></output>
      <button type="button" class="viewer-close" autofocus>关闭</button>
    </nav><div class="viewer-body"></div>`;
    const body = dialog.querySelector('.viewer-body');
    const placeholder = document.createElement('div');
    if (lab) {
      placeholder.style.height = `${lab.offsetHeight}px`;
      lab.replaceWith(placeholder);
      body.append(lab);
    } else {
      const area = document.createElement('div');
      area.className = 'viewer-image';
      const image = figure.querySelector('img').cloneNode();
      image.loading = 'eager';
      area.append(image);
      body.append(area);
      const caption = figure.querySelector('figcaption');
      if (caption) body.append(caption.cloneNode(true));
    }
    const area = body.querySelector('.geometry-canvas, .viewer-image');
    area.tabIndex = 0;
    area.setAttribute('role','group');
    area.setAttribute('aria-label','放大后可用方向键或滑动查看画面');
    root.append(dialog);
    dialog.showModal();
    const shrink = dialog.querySelector('.viewer-out'), grow = dialog.querySelector('.viewer-in');
    let scale = 1;
    function magnify(target) {
      const midpoint = (area.scrollLeft + area.clientWidth / 2) / Math.max(1, area.scrollWidth);
      const vertical = (area.scrollTop + area.clientHeight / 2) / Math.max(1, area.scrollHeight);
      scale = Math.max(1, Math.min(5, target));
      area.style.setProperty('--image-width', `${scale * 100}%`);
      area.scrollLeft = midpoint * area.scrollWidth - area.clientWidth / 2;
      area.scrollTop = vertical * area.scrollHeight - area.clientHeight / 2;
      dialog.querySelector('output').textContent = `${Math.round(scale*100)}%`;
      shrink.disabled = scale === 1;
      grow.disabled = scale === 5;
    }
    shrink.onclick = () => magnify(scale - .5);
    grow.onclick = () => magnify(scale + .5);
    dialog.querySelector('.viewer-fit').onclick = () => magnify(1);
    dialog.querySelector('.viewer-close').onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    let closed = false;
    function restore() {
      if (closed) return;
      closed = true;
      if (lab) {
        area.removeAttribute('tabindex');
        area.removeAttribute('role');
        area.removeAttribute('aria-label');
        area.style.removeProperty('--image-width');
        placeholder.replaceWith(lab);
      }
      dialog.remove();
      dismissViewer = null;
      if (trigger.isConnected) trigger.focus({preventScroll:true});
    }
    dialog.addEventListener('close', restore, {once:true});
    dismissViewer = () => { dialog.close(); restore(); };
    magnify(area.clientWidth < 520 ? 2 : 1);
  }
  root.addEventListener('click', event => {
    const trigger = event.target.closest?.('[data-viewer]');
    if (trigger && !dismissViewer) showViewer(trigger);
  });
  function contentSection(section, lesson, motion) {
    const paragraphs = Array.isArray(section.body) ? section.body : section.body ? String(section.body).split(/\n\n+/) : [];
    const figures = (Array.isArray(section.figures) ? section.figures : section.figure ? [section.figure] : []).map(figureMarkup).join('');
    // Optional static aids: flow (ordered steps drawn as a chain) and table ({columns, rows}).
    const flow = Array.isArray(section.flow) && section.flow.length ? `<ol class="section-flow" aria-label="${esc(String(section.title).replace(/\\\(|\\\)/g, ''))}：流程">${section.flow.map(step => `<li>${rich(step)}</li>`).join('')}</ol>` : '';
    const math = Array.isArray(section.math) && section.math.length ? `<div class="math-block">${section.math.map(line => `<div class="math-line">${tex(line, true)}</div>`).join('')}</div>` : '';
    const table = section.table?.columns?.length ? `<div class="section-table"${section.interactiveTable ? ` data-interactive-table="${esc(section.interactiveTable)}"` : ''}><table><thead><tr>${section.table.columns.map(cell => `<th scope="col">${rich(cell)}</th>`).join('')}</tr></thead><tbody>${(section.table.rows || []).map(row => `<tr>${row.map(cell => `<td>${rich(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
    const source = sourceMarkup(section, lesson);
    const illustration = motion ? `<div class="motion-figure" data-motion="${esc(motion.id)}" data-part="motion" role="group" aria-label="${esc(motion.title)}"></div>` : '';
    const prose = paragraphs.map((paragraph,i) =>
      `<p>${rich(paragraph)}</p>` + (i === 0 ? illustration : '')
    ).join('');
    return `<section class="lesson-section${section.kind ? ` kind-${esc(section.kind)}` : ''}"><h2>${rich(section.title)}</h2>${prose || illustration}${figures}${flow}${math}${section.formula ? `<div class="formula-block" role="math">${esc(section.formula)}</div>` : ''}${table}${section.code ? `<pre class="code-block"><code>${esc(section.code)}</code></pre>` : ''}${section.bullets?.length ? `<ul class="takeaway-list">${section.bullets.map(item => `<li>${rich(item)}</li>`).join('')}</ul>` : ''}${source}</section>`;
  }
  function quizMarkup(lesson) {
    if (!lesson.quiz?.length) return '';
    return `<section class="quiz-panel"><h2>随堂自测</h2><p class="muted">${quizUpdated ? '题目已更新，请重新自测。' : ''}选一个答案，看看推理过程。</p>${lesson.quiz.map((question, qi) => `<div class="quiz-question" data-question="${qi}"><h3><span>${String(qi + 1).padStart(2, '0')}.</span> ${rich(question.question)}</h3><div class="quiz-options" role="group" aria-label="第 ${qi + 1} 题选项">${question.options.map((option, oi) => `<button class="quiz-option" type="button" data-question="${qi}" data-answer="${oi}" aria-pressed="false"><span>${String.fromCharCode(65 + oi)}</span><span class="quiz-option-copy">${rich(option)}</span></button>`).join('')}</div><div class="quiz-feedback" aria-live="polite"></div></div>`).join('')}</section>`;
  }
  function updateQuiz(lesson, questionIndex, answerIndex) {
    const question = lesson.quiz[questionIndex];
    if (!question || !Number.isInteger(answerIndex) || !question.options[answerIndex]) return;
    const element = main.querySelector(`.quiz-question[data-question="${questionIndex}"]`);
    if (!element) return;
    const isCorrect = Number(question.answer) === answerIndex;
    element.querySelectorAll('.quiz-option').forEach(button => {
      const index = Number(button.dataset.answer);
      button.classList.toggle('selected', index === answerIndex);
      button.classList.toggle('correct', index === Number(question.answer));
      button.classList.toggle('incorrect', index === answerIndex && !isCorrect);
      button.setAttribute('aria-pressed', String(index === answerIndex));
    });
    const feedback = element.querySelector('.quiz-feedback');
    feedback.className = `quiz-feedback ${isCorrect ? 'correct' : 'incorrect'}`;
    feedback.innerHTML = `<strong>${isCorrect ? '回答正确 ✓' : '再想一想 · 正确答案是 ' + String.fromCharCode(65 + Number(question.answer))}</strong><p>${rich(question.explanation || '')}</p>`;
  }
  // The text, references and saved notes remain usable if an optional experiment fails.
  const cleanups = [];
  function mountInteractive(registry, host, item) {
    try {
      if (!registry?.mount) throw new Error('Missing course interaction script');
      const dispose = registry.mount(host, item);
      if (typeof dispose === 'function') cleanups.push(dispose);
    } catch (error) {
      console.error(`Unable to open ${course.id}/${item.id}`, error);
      host.innerHTML = '<p class="muted" role="status">互动内容未加载。可以继续读下文，或刷新页面再试。</p>';
    }
  }

  function sourceMarkup({source, sourceRef}, lesson) {
    if (!source) return '';
    const reading = window.lessonReading?.(course.id, lesson, source, sourceRef);
    return `<p class="section-source"><span>${reading ? `<a href="${esc(safeUrl(reading.href))}" target="_blank" rel="noopener noreferrer">${esc(reading.label)} ↗</a>` : '出处'}</span>${esc(source)}</p>`;
  }

  function lessonParts(lesson) {
    const parts = [];
    const sections = lesson.sections || [];
    const visual = window.COURSE_VISUALS?.[lesson.visual];
    const code = window.COURSE_CODE?.[lesson.codeDemo];
    const activity = lesson.activity;
    const insertActivities = index => {
      if (activity && index === (activity.after ?? 0)) {
        parts.push({id: 'activity', title: activity.title, shortcut: '动手试', markup:
          `<section class="teaching-activity"><h2>${rich(activity.title)}</h2><div class="activity-body"></div>${sourceMarkup(activity, lesson)}</section>`});
      }
      if (visual && index === (lesson.visualAfter ?? 0)) {
        parts.push({id: 'visual', title: visual.title, shortcut: '图解', markup: '<div data-visual-slot></div>'});
      }
      if (code && index === (lesson.codeAfter ?? sections.length)) {
        parts.push({id: 'code', title: code.name, shortcut: '代码', markup: '<div data-code-slot></div>'});
      }
    };
    insertActivities(0);
    sections.forEach((section, index) => {
      parts.push({id: `part-${index + 1}`, title: section.title, markup: contentSection(section, lesson, lesson.motion?.section === index + 1 ? lesson.motion : null)});
      insertActivities(index + 1);
    });
    if (lesson.lab) {
      parts.push({id: 'lab', title: '动手观察', markup: `<section class="lab-panel"><h2>动手观察</h2><div data-lab="${esc(lesson.lab)}"></div></section>`});
    }
    const exercise = lesson.exercise;
    if (exercise) {
      const title = exercise.title || '动手练习';
      parts.push({id: 'exercise', title, markup:
        `<section class="exercise-panel"><h2>${rich(title)}</h2><ol>${(exercise.instructions || []).map(item => `<li>${rich(item)}</li>`).join('')}</ol>${exercise.deliverable ? `<div class="deliverable"><strong>完成标准</strong><p>${rich(exercise.deliverable)}</p></div>` : ''}</section>`});
    }
    if (lesson.quiz?.length) parts.push({id: 'quiz', title: '随堂自测', shortcut: '自测', markup: quizMarkup(lesson)});
    parts.push({id: 'review', title: '学习目标回顾', markup:
      `<section class="objectives"><h2>我能独立完成哪些事？</h2>${objectives(lesson).map((objective, i) => `<label class="objective-item"><input type="checkbox" data-objective="${i}"${state.obj[objKey(lesson, i)] ? ' checked' : ''}><span>${rich(objective)}</span></label>`).join('')}
        <div class="lesson-actions"><button type="button" class="btn primary" id="complete-lesson">${done(lesson) ? '已掌握 · 取消标记' : '标记本讲已掌握 ✓'}</button>
        <p class="muted" id="lesson-status">已掌握 ${lessonCount(lesson)} / ${objectives(lesson).length} 个目标</p></div>
      </section>`});
    return parts;
  }

  function lessonNav(lesson, parts) {
    const linkTo = (part, text) => `<a href="#lesson-${esc(lesson.id)}/${part.id}">${text}</a>`;
    const extra = [{id: 'notes', title: '学习笔记', shortcut: '笔记'}, {id: 'materials', title: '本讲资料'}];
    const contents = [...parts, ...extra];
    if (lesson.motion) {
      const after = contents.findIndex(p => p.id === 'part-' + lesson.motion.section);
      contents.splice(after+1, 0, {id:'motion', title:lesson.motion.title, shortcut:'动画'});
    }
    return `<nav class="lesson-jumps" aria-label="本讲导航">
      <details class="lesson-index-menu">
        <summary>本讲目录</summary>
        <div><a href="#lesson-${esc(lesson.id)}">回到开头 ↑</a>${contents.map(part =>
          linkTo(part, `${part.id.startsWith('part-') ? `<span>${part.id.slice(5).padStart(2, '0')}</span>` : '<span>↳</span>'}<span>${rich(part.title)}</span>`)
        ).join('')}</div>
      </details>
      <div class="jump-shortcuts">${contents.filter(part => part.shortcut).map(part => linkTo(part, esc(part.shortcut))).join('')}</div>
    </nav>`;
  }

  function lessonPage(lesson) {
    state.resume = lesson.id;
    state.resumeAt = Date.now();
    save();
    const index = lessons.indexOf(lesson);
    const previous = lessons[index - 1]; const next = lessons[index + 1];
    const module = modules.find(item => item.id === lesson.module);
    const parts = lessonParts(lesson);
    const materials = lesson.resources || [];
    main.innerHTML = `<header class="lesson-header chapter-head">
      <div class="lesson-breadcrumb"><a href="#overview">课程总览</a><span>/</span><span>${esc(module?.title || course.code)}</span><span>/</span><span>第 ${esc(lesson.id)} 讲</span></div>
      <h1 class="lesson-title">${esc(lesson.title)}</h1>
      <p class="lesson-original">${esc(lesson.originalTitle || '')}${lesson.date ? ` · <time datetime="${esc(lesson.date)}">${esc(lesson.date)}</time>` : ''}</p>
      <p class="lesson-summary">${rich(lesson.summary)}</p>
      ${lesson.sourceStatus ? `<p class="source-status" role="note"><strong>资料说明</strong>${esc(lesson.sourceStatus)}</p>` : ''}
    </header>
    ${lessonNav(lesson, parts)}
    <div class="lesson-body">
      <div class="lesson-content" data-lesson-id="${esc(lesson.id)}">${parts.map(part => `<div data-part="${part.id}">${part.markup}</div>`).join('')}</div>
      <aside class="lesson-aside">
        <section class="aside-panel notebook" data-part="notes">
          <h2><label for="lesson-note">学习笔记</label></h2>
          ${lesson.notePrompt ? `<p id="note-prompt">${rich(lesson.notePrompt)}</p>` : ''}
          <textarea id="lesson-note" class="note-input"${lesson.notePrompt ? ' aria-describedby="note-prompt"' : ''} placeholder="写下你的观察…">${esc(state.notes[lesson.id] || '')}</textarea>
          <p class="note-status" role="status">${storageAvailable ? '自动保存在当前浏览器' : '浏览器存储不可用，请自行复制保存'}</p>
        </section>
        <section class="aside-panel reading-list" data-part="materials">
          <h2>本讲资料${materials.length ? ` · ${materials.length}` : ''}</h2>
          <div class="resource-links">${materials.map(resource => resourceCard(resource, true)).join('') || '<p class="muted">更多原始资料见课程资料库。</p>'}</div>
          <a class="text-link" href="#resources">完整资料库 ↗</a>
        </section>
      </aside>
    </div>
    <nav class="lesson-pagination" aria-label="相邻讲次">${previous ? `<a class="prev-next" href="#lesson-${esc(previous.id)}"><span>← 上一讲 / ${esc(previous.id)}</span><strong>${esc(previous.title)}</strong></a>` : '<a class="prev-next" href="#overview"><span>← 返回</span><strong>课程总览</strong></a>'}${next ? `<a class="prev-next" href="#lesson-${esc(next.id)}"><span>下一讲 / ${esc(next.id)} →</span><strong>${esc(next.title)}</strong></a>` : '<a class="prev-next" href="#overview"><span>回顾学习路径 →</span><strong>返回课程总览</strong></a>'}</nav>${footer()}`;
    const host = main.querySelector('.activity-body');
    if (host) mountInteractive(window.COURSE_STUDIO, host, lesson);
    const illustration = main.querySelector('.motion-figure');
    if (illustration) {
      mountInteractive(window.COURSE_MOTION, illustration, lesson);
      // The preceding paragraph is above the viewport on a direct /motion visit.
      const question = document.createElement('h3');
      question.className = 'motion-prompt';
      question.textContent = lesson.motion.prompt || lesson.motion.title;
      illustration.prepend(question);
    }
    main.querySelectorAll('[data-objective]').forEach(input => input.addEventListener('change', () => {
      state.obj[objKey(lesson, Number(input.dataset.objective))] = input.checked;
      save(); updateProgress();
    }));
    main.querySelector('#complete-lesson').addEventListener('click', () => {
      const checked = !done(lesson);
      objectives(lesson).forEach((_, i) => { state.obj[objKey(lesson, i)] = checked; });
      main.querySelectorAll('[data-objective]').forEach(input => { input.checked = checked; });
      save(); updateProgress();
    });
    main.querySelector('#lesson-note').addEventListener('input', event => {
      state.notes[lesson.id] = event.target.value; save();
      main.querySelector('.note-status').textContent = storageAvailable ? '已自动保存 · 仅当前浏览器' : '浏览器存储不可用，请自行复制保存';
    });
    main.querySelectorAll('[data-answer]').forEach(button => button.addEventListener('click', () => {
      const qi = Number(button.dataset.question); const ai = Number(button.dataset.answer);
      const quizKey = `L${lesson.id}`;
      const answers = state.quiz[quizKey]?.answers || {};
      answers[qi] = ai;
      state.quiz[quizKey] = {answers}; save(); updateQuiz(lesson, qi, ai);
    }));
    const savedAnswers = state.quiz[`L${lesson.id}`]?.answers || {};
    Object.entries(savedAnswers).forEach(([qi, ai]) => updateQuiz(lesson, Number(qi), Number(ai)));
    if (typeof window.initCourseLabs === 'function') window.initCourseLabs(main);
    document.dispatchEvent(new CustomEvent('course:render', {detail: {course: course.id, lesson: lesson.id, container: main}}));
  }
  function updateProgress() {
    root.querySelector('#progress-caption').textContent = `${currentCount()} / ${totalObjectives} 个目标`;
    root.querySelector('#progress-percent').textContent = `${currentPercent()}%`;
    const bar = root.querySelector('.progress-track');
    bar.setAttribute('aria-valuenow', String(currentPercent())); bar.firstElementChild.style.width = `${currentPercent()}%`;
    root.querySelectorAll('[data-lesson]').forEach(anchor => {
      const lesson = lessons.find(item => item.id === anchor.dataset.lesson);
      anchor.classList.toggle('done', done(lesson));
      anchor.querySelector('.nav-num').textContent = done(lesson) ? '✓' : lesson.id;
    });
    if (activeLesson) {
      main.querySelector('#complete-lesson').textContent = done(activeLesson) ? '已掌握 · 取消标记' : '标记本讲已掌握 ✓';
      main.querySelector('#lesson-status').textContent = `已掌握 ${lessonCount(activeLesson)} / ${objectives(activeLesson).length} 个目标`;
    }
  }
  function closeIndex() {
    const menu = main.querySelector('.lesson-index-menu[open]');
    if (menu) menu.open = false;
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      main.querySelector('.lesson-index-menu[open] summary')?.focus();
      closeIndex();
    }
  });
  document.addEventListener('click', event => {
    if (!event.target.closest?.('.lesson-index-menu summary')) closeIndex();
  });
  // Keep the experiment's live state, including edits in a code cell, for
  // navigation within the same lesson. Repeating the same jump scrolls again.
  root.addEventListener('click', event => {
    const href = event.target.closest?.('a[href^="#"]')?.getAttribute('href');
    if (!event.defaultPrevented && href && href === location.hash &&
        !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      render();
    }
  });

  function render(initial = false) {
    dismissViewer?.();
    const hash = location.hash.slice(1);
    const jump = /^(lesson-[\w-]+|overview)\/(visual|motion|code|lab|activity|part-\d+|quiz|exercise|review|notes|materials|path)$/.exec(hash);
    const nextRoute = jump ? jump[1] : hash || 'overview';
    const changed = route !== nextRoute;
    route = nextRoute;
    activeLesson = route.startsWith('lesson-') ? lessons.find(lesson => lesson.id === route.slice(7)) : null;
    closeIndex();
    if (changed) {
      for (const dispose of cleanups.splice(0)) {
        try { dispose(); } catch (error) { console.error(error); }
      }
      if (activeLesson) lessonPage(activeLesson);
      else if (route === 'resources') resourcePage();
      else if (route === 'overview') overview();
      else main.innerHTML = `<section class="empty-state"><h1>没有找到这一讲</h1><p>链接可能已经更新。请从课程目录重新选择。</p><a class="btn primary" href="#overview">返回课程总览</a></section>${footer()}`;
      root.querySelectorAll('.course-nav a').forEach(anchor => {
        const selected = anchor.getAttribute('href') === `#${route}`;
        anchor.classList.toggle('active', selected);
        if (selected) anchor.setAttribute('aria-current', 'page'); else anchor.removeAttribute('aria-current');
      });
      document.title = `${activeLesson ? activeLesson.title : route === 'resources' ? '原始资料库' : course.title} · ${course.code} · Keep Learning Lab`;
    }
    closeMenu();
    if (activeLesson) {
      main.querySelectorAll('.lesson-jumps a').forEach(anchor => {
        if (anchor.getAttribute('href') === location.hash) anchor.setAttribute('aria-current', 'location');
        else anchor.removeAttribute('aria-current');
      });
    }
    if (jump && (activeLesson || route === 'overview')) {
      const focusPart = () => {
        if (location.hash.slice(1) !== hash) return;
        const id = jump[2];
        const part = main.querySelector(`[data-part="${id}"]`);
        const panel = id === 'path' ? main.querySelector('.course-path') :
          part?.matches('section, .motion-figure') ? part : part?.querySelector('section');
        if (panel) {
          panel.id = hash;
          panel.tabIndex = -1;
          panel.focus({preventScroll: true});
          panel.scrollIntoView?.({block: 'start', behavior: 'instant'});
          if (id === 'notes') main.querySelector('#lesson-note').focus({preventScroll: true});
        } else {
          main.focus({preventScroll: true});
          window.scrollTo({top: 0, behavior: 'instant'});
        }
      };
      // On a direct visit, the visual and code scripts run after the reader.
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', focusPart, {once: true});
      else focusPart();
    } else if (!initial) {
      window.scrollTo({top: 0, behavior: 'instant'}); main.focus({preventScroll: true});
    }
  }
  window.addEventListener('hashchange', () => render());
  render(true);
})();
