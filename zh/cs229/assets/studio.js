/* CS229. Keep the arithmetic next to each construction. Only the controls and
   drawing primitives are shared. No network, stored answers or timers. */
(() => {
  'use strict';
  const experiments = Object.create(null);
  const gold = 'var(--ml-gold)', aqua = 'var(--ml-aqua)', pink = 'var(--ml-pink)';
  const lilac = 'var(--ml-lilac)', ink = 'var(--ml-text)', grid = 'var(--ml-grid)', axis = 'var(--ml-axis)';
  const fmt = (n, d = 2) => String(+n.toFixed(d)).replace('-', '−');
  const pct = (n, d = 1) => fmt(n * 100, d) + '%';
  const sum = xs => xs.reduce((a, b) => a + b, 0);
  const dot = (xs, ys) => sum(xs.map((x, i) => x * ys[i]));
  const seq = (n, f) => Array.from({length: n}, (_, i) => f(i));
  const join = (n, f) => seq(n, f).join('');
  const sq = n => n * n;
  const logistic = z => 1 / (1 + Math.exp(-z));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  // All text is from this file or computed numbers. Never evaluate input as code.
  const button = (action, text, primary = false) => `<button type="button" class="${primary ? 'ml-primary' : ''}" data-ml-do="${action}">${text}</button>`;
  const reset = button('reset', '复位');
  const actions = (...buttons) => `<div class="ml-actions">${buttons.join('')}</div>`;
  const toggle = (id, label) => `<button type="button" class="ml-toggle" data-ml-toggle="${id}">${label}</button>`;
  const options = (label, fields) => `<div role="group" aria-label="${esc(label)}"><span class="ml-label">${label}</span><div class="ml-options">${fields}</div></div>`;
  const choices = (key, label, pairs) => options(label, pairs.map(([n, text]) =>
    `<button type="button" data-ml-key="${key}" data-ml-value="${n}">${text}</button>`).join(''));
  const range = (key, label, min, max, step = 1) =>
    `<label class="ml-range"><span class="ml-label">${label}</span><span class="ml-value" aria-hidden="true"></span><input type="range" min="${min}" max="${max}" step="${step}" data-ml-range="${key}"></label>`;
  const sheet = body => `<div class="ml-sheet">${body}</div>`;
  const row = (text, value, color = ink, ratio) =>
    `<div class="ml-line"><span>${text}</span><b style="color:${color}">${value}</b>${ratio == null ? '' :
      `<div class="ml-track" aria-hidden="true"><span style="background:${color};width:${100 * Math.min(1, Math.max(ratio, 0))}%"></span></div>`}</div>`;
  const memo = text => `<div class="ml-memo">${text}</div>`;

  // SVG coordinates are in a 360-unit-wide viewport. Essential numerical
  // conclusions appear in live text as well as in the figure.
  const svg = (title, body, height = 246, width = 360) =>
    `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${body}</svg>`;
  const legend = (...items) =>
    `<div class="ml-legend">${items.map(([color, text]) => `<span style="color:${color}">${text}</span>`).join('')}</div>`;
  const line = (x, y, x1, y1, color = axis, width = 1.4, attrs = '') =>
    `<line x1="${x}" y1="${y}" x2="${x1}" y2="${y1}" stroke="${color}" stroke-width="${width}" ${attrs}/>`;
  const dash = 'stroke-dasharray="4 5"';
  const circle = (x, y, r = 5, color = gold, attrs = '') =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" ${attrs}/>`;
  const ring = (x, y, r = 7, color = gold) => circle(x, y, r, 'none', `stroke="${color}" stroke-width="2"`);
  const rect = (x, y, w, h, color, attrs = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" ${attrs}/>`;
  const label = (x, y, text, color = ink, anchor = 'middle', attrs = '') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" ${attrs}>${esc(text)}</text>`;
  const coords = pts => pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const path = (pts, color = aqua, width = 2.5, attrs = '') =>
    `<polyline points="${coords(pts)}" fill="none" stroke="${color}" stroke-width="${width}" ${attrs}/>`;
  const polygon = (pts, color, alpha = 1) =>
    `<polygon points="${coords(pts)}" fill="${color}" opacity="${alpha}"/>`;
  const arrow = (p, q, color, width = 3) => {
    const [x, y] = p, [u, v] = q, dx = u - x, dy = v - y, size = Math.hypot(dx, dy);
    if (size < 1) return ring(u, v, 4, color);
    const k = Math.min(10 / size, .6), endX = u - dx * k, endY = v - dy * k;
    return line(x, y, u - dx * k / 2, v - dy * k / 2, color, width) +
      polygon([[u, v], [endX - dy * k / 2, endY + dx * k / 2], [endX + dy * k / 2, endY - dx * k / 2]], color);
  };
  const curve = (x0, x1, f, color, width = 2.5, attrs = '') =>
    path(seq(101, i => f(x0 + (x1 - x0) * i / 100)), color, width, attrs);

  function mount(host, lesson) {
    const model = experiments[lesson.activity.model];
    if (!model) throw new Error('CS229 activity not found');
    const state = {...model.initial};
    host.innerHTML = `<div class="ml229">
      <p class="ml-intro">${model.prompt}</p>
      <div class="ml-stage${model.wide ? ' ml-wide' : ''}">
        <div class="ml-board"></div><div class="ml-inputs">${model.controls}</div>
      </div>
      <div class="ml-answer" aria-live="polite" aria-atomic="true"></div>
    </div>`;
    const board = host.querySelector('.ml-board'), answer = host.querySelector('.ml-answer');
    const views = host.querySelectorAll('[data-ml-view]');
    const handlers = model.connect ? model.connect(host, state) : {};
    const ranges = host.querySelectorAll('[data-ml-range]'), buttons = host.querySelectorAll('button');
    function paint() {
      const {picture, equation, comment, disabled = [], pressed = []} = model.draw(state);
      board.innerHTML = picture;
      views.forEach(view => { view.hidden = +view.dataset.mlView !== state.view; });
      answer.innerHTML = `<div class="ml-eq">${equation}</div><p class="ml-comment">${comment}</p>`;
      ranges.forEach(input => {
        const key = input.dataset.mlRange, value = state[key];
        if (input.value !== String(value)) input.value = String(value);
        input.parentNode.querySelector('.ml-value').textContent = fmt(value, 4);
      });
      buttons.forEach(el => {
        const {mlToggle, mlKey, mlValue, mlDo} = el.dataset;
        if (mlToggle) el.setAttribute('aria-pressed', String(!!state[mlToggle]));
        if (mlKey) el.setAttribute('aria-pressed', String(state[mlKey] === +mlValue));
        if (mlDo) el.disabled = disabled.includes(mlDo);
        if (mlDo && mlDo.startsWith('seed')) el.setAttribute('aria-pressed', String(pressed.includes(mlDo)));
      });
    }
    function set(key, value) {
      if (value === state[key]) return;
      state[key] = value;
      if (model.change) model.change(state, key);
      paint();
    }
    ranges.forEach(input => input.addEventListener('input', () => set(input.dataset.mlRange, +input.value)));
    buttons.forEach(el => el.addEventListener('click', () => {
      const {mlToggle, mlKey, mlValue, mlDo} = el.dataset;
      if (mlToggle) return set(mlToggle, !state[mlToggle]);
      if (mlKey) return set(mlKey, +mlValue);
      if (handlers[mlDo]) return handlers[mlDo]();
      if (mlDo === 'reset') Object.assign(state, model.initial);
      else model.actions[mlDo](state);
      paint();
    }));
    // Every point that can be activated by touch has a persistent matching
    // button outside the SVG, available to keyboards and assistive tech.
    board.addEventListener('click', event => {
      const spot = event.target.closest('[data-ml-spot]');
      if (spot) Array.from(buttons).find(el => (el.dataset.mlDo || el.dataset.mlToggle) === spot.dataset.mlSpot)?.click();
    });
    // Capture on the stable board, since paint replaces the SVG. Project
    // pointer coordinates onto the same discrete values as keyboard controls.
    if (model.drag) {
      board.classList.add('ml-interactive');
      const drag = event => {
        if (!board.hasPointerCapture(event.pointerId)) return;
        const matrix = board.querySelector('svg').getScreenCTM();
        if (!matrix) return;
        const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
        const values = model.drag(pt.x, pt.y, state);
        let dirty = false;
        ranges.forEach(input => {
          const key = input.dataset.mlRange;
          if (!Object.hasOwn(values, key)) return;
          // Range inputs handle clamping and rounding to their native step.
          input.value = values[key];
          if (state[key] !== +input.value) {
            state[key] = +input.value;
            dirty = true;
          }
        });
        if (dirty) paint();
      };
      board.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary || !event.target.closest('svg') ||
            event.target.closest('[data-ml-spot]')) return;
        board.setPointerCapture(event.pointerId);
        if (event.pointerType !== 'touch') drag(event);
      });
      board.addEventListener('pointermove', drag);
      board.addEventListener('pointerup', drag);
    }
    paint();
    return handlers.dispose;
  }

  const spot = (id, x, y, inner) =>
    `<g data-ml-spot="${id}">${circle(x, y, 15, 'transparent')}${inner}</g>`;

  // For a two-knob construction, choose its nearest reachable screen
  // position. When columns coincide, prefer the smallest control change.
  function nearestPair(x, y, state, limit, project) {
    let best, error = Infinity, movement = Infinity;
    for (let a = -limit; a <= limit; a += .5) {
      for (let b = -limit; b <= limit; b += .5) {
        const [u, v] = project(a, b), distance = sq(u - x) + sq(v - y);
        const change = sq(a - state.a) + sq(b - state.b);
        if (distance < error || (distance === error && change < movement)) {
          best = {a, b};
          error = distance;
          movement = change;
        }
      }
    }
    return best;
  }

  // 01 · The two columns of A are (1,1) and (1,t).
  const columnXY = (x, y) => [180 + 32 * x, 139 - 32 * y];
  experiments.columns = {
    drag: (x, y, s) => nearestPair(x, y, s, 2, (a, b) => columnXY(a + b, a + s.t * b)),
    prompt: '青、粉两段首尾相接，金环是目标。调两步的长度，或点图把白点移到最接近的落点。把第二列转到“重合”，看看还能不能碰到金环。',
    initial: {t: -1, a: 1, b: 1},
    controls: choices('t', '第二列 (1, t) 的方向', [[-1, '右下'], [0, '水平'], [1, '重合']]) +
      range('a', '第一步 x₁', -2, 2, .5) + range('b', '第二步 x₂', -2, 2, .5) +
      actions(button('best', '显示最近落点', true), reset),
    actions: {
      best(s) {
        s.b = s.t === 1 ? .5 : 1 / (1 - s.t);
        s.a = s.t === 1 ? 1 : 2 - s.b;
      }
    },
    draw({t, a, b}) {
      const u = a + b, v = a + t * b, error = sq(u - 2) + sq(v - 1);
      const xy = columnXY;
      const origin = xy(0, 0), step = xy(a, a), end = xy(u, v), target = xy(2, 1);
      const plot = join(9, i => line(42, 11 + i * 32, 318, 11 + i * 32, grid, 1) +
        line(52 + i * 32, 5, 52 + i * 32, 273, grid, 1)) +
        line(28, 139, 332, 139) + line(180, 6, 180, 272) +
        label(345, 144, 'x') + label(192, 18, 'y') +
        label(244, 157, 2, axis) + label(168, 112, 1, axis) +
        (t === 1 ? line(...xy(-4, -4), ...xy(4, 4), lilac, 6, 'opacity=".48"') :
          polygon([origin, xy(1, 1), xy(2, 1 + t), xy(1, t)], lilac, .2) +
          path([origin, xy(1, 1), xy(2, 1 + t), xy(1, t), origin], lilac, 1.5, dash)) +
        line(...end, ...target, gold, 2, dash) +
        circle(...origin, 4, ink) + arrow(origin, step, aqua, 4) + arrow(step, end, pink, 4) +
        circle(...end, 3.8, ink) + circle(...end, 18, 'transparent', 'class="ml-grip"') + ring(...target, 9, gold) + label(266, 96, '(2, 1)', gold, 'start');
      const comment = t === 1
        ? (error === .5 ? '<strong>最近了，仍有半格的横差与纵差。</strong> ' : '调到 x₁ + x₂ = 1.5 试试。') +
          '两列重合，所有落点都在对角线上。让第一步多走 0.5、第二步少走 0.5，落点不变。'
        : error === 0 ? '<strong>正中目标。</strong> 两列方向独立，系数也只有这一组。切换到“重合”，看紫色的单位平行四边形变成什么。'
        : '让横坐标与纵坐标分别等于 2 和 1。紫色平行四边形的面积是 ' + (1 - t) + '，两列还能张成整个平面。';
      return {
        picture: svg(`落点 (${u}, ${v})，目标 (2,1)`, plot, 278) +
          legend([aqua, '━ 第一列 × x₁'], [pink, '━ 第二列 × x₂'], [gold, '○ 目标']),
        equation: `Ax = (x₁ + x₂, x₁ + t x₂) = <b>(${fmt(u)},&nbsp;${fmt(v)})</b><br>秩 ${t === 1 ? 1 : 2}　det A = ${fmt(t - 1)}　误差平方 = ${fmt(error)}`,
        comment
      };
    }
  };

  // 02 · Weighted least squares over the five examples printed on page 1.
  const houses = [[2.104, 400], [1.6, 330], [2.4, 369], [1.416, 232], [3, 540]];
  function houseFit(q, tau) {
    const weights = houses.map(([x]) => Math.exp(-.5 * sq((x - q) / tau)));
    const avg = f => sum(houses.map((p, i) => weights[i] * f(...p))) / sum(weights);
    const mx = avg(x => x), my = avg((x, y) => y);
    const slope = avg((x, y) => (x - mx) * (y - my)) / avg(x => sq(x - mx));
    return {estimate: x => my + slope * (x - mx), weights, slope};
  }
  const houseX = n => 51 + 157 * (n - 1.3);
  experiments.localFit = {
    drag: x => ({q: 1.3 + (x - 51) / 157}),
    prompt: '一个点越大，它在这次拟合里的权重就越高。在图上把查询面积移到 2.8，再把带宽放大，比较实线和虚线给出的估价。',
    initial: {q: 2.104, tau: .35},
    controls: range('q', '面积（千平方英尺）', 1.4, 3, .001) + range('tau', '带宽 τ', .15, 2, .05) +
      actions(button('near', '只重视近邻'), button('far', '放宽范围'), reset),
    actions: {near: s => { s.tau = .15; }, far: s => { s.tau = 2; }},
    draw({q, tau}) {
      const local = houseFit(q, tau), global = houseFit(q, Infinity);
      const x = houseX, y = n => 212 - (n - 150) * .38;
      const fit = (f, color, attrs) => line(x(1.3), y(f(1.3)), x(3.1), y(f(3.1)), color, 2.5, attrs);
      const plot = label(46, 20, '千美元', ink, 'start') +
        [200, 300, 400, 500, 600].map(n => line(43, y(n), 345, y(n), grid, 1) + label(36, y(n) + 5, n, ink, 'end')).join('') +
        [1.5, 2, 2.5, 3].map(n => label(x(n), 235, n)).join('') +
        '<defs><clipPath id="ml229-local"><rect x="43" y="23" width="302" height="189"/></clipPath></defs>' +
        '<g clip-path="url(#ml229-local)">' + fit(global.estimate, lilac, dash) + fit(local.estimate, aqua, '') + '</g>' +
        line(x(q), 212, x(q), y(local.estimate(q)), gold, 1.8, dash) + line(43, 212, 345, 212) +
        houses.map(([u, v], i) => circle(x(u), y(v), 4 + 8 * Math.sqrt(local.weights[i]), aqua, 'opacity=".52"') + circle(x(u), y(v), 2.7, ink)).join('') +
        ring(x(q), y(local.estimate(q)), 7, gold);
      const best = local.weights.indexOf(Math.max(...local.weights));
      return {
        picture: svg(`五套房。查询 ${q}，局部拟合 ${fmt(local.estimate(q))} 千美元`, plot) +
          legend([aqua, '━ 局部'], [lilac, '┄ 全局'], [gold, '○ 本次估价']),
        equation: `局部 <b>${fmt(local.estimate(q), 1)}</b> 千美元　全局 ${fmt(global.estimate(q), 1)} 千美元<br>最近的 ${houses[best][0] * 1000} 平方英尺那套，权重 ${fmt(local.weights[best], 4)}`,
        comment: tau > 1 ? '五套房的权重越来越接近。带宽趋向无穷大时，它们的权重都会趋近 1，两条直线重合。' :
          '这条实线只为当前金环服务。换一个查询位置，就得为同样的五套房重新分配权重。极小的带宽可能让斜率过度依赖一两套房。'
      };
    }
  };

  // 03 · Both optimizers start at zero. Compare their actual iterates.
  experiments.newton = {
    prompt: '横轴是分数 θ，曲线画的是对数似然的导数。金线是切线，落到横轴的位置就是牛顿法的下一步。紫点记录步长为 1 的梯度上升。',
    initial: {k: 2, n: 0},
    controls: choices('k', '三封邮件的真实标签', [[2, '1、1、0'], [3, '1、1、1']]) +
      actions(button('step', '两种方法各走一步', true), button('back', '退一步'), reset),
    change(s) { s.n = 0; },
    actions: {step: s => { s.n++; }, back: s => { s.n--; }},
    draw({k, n}) {
      const f = u => k - 3 * logistic(u);
      const d = u => -3 * logistic(u) * (1 - logistic(u));
      let t = 0, g = 0;
      for (let i = 0; i < n; i++) { t -= f(t) / d(t); g += f(g); }
      const next = t - f(t) / d(t), high = k === 3 ? 9 : 1.45;
      const x = u => 42 + (u / high) * 292, y = v => (k === 3 ? 198 - 92 * v : 137 - 152 * v);
      const plot = label(19, 21, 'ℓ′(θ)', ink, 'start') + line(42, 26, 42, 222) + line(15, y(0), 342, y(0)) +
        label(337, y(0) + 23, 'θ') + label(34, y(0) + 19, '0') +
        (k === 2 ? line(x(Math.log(2)), 30, x(Math.log(2)), 220, axis, 1.2, dash) +
          label(x(Math.log(2)), 21, 'ln 2') : '') +
        curve(0, high, u => [x(u), y(f(u))], aqua, 3) +
        line(x(t), y(f(t)), x(next), y(0), gold, 3, 'class="ml-step"') +
        circle(x(t), y(f(t)), 5, gold) + ring(x(next), y(0), 7, gold) +
        circle(x(g), y(0), 3.5, lilac);
      return {
        picture: svg(`步数 ${n}，切线与横轴相交于 ${fmt(next, 6)}`, plot, 236) +
          legend([aqua, 'ℓ′'], [gold, '○ 下个 θ'], [lilac, '● 梯度上升']),
        equation: `第 ${n} 步　牛顿法 θ = <b>${fmt(t, 6)}</b>　梯度上升 θ = ${fmt(g, 6)}<br>ℓ′(θ) = ${k} − 3g(θ)　下一步 θ ≈ ${fmt(next, 6)}`,
        comment: k === 3 ? '三个标签全为 1，导数在任何有限位置都为正。切线的交点向右跑，似然逼近上界却始终到不了。' :
          (n >= 2 ? '牛顿法已把分数送到 ln 2 附近。把标签换成三个 1，看看求根的前提还在不在。' :
            '令导数等于 0 就得到 g(θ) = 2/3。沿金色切线预测下一步的位置，再判断它落在 ln 2 的哪一侧。'),
        disabled: [n === 0 && 'back', n === 6 && 'step']
      };
    }
  };

  // 04 · A distribution over three classes is one point in a simplex.
  const vertices = [[180, 43], [53, 206], [307, 206]];
  function simplex(a, b, c) {
    const scores = [a + c, b + c, c];
    const weights = scores.map(v => Math.exp(v - Math.max(...scores)));
    const p = weights.map(v => v / sum(weights));
    return {scores, p, point: [0, 1].map(j => dot(p, vertices.map(v => v[j])))};
  }
  experiments.simplex = {
    drag: (x, y, s) => nearestPair(x, y, s, 3, (a, b) => simplex(a, b, s.c).point),
    prompt: '点的位置等于三个顶点按概率加权的平均。点一下三角形，分数会调到最接近的组合。让“私人”概率超过一半，再给三类同加 10。看点是否移动。',
    initial: {a: 1, b: 0, c: 0},
    controls: range('a', '垃圾相对工作', -3, 3, .5) + range('b', '私人相对工作', -3, 3, .5) +
      choices('c', '三类共同加分', [[0, '不加'], [10, '都加 10']]) +
      actions(button('even', '三类打平'), reset),
    actions: {even(s) { s.a = s.b = 0; }},
    draw({a, b, c}) {
      const {scores, p, point} = simplex(a, b, c);
      const verts = vertices, colors = [pink, aqua, lilac];
      const triangle = polygon(verts, lilac, .08) + path([...verts, verts[0]], axis, 2) +
        join(3, i => {
          const u = verts[i], v = verts[(i + 1) % 3], w = verts[(i + 2) % 3];
          const split = (t, r) => u.map((z, j) => z * t + r[j] * (1 - t));
          return line(...split(.5, v), ...split(.5, w), grid, 1.5, dash) +
            line(...split(p[i], v), ...split(p[i], w), colors[i], 1.6) + circle(...u, 5, colors[i]);
        }) +
        label(180, 25, '垃圾 ' + pct(p[0]), pink) + label(14, 232, '私人 ' + pct(p[1]), aqua, 'start') +
        label(346, 232, '工作 ' + pct(p[2]), lilac, 'end') +
        ring(...point, 8, gold) + circle(...point, 3, ink) + circle(...point, 18, 'transparent', 'class="ml-grip"');
      return {
        picture: svg(`垃圾 ${pct(p[0])}，私人 ${pct(p[1])}，工作 ${pct(p[2])}`, triangle),
        equation: `分数 (${scores.map(v => fmt(v)).join(', ')}) → 概率 <b>(${p.map(v => fmt(v, 3)).join(', ')})</b><br>私人 / 工作 = exp(${fmt(b)}) ≈ ${fmt(Math.exp(b), 3)}`,
        comment: c ? '分子和分母都乘上了 e¹⁰，点留在原地。减去最后一类的分数，就能以工作邮件为零分基准。' :
          (p[1] > .5 ? '私人邮件的概率已过半。现在只改共同加分，检查刚得到的概率比。' :
            '每一条彩线上的点，对应颜色的那一类都具有相同概率。私人分数超过其他两类后，还要让它的指数大于另外两个指数之和，概率才过半。')
      };
    }
  };

  // 05 · A Bernoulli event model multiplies both present and absent terms.
  experiments.mail = {
    prompt: '在两词词典里拼一封邮件。4 封垃圾邮件中有 3 封写了 buy，6 封正常邮件中只有 1 封写了它。两边都没出现过 nips。',
    initial: {buy: true, nips: true, smooth: false},
    controls: options('新邮件包含的词', toggle('buy', 'buy') + toggle('nips', 'nips')) +
      options('估计方法', toggle('smooth', '加一平滑')) + actions(reset),
    draw({buy, nips, smooth}) {
      const a = +smooth;
      const side = (m, count) => {
        const u = (buy ? count : m - count) + a, v = (nips ? 0 : m) + a, den = m + 2 * a;
        const joint = m / 10 * u / den * v / den;
        return {joint, product: `${m / 10} × ${u}/${den} × ${v}/${den}`};
      };
      const spam = side(4, 3), normal = side(6, 1);
      const total = spam.joint + normal.joint;
      return {
        picture: sheet(memo(`先验 × ${buy ? '有' : '无'} buy × ${nips ? '有' : '无'} nips`) +
          row('垃圾邮件', spam.product, pink) + row('联合概率', fmt(spam.joint, 5), pink, spam.joint) +
          row('正常邮件', normal.product, aqua) + row('联合概率', fmt(normal.joint, 5), aqua, normal.joint) +
          memo('两条色带都以概率 1 为满格。')),
        equation: total ? `垃圾邮件后验 = ${fmt(spam.joint, 5)} / ${fmt(total, 5)} ≈ <b>${pct(spam.joint / total, 2)}</b>` :
          '垃圾邮件后验 = 0 / 0　<b>无法归一化</b>',
        comment: total === 0 ? '两条乘积里的最后一项同时为零。先把 nips 关掉看原有证据，再把它放回去，打开加一平滑。' :
          smooth ? '每个二值特征给“出现”和“缺席”各加一次计数。两类训练集的大小不同，所以 nips 的出现概率分别为 1/6 和 1/8。' :
            '邮件没有 nips，所以两边最后一项都是 1。换成省去 buy 试试，缺席这个信息本身就很有用。'
      };
    }
  };

  // 06 · A separating horizontal line in (x, x^k) can split the number line twice.
  experiments.lift = {
    drag: (_, y) => ({h: (122 - y) / 95}),
    prompt: '金线及以上都判为正。试着只换纵坐标，让外侧两组一起升到线上方。点图可移动金线。',
    initial: {k: 1, h: .4},
    controls: choices('k', '纵坐标取什么？', [[1, 'x'], [2, 'x²'], [3, 'x³']]) +
      range('h', '金线高度 h', -.9, .9, .1) + actions(reset),
    draw({k, h}) {
      const points = [-1, -.8, -.4, 0, .4, .8, 1], power = ['', 'x', 'x²', 'x³'][k];
      const x = t => 180 + 142 * t, y = t => 122 - 95 * t;
      const decision = t => t ** k >= h, truth = t => Math.abs(t) >= .8;
      const misses = points.filter(t => decision(t) !== truth(t)).length;
      const plot = rect(23, 18, 314, y(h) - 18, gold, 'opacity=".075"') +
        line(18, y(0), 342, y(0)) + line(x(0), 16, x(0), 223) +
        label(193, 21, power, ink, 'start') + label(344, y(0) + 19, 'x') +
        curve(-1.04, 1.04, t => [x(t), y(t ** k)], lilac, 2.5) +
        line(18, y(h), 342, y(h), gold, 2.4, dash) +
        line(18, y(h), 342, y(h), 'transparent', 22, 'class="ml-grip"') +
        points.map(t => {
          const u = x(t), v = y(t ** k), c = truth(t) ? aqua : pink;
          return line(u, v, u, 240, axis, 1, dash) + circle(u, 240, 4.5, c) +
            (truth(t) !== decision(t) ? ring(u, v, 14, gold) : '') +
            circle(u, v, 9.5, c) + label(u, v + 5.3, truth(t) ? '+' : '−', '#0d192a');
        }).join('');
      return {
        picture: svg(`纵坐标 ${power}，误判 ${misses} 个。下沿是七个原坐标。`, plot, 254) +
          legend([aqua, '+ 正'], [pink, '− 负'], [gold, '○ 误判']),
        equation: `φ(x) = (x, ${power})　判正条件 ${power} ≥ ${fmt(h)}<br>分对 <b>${7 - misses} / 7</b>　K(x, z) = xz + (xz)${['', '', '²', '³'][k]}`,
        comment: k === 2 ? (misses ? '看中间三个点里最高的高度和外侧四个点里最低的高度。金线应该夹在这两个数之间。' :
          '中间一组最高为 0.16，外侧最低为 0.64。只要 0.16 < h ≤ 0.64，金线就能隔开两组。换回原坐标，正类落在数轴两端。') :
          '底部七个点保留原来的次序。高度随 x 单调增加，一条水平线至多改变一次判别结果。这组标签却有两次变化。'
      };
    }
  };

  // 07 · With opposite labels the equality constraint forces α1 = α2.
  experiments.dual = {
    drag: x => ({a: (x - 33) / 1176}),
    prompt: '两点分别在 −2 和 2，标签为负和正。等式约束要求两个乘子同步移动。滑动金点寻找最高处，再把上限 C 压到顶点左侧。',
    initial: {c: .25, a: .075},
    controls: range('a', '同步移动 α₁ 与 α₂', 0, .25, .025) +
      choices('c', '每个乘子的上限 C', [[.25, '0.25'], [.125, '0.125'], [.05, '0.05']]) +
      actions(button('clip', '取可行段最高点', true), reset),
    actions: {clip(s) { s.a = Math.min(s.c, 1 / 8); }},
    draw({c, a}) {
      const x = u => 33 + 1176 * u, y = u => 199 - 1160 * u, w = u => 2 * u - 8 * sq(u);
      const best = Math.min(c, .125), feasible = a <= c;
      const plot = rect(x(0), 38, x(c) - x(0), 161, aqua, 'opacity=".07"') +
        line(33, 22, 33, 199) + line(33, 199, 338, 199) +
        label(19, 20, 'W', ink, 'start') + label(345, 222, 'α') +
        label(x(0), 222, '0') + label(x(.125), 222, '1/8') +
        curve(0, .25, u => [x(u), y(w(u))], axis, 2.5, dash) +
        curve(0, c, u => [x(u), y(w(u))], aqua, 3.5) +
        line(x(c), 37, x(c), 199, pink, 2, dash) + label(x(c), 27, 'C', pink) +
        line(x(a), y(w(a)), x(a), 199, gold, 1.5, dash) + circle(x(a), y(w(a)), 6, gold);
      return {
        picture: svg(`α 为 ${a}，上限 ${c}。${feasible ? '可行' : '超出上限'}`, plot, 237) +
          legend([aqua, '━ 可行段'], [gold, '● 当前 α'], [pink, '┆ 上限']),
        equation: `α₁ = α₂ = ${fmt(a, 3)}　−α₁ + α₂ = 0<br>W(α) = 2α − 8α² = <b>${fmt(w(a), 4)}</b>　${feasible ? '可行' : '超出上限'}`,
        comment: !feasible ? '两个乘子相等，但都超过了 C。把金点往左移到实线上，才能得到可行解。' :
          a === best ? `<strong>到达可行段最高点。</strong> 取对称解 b = 0，w = 4α = ${fmt(4 * a)}。两个样本的函数间隔都是 ${fmt(8 * a)}，${c < .125 ? '都小于 1，却仍然分对了。' : '都压在间隔边界上。'}` :
            `抛物线的斜率 2 − 16α = ${fmt(2 - 16 * a)}。只要沿着${a < best ? '右' : '左'}侧还能找到更高的可行点，就有改进空间。`
      };
    }
  };

  // 08 · Reverse-mode derivatives, checked with central differences.
  experiments.backprop = {
    prompt: '输入固定为 1，两个单元都用 sigmoid。先沿青色箭头读预测，再逐段反传。试着把第二个权重换成 0，找出误差停下来的位置。',
    initial: {u: .5, v: 1, y: 1, stage: 0},
    controls: actions(button('step', '反传一段', true), button('end', '核对梯度')) +
      choices('v', '第二个权重 w₂', [[1, '1'], [0, '0'], [-1, '−1']]) +
      choices('u', '第一个权重 w₁', [[.5, '0.5'], [6, '6']]) +
      choices('y', '真实标签 y', [[1, '1'], [0, '0']]) + actions(reset),
    actions: {step: s => { s.stage++; }, end: s => { s.stage = 3; }},
    draw({u, v, y, stage}) {
      const h = logistic(u), p = logistic(v * h);
      const loss = w => -Math.log(y ? logistic(v * logistic(w)) : 1 - logistic(v * logistic(w)));
      const epsilon = 1e-4, diff = (loss(u + epsilon) - loss(u - epsilon)) / (2 * epsilon);
      const delta = p - y, grad = delta * v * h * (1 - h);
      const node = (x, title, value) => circle(x, 81, 33, grid) + ring(x, 81, 33, aqua) +
        label(x, 29, title) + label(x, 86, fmt(value, 3), aqua);
      const plot = node(45, '输入', 1) + node(180, '隐藏', h) + node(315, '预测', p) +
        arrow([80, 81], [145, 81], aqua) + arrow([215, 81], [280, 81], aqua) +
        label(113, 65, 'w₁') + label(248, 65, 'w₂') +
        (stage === 0 ? line(50, 154, 310, 154, axis, 1.6, dash) +
          label(45, 179, 'w₁ 梯度', ink) + label(180, 179, '隐藏导数', ink) + label(315, 179, '输出误差', ink) : '') +
        (stage >= 1 ? line(315, 119, 315, 154, gold, 2) + label(315, 176, fmt(delta, 4), gold) : '') +
        (stage >= 2 ? arrow([315, 154], [180, 154], gold) + label(245, 139, '× w₂', gold) +
          label(180, 176, fmt(delta * v, 4), gold) : '') +
        (stage >= 3 ? arrow([180, 154], [45, 154], gold) + label(112, 139, '× σ′ × 1', gold) +
          label(45, 176, fmt(grad, 4), gold) : '') +
        label(180, 214, ['前向计算完成', '输出误差', '经过第二个权重', '回到第一个权重'][stage], stage ? gold : aqua);
      const eqs = [
        `预测 = σ(w₂ · σ(w₁)) ≈ <b>${fmt(p, 6)}</b>　损失 ≈ ${fmt(loss(u), 6)}`,
        `输出误差 = 预测 − 标签 = ${fmt(p, 6)} − ${y} ≈ <b>${fmt(delta, 6)}</b>`,
        `对隐藏激活的导数 = ${fmt(delta, 6)} × (${fmt(v)}) ≈ <b>${fmt(delta * v, 6)}</b>`,
        `∂L/∂w₁ ≈ ${fmt(delta * v, 6)} × ${fmt(h * (1 - h), 6)} × 1 ≈ <b>${fmt(grad, 6)}</b><br>中心差分（步幅 0.0001）≈ ${fmt(diff, 6)}`
      ];
      return {
        picture: svg(`预测 ${fmt(p, 3)}，标签 ${y}。反传进度 ${stage}/3`, plot, 232),
        equation: eqs[stage],
        comment: stage < 2 ? '按“反传一段”，点亮接下来要相乘的因子。金色数值表示沿每段传回去的导数。' :
          v === 0 ? '第二个权重为 0，改变第一个权重无法影响预测。此时输出仍有误差，第一层梯度却恰好为 0。' :
          u === 6 ? '隐藏激活接近 1，sigmoid 导数很小。信号穿过它后明显减弱。' :
            `第一层梯度为${grad < 0 ? '负，下降一步会增大' : '正，下降一步会减小'} w₁。把 w₂ 反号，再检查这个方向。`,
        disabled: stage === 3 ? ['step', 'end'] : []
      };
    }
  };

  // 09 · Thresholds after examples 4 and 6 reproduce the two splits in the notes.
  const sortedLabels = [1, 0, 1, 1, 0, 1, 0, 0];
  function splitScore(k) {
    function leaf(ys) {
      const n = ys.length, pos = sum(ys), neg = n - pos;
      const term = p => p === 0 ? 0 : -p * Math.log2(p);
      return {n, pos, neg, wrong: Math.min(pos, neg), entropy: term(pos / n) + term(neg / n)};
    }
    const a = leaf(sortedLabels.slice(0, k)), b = leaf(sortedLabels.slice(k));
    return {a, b, error: (a.wrong + b.wrong) / 8, gain: 1 - (a.entropy * a.n + b.entropy * b.n) / 8};
  }
  experiments.tree = {
    drag: (x, y, s) => ({k: s.show && y > 180 ? (x - 12) / 42 : (x - 20) / 40}),
    prompt: '八个样本按特征值从小到大排好。金线是阈值，左右各自按多数投票。点图移动金线，试着切出一个纯叶子。',
    initial: {k: 4, show: false},
    controls: range('k', '切在第几个点后？', 1, 7) + actions(button('a', '切分 A'), button('b', '切分 B')) +
      actions(toggle('show', '比较七个位置'), reset),
    actions: {a: s => { s.k = 4; }, b: s => { s.k = 6; }},
    draw({k, show}) {
      const {a, b, error, gain} = splitScore(k);
      const pivot = 20 + 40 * k;
      const leaf = (x, item) => line(pivot, 72, x, 96, axis, 2) +
        rect(x - 73, 96, 146, 75, grid, 'rx="6"') +
        label(x, 118, `${item.pos} 正　${item.neg} 负`) +
        label(x, 139, `熵 ${fmt(item.entropy, 3)}`, aqua) +
        label(x, 160, `错 ${item.wrong} 个`, pink);
      const plot = sortedLabels.map((t, i) => circle(40 + i * 40, 40, 14, t ? aqua : pink) +
        label(40 + i * 40, 46, t ? '+' : '−', '#0d192a')).join('') +
        line(pivot, 12, pivot, 72, gold, 3) + leaf(91, a) + leaf(269, b) +
        (show ? join(7, i => {
          const score = splitScore(i + 1), h = score.gain * 165;
          return rect(43 + 42 * i, 264 - h, 22, h, k === i + 1 ? gold : aqua, 'rx="2"') +
            label(54 + 42 * i, 285, i + 1);
        }) + line(34, 264, 325, 264) + label(180, 197, '各切分位置的熵增益') : '');
      return {
        picture: svg(`切在第 ${k} 个样本后。左侧 ${a.pos} 正 ${a.neg} 负，右侧 ${b.pos} 正 ${b.neg} 负`, plot, show ? 298 : 185),
        equation: `错分率 = (${a.wrong} + ${b.wrong}) / 8 = <b>${pct(error)}</b><br>熵增益 = 1 − (${k}/8 × ${fmt(a.entropy, 4)} + ${8 - k}/8 × ${fmt(b.entropy, 4)}) ≈ <b>${fmt(gain, 4)}</b>`,
        comment: k === 6 ? '右边只剩两个负类，熵降到了 0。和第 4 个点后切开相比，同样分错两个，切分后的加权熵却更小。' :
          k === 4 ? '两个叶子各错一个。把金线往右移两个位置，算算是否能在不多犯错的情况下留下一个纯叶子。' :
            '一个纯叶子还不够，要把两侧的熵按样本数加权。点开“比较七个位置”，找到最高的那一刀。'
      };
    }
  };

  // 10 · Fit the polynomial afresh on each training fold. Orthogonalize
  // columns using only training rows, then evaluate on all x coordinates.
  const foldX = seq(20, i => 2 * i / 19 - 1);
  const foldY = [-.28, -.46, -.09, .15, .4, .04, -.19, -.27, .26, .57, .1, -.43, -.34, .56, .07, -.61, -.03, -.41, -.22, -.17]
    .map((noise, i) => 1 + 2 * sq(foldX[i]) + noise);
  const foldOrder = [6, 11, 0, 9, 19, 12, 1, 16, 3, 18, 2, 14, 17, 5, 4, 8, 13, 7, 15, 10];
  function fitFold(degree, count, j) {
    const size = count === 1 ? 6 : 20 / count;
    const valid = foldOrder.slice(j * size, (j + 1) * size);
    const train = foldOrder.filter(i => !valid.includes(i));
    const basis = [];
    const allX = [...foldX, ...seq(101, i => (i - 50) / 50)];
    const allFit = allX.map(() => 0);
    for (let k = 0; k <= degree; k++) {
      let col = allX.map(x => x ** k);
      for (const q of basis) {
        const coef = sum(train.map(i => col[i] * q[i]));
        col = col.map((v, i) => v - coef * q[i]);
      }
      const norm = Math.sqrt(sum(train.map(i => sq(col[i])))), q = col.map(v => v / norm);
      basis.push(q);
      const coef = sum(train.map(i => q[i] * foldY[i]));
      q.forEach((v, i) => { allFit[i] += coef * v; });
    }
    const fit = allFit.slice(0, 20);
    const mse = ids => sum(ids.map(i => sq(fit[i] - foldY[i]))) / ids.length;
    return {valid, fit, curve: allFit.slice(20), trainMSE: mse(train), validMSE: mse(valid)};
  }
  experiments.folds = {
    prompt: '金环是本轮留出的观测，金色虚线是模型预测偏离它的距离。先把五次换成二次，看看训练误差和验证误差是否一起下降。',
    initial: {degree: 5, count: 1, j: 0},
    controls: choices('degree', '拟合曲线', [[1, '直线'], [2, '二次'], [5, '五次']]) +
      choices('count', '验证方式', [[1, '留出 30%'], [10, '十折'], [20, '留一']]) +
      actions(button('step', '下一折', true), reset),
    change(s, key) { if (key === 'count') s.j = 0; },
    actions: {step(s) { s.j = (s.j + 1) % s.count; }},
    draw({degree, count, j}) {
      const runs = seq(count, i => fitFold(degree, count, i));
      const {valid, fit, curve: fitted, trainMSE, validMSE} = runs[j];
      const average = sum(runs.map(run => run.validMSE)) / count;
      const x = t => 186 + 153 * t, y = t => 203 - 47 * t;
      const plot = line(24, y(0), 346, y(0)) +
        join(4, i => line(23, y(i + 1), 346, y(i + 1), grid, 1) + label(13, y(i + 1) + 5, i + 1)) +
        label(x(-1), 225, '−1') + label(x(0), 225, '0') + label(x(1), 225, '1') +
        path(fitted.map((v, i) => [x((i - 50) / 50), y(v)]), aqua, 2.5) +
        foldX.map((u, i) => valid.includes(i) ?
          line(x(u), y(foldY[i]), x(u), y(fit[i]), gold, 2, dash) + ring(x(u), y(foldY[i]), 6, gold) :
          circle(x(u), y(foldY[i]), 4, ink)).join('');
      return {
        picture: svg(`第 ${j + 1} 轮，训练点 ${20 - valid.length} 个，验证点 ${valid.length} 个`, plot, 237) +
          legend([ink, '● 训练 ' + (20 - valid.length)], [gold, '○ 验证 ' + valid.length], [aqua, '━ 拟合']),
        equation: `第 ${j + 1} / ${count} 轮均方误差　训练 ${fmt(trainMSE, 4)}　验证 ${fmt(validMSE, 4)}<br>${count === 1 ? '这一次留出' : '全部 ' + count + ' 折平均'}的验证误差 = <b>${fmt(average, 4)}</b>`,
        comment: count > 1 ? '切换到下一折，观察金环怎样轮换。平均分使用所有折的预测，每个点恰好贡献一次。' :
          degree === 5 ? '两端的金环都没参与训练。五次曲线可以贴近中间许多白点，却在边缘偏离很远。' :
          degree === 2 ? '这 20 个点来自 y = 1 + 2x² 再加固定扰动。二次模型很合适。换成十折，检验这次胜出是否只靠运气。' :
            '直线在两端明显偏低。补充同类数据也无法让一条直线弯起来。',
        disabled: count === 1 ? ['step'] : []
      };
    }
  };

  // 11 · For these three exact point configurations, axis and diagonal
  // normals suffice. Non-separability follows from the segments meeting.
  const shapes = [
    [[-1, 1], [1, 1], [1, -1]],
    [[-1, 0], [0, 0], [1, 0]],
    [[-1, 1], [1, 1], [1, -1], [-1, -1]]
  ];
  function separator(points, mask) {
    const signs = points.map((_, i) => mask & (1 << i) ? 1 : -1);
    for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (const c of [0, .5, -.5, 1, -1, 1.5, -1.5]) {
        if (points.every(([x, y], i) => signs[i] * (a * x + b * y + c) > 0)) return [a, b, c];
      }
    }
    return null;
  }
  const separating = shapes.map(points => seq(2 ** points.length, mask => separator(points, mask)));
  experiments.shatter = {
    prompt: '点击图中任一点就能翻色。金线把正负类分开，画不出金线时，观察同色点连起来的线段。试试让正方形的两个对角各占一种颜色。',
    initial: {shape: 0, mask: 5},
    controls: choices('shape', '点的位置', [[0, '三角形'], [1, '共线'], [2, '正方形']]) +
      options('翻转某个点', ['A', 'B', 'C', 'D'].map(key => button(key, key)).join('')) +
      actions(button('step', '下一种标记', true), reset),
    change(s) { s.mask = 5; },
    actions: {
      A: s => { s.mask ^= 1; }, B: s => { s.mask ^= 2; },
      C: s => { s.mask ^= 4; }, D: s => { s.mask ^= 8; },
      step: s => { s.mask = (s.mask + 1) % separating[s.shape].length; }
    },
    draw({shape, mask}) {
      const points = shapes[shape], all = separating[shape], witness = all[mask];
      const xy = ([x, y]) => [180 + 71 * x, 127 - 71 * y];
      const mark = i => (mask & (1 << i)) ? '+' : '−';
      const color = i => (mask & (1 << i)) ? aqua : pink;
      let plot = join(5, i => line(38 + i * 71, 13, 38 + i * 71, 241, grid, 1.1)) +
        join(3, i => line(15, 56 + i * 71, 345, 56 + i * 71, grid, 1.1));
      if (witness) {
        const [a, b, c] = witness;
        const endpoint = u => b ? [u, -(a * u + c) / b] : [-c / a, u];
        plot += line(...xy(endpoint(-3)), ...xy(endpoint(3)), gold, 2.5);
      } else {
        plot += line(...xy(points[0]), ...xy(points[2]), color(0), 3);
        if (shape === 2) plot += line(...xy(points[1]), ...xy(points[3]), color(1), 3);
        plot += ring(180, 127, 20, gold);
      }
      plot += points.map((p, i) => {
        const [x, y] = xy(p);
        return spot("ABCD"[i], x, y, circle(x, y, 13, color(i)) + label(x, y + 5, mark(i), '#0a1c30') +
          label(x, y + (p[1] < 0 ? 34 : -20), 'ABCD'[i], ink));
      }).join('');
      const labels = points.map((_, i) => 'ABCD'[i] + mark(i)).join('　');
      return {
        picture: svg(labels + (witness ? ' 可以分开' : ' 无法分开'), plot, 254) +
          legend([aqua, '+ 正'], [pink, '− 负'], [gold, witness ? '━ 一条可行直线' : '○ 矛盾点']),
        equation: `${labels}　<b>${witness ? '可分' : '不可分'}</b><br>这组点的全部标记中，${all.filter(Boolean).length} / ${all.length} 种可分`,
        comment: witness ? (shape === 0 ? '三角形能实现全部 8 种标记。改变位置让三点共线，看看哪一类标记会消失。' :
          '找到了一条分界线。打散要求每一种标记都有解，继续翻色，找找反例。') :
          shape === 1 ? '中间点与两端异色。线性打分在中点等于两端的平均，符号无法单独翻转。' :
            '两条对角线的中点相同。沿一条对角线平均两端分数应当非负，沿另一条却应为负。一个点不可能同时满足这两种要求。',
        disabled: shape === 2 ? [] : ['D']
      };
    }
  };

  // 12 · Replay the learner, not the answer key. Repeated examples are allowed.
  const stream = [[2, 1, 1], [-1, 2, 1], [1, -2, -1], [-2, -1, -1], [3, -1, 1], [-3, 1, -1]];
  const give = id => s => { s.history += id; };
  function perceive(a, b, i) {
    const [x, y, actual] = stream[i], score = a * x + b * y, guess = score >= 0 ? 1 : -1;
    const wrong = guess !== actual;
    return {score, guess, wrong, x, y, da: wrong ? x * actual : 0, db: wrong ? y * actual : 0};
  }
  function replay(history) {
    let a = 0, b = 0, errors = '', last;
    for (const id of history) {
      last = perceive(a, b, +id);
      if (last.wrong) {
        a += last.da; b += last.db;
        errors += 'ABCDEF'[id];
      }
    }
    return {a, b, errors, last};
  }
  // With these six fixed points a correct guess never changes the state,
  // and a mistake always increases the projection on u by at least 1.
  // Search only mistakes. The bound proved in part 4 limits depth to 10.
  function hardest(a, b) {
    let best = '';
    for (let i = 0; i < stream.length; i++) {
      const {wrong, da, db} = perceive(a, b, i);
      if (!wrong) continue;
      const path = i + hardest(a + da, b + db);
      if (path.length > best.length) best = path;
    }
    return best;
  }
  experiments.perceptron = {
    prompt: '你知道每个样本的标签，感知机要先猜才看得到。点一下就出一道题，可以重复。分数非负时它猜正类。想让它一开始就出错，该挑谁？',
    initial: {history: ''},
    controls: options('挑选下一题', stream.map(([x, y, sign], i) =>
      button('give' + i, `${'ABCDEF'[i]} ${sign === 1 ? '＋' : '−'}`)).join('')) +
      actions(button('hard', '沿最难路线出一题', true), button('undo', '撤回一题')) +
      actions(button('replay', '按代码顺序走一遍'), reset),
    actions: {
      give0: give(0), give1: give(1), give2: give(2), give3: give(3), give4: give(4), give5: give(5),
      undo(s) { s.history = s.history.slice(0, -1); }, replay(s) { s.history = '012345'; },
      hard(s) {
        const {a, b} = replay(s.history);
        s.history += hardest(a, b).slice(0, 1);
      }
    },
    draw({history}) {
      const {a, b, errors, last} = replay(history), k = errors.length;
      let snapshot = 'θ 从 (0, 0) 出发，所有样本都先猜正类。';
      if (last) {
        const {x, y, score, guess, wrong, da, db} = last;
        snapshot = `${'ABCDEF'[history.slice(-1)]} = (${fmt(x)}, ${fmt(y)})，分数 ${fmt(score)}，猜${guess > 0 ? '正' : '负'}类。`;
        snapshot += wrong ? `猜错，θ 加上 (${fmt(da)}, ${fmt(db)})。` : '猜对，不更新。';
      }
      const xy = (x, y) => [180 + 41 * x, 124 - 41 * y];
      const norm = Math.hypot(a, b);
      let plot = join(7, i => line(57 + i * 41, 12, 57 + i * 41, 236, i === 3 ? axis : grid, 1)) +
        join(5, i => line(16, 42 + i * 41, 344, 42 + i * 41, i === 2 ? axis : grid, 1));
      if (norm) plot += line(...xy(5 * b / norm, -5 * a / norm), ...xy(-5 * b / norm, 5 * a / norm), gold, 2.4) +
        arrow(xy(0, 0), xy(1.5 * a / norm, 1.5 * b / norm), lilac, 3.5);
      plot += stream.map(([x, y, sign], i) => {
        const [u, v] = xy(x, y), c = sign > 0 ? aqua : pink;
        return spot("give" + i, u, v, circle(u, v, 11, c) + label(u, v + 5, 'ABCDEF'[i], '#0a1b30') +
          (+history.slice(-1) === i && history.length ? ring(u, v, 16, ink) : ''));
      }).join('');
      const disabled = history ? [] : ['undo'];
      const solved = !hardest(a, b);
      if (solved) disabled.push('hard');
      return {
        picture: svg(`权重 (${a}, ${b})，已经猜错 ${k} 次`, plot, 248) +
          legend([aqua, '正类'], [pink, '负类'], [gold, norm ? '━ 更新后边界' : '尚无边界'], [lilac, '↗ 权重方向']),
        equation: `第 ${history.length} 题　θ = (${fmt(a)}, ${fmt(b)})　猜错 <b>${k} 次</b><br>θᵀu = ${fmt(.6 * a + .8 * b)} ≥ ${k}　‖θ‖² = ${a * a + b * b} ≤ ${10 * k}${k ? '<br>错题顺序　' + Array.from(errors).join(' → ') : ''}`,
        comment: snapshot + (solved ? (k === 5 ?
          '<strong>达到这组点的极限，五次！</strong> 现在全部能猜对。看看第 4 节怎样排除第六次错误。' :
          '现在六个点全能猜对。复位后沿最难路线逐题出，找一条能犯更多错的次序。') :
          '投影方向 u = (0.6, 0.8)。最难路线会试遍所有会出错的后续题目，选择能让它错得最久的一条。'),
        disabled
      };
    }
  };

  // 13 · Retain every half-iteration, including each assignment before the
  // move. Ties go to the earlier seed. Empty clusters keep their last center.
  const cloud = [[0, 0], [1, 0], [0, 1], [8, 0], [9, 0], [8, 1], [4, 7], [5, 7], [4, 8]];
  const distance2 = (p, q) => sq(p[0] - q[0]) + sq(p[1] - q[1]);
  function clusterTrace(seed) {
    let centers = Array.from(seed, id => cloud[+id]);
    const trace = [{centers, name: '初始中心'}];
    if (centers.length < 3) return trace;
    for (let t = 1; t <= 20; t++) {
      const owners = cloud.map(p => {
        const d = centers.map(c => distance2(p, c));
        return d.indexOf(Math.min(...d));
      });
      const score = cs => sum(cloud.map((p, i) => distance2(p, cs[owners[i]])));
      trace.push({owners, centers, name: `第 ${t} 轮分配`, loss: score(centers)});
      const next = centers.map((c, i) => {
        const group = cloud.filter((_, j) => owners[j] === i);
        return group.length ? [0, 1].map(j => sum(group.map(p => p[j])) / group.length) : c;
      });
      trace.push({owners, centers: next, name: `第 ${t} 轮移中心`, loss: score(next)});
      if (centers.every((c, i) => distance2(c, next[i]) < 1e-12)) break;
      centers = next;
    }
    return trace;
  }
  function seedAction(s, i) {
    if (s.seed.length === 3) s.seed = '';
    if (!s.seed.includes(String(i))) s.seed += i;
    s.phase = 0;
  }
  // Enumerate ordered seeds only on demand. Order can break distance ties.
  let clusterCounts;
  function basins(loss) {
    if (!clusterCounts) {
      const counts = new Map();
      for (let i = 0; i < cloud.length; i++) {
        for (let j = 0; j < cloud.length; j++) {
          for (let k = 0; k < cloud.length; k++) {
            if (i === j || i === k || j === k) continue;
            const key = clusterTrace([i, j, k]).at(-1).loss.toFixed(6);
            counts.set(key, (counts.get(key) || 0) + 1);
          }
        }
      }
      clusterCounts = [...counts].sort((a, b) => +a[0] - +b[0]);
    }
    const total = sum(clusterCounts.map(r => r[1]));
    const [lowest, atMinimum] = clusterCounts[0];
    const summary = `<br>有 ${total - atMinimum} / ${total} 组的最终失真大于 ${fmt(+lowest)}`;
    const plot = sheet(memo(`${total} 种有序起点 · 按最终失真统计`) +
      clusterCounts.map(([score, n]) => row('J ≈ ' + fmt(+score), n + ' 组',
        loss != null && Math.abs(+score - loss) < 1e-5 ? gold : aqua, n / total)).join(''));
    return {plot, summary};
  }
  experiments.cluster = {
    prompt: '先按“走半步”，给点上色，再把圆环移到各组中心。再换成“每团一个”比较终点。也可以直接在图上依次点三个起点。与下方代码一样，从 0 编号。',
    initial: {seed: '015', phase: 0, all: false},
    controls: actions(button('step', '走半步', true), button('end', '走到稳定')) +
      actions(button('spread', '每团一个'), button('reset', '挤在左下'), button('back', '退半步')) +
      actions(toggle('all', '统计全部起点')) +
      `<details class="ml-picker"><summary>按编号自选三个起点</summary><div class="ml-options">${join(9, i => button('seed' + i, i))}</div></details>`,
    actions: {
      ...Object.fromEntries(seq(9, i => ['seed' + i, s => seedAction(s, i)])),
      step(s) { s.phase++; }, back(s) { s.phase--; },
      end(s) { s.phase = clusterTrace(s.seed).length - 1; },
      spread(s) { s.seed = '036'; s.phase = 0; }
    },
    draw({seed, phase, all}) {
      const trace = clusterTrace(seed), frame = trace[phase];
      const {centers, owners, loss, name} = frame;
      const colors = [aqua, pink, gold], xy = ([x, y]) => [54 + x * 28, 255 - y * 28];
      const selecting = seed.length < 3, finished = !selecting && phase === trace.length - 1;
      const plot = join(10, i => line(54 + 28 * i, 12, 54 + 28 * i, 274, grid, 1)) +
        join(9, i => line(30, 31 + 28 * i, 330, 31 + 28 * i, grid, 1)) +
        (owners ? cloud.map((p, i) => line(...xy(p), ...xy(centers[owners[i]]), colors[owners[i]], 1.8, dash)).join('') : '') +
        centers.map((c, i) => ring(...xy(c), 16, colors[i])).join('') +
        cloud.map((p, i) => {
          const [u, v] = xy(p), c = owners ? colors[owners[i]] : ink;
          return spot('seed' + i, u, v, circle(u, v, 10.5, c) + label(u, v + 5.2, i, '#111d30'));
        }).join('') +
        centers.map((c, i) => {
          if (cloud.some(p => distance2(p, c) < 1e-8)) return '';
          const [u, v] = xy(c);
          return circle(u, v, 6, '#111f31', 'pointer-events="none"') +
            path([[u - 3.5, v], [u + 3.5, v]], colors[i], 2.2, 'pointer-events="none"') +
            path([[u, v - 3.5], [u, v + 3.5]], colors[i], 2.2, 'pointer-events="none"');
        }).join('');
      const stats = all ? basins(finished ? loss : null) : {plot: '', summary: ''};
      const past = trace.slice(1, phase + 1).map(row => fmt(row.loss));
      const disabled = [];
      if (selecting || finished) disabled.push('step', 'end');
      if (!phase) disabled.push('back');
      return {
        picture: svg(`${name}。中心为 ${centers.map(p => p.map(v => fmt(v)).join('，')).join(' 与 ')}`, plot, 285) +
          legend([ink, '● 样本'], [aqua, '◯ 中心'], [gold, '┄ 归属']) + stats.plot,
        equation: `起点 ${Array.from(seed).join('、')}　<b>${selecting ? '再选 ' + (3 - seed.length) + ' 个' : name}</b><br>${past.length ? '失真 J　' + past.join(' → ') : '分配给最近中心后，就能计算失真 J。'}${stats.summary}`,
        comment: selecting ? '继续点不同的样本，选好 3 个后就可以迭代。' :
          finished ? (loss > 4.000001 ? '中心已不再移动，失真却高于 4。看看哪个中心不得不同时照顾两团点。换一组起点再试。' :
            '三个中心各自留在一团里，失真为 4。再把两个起点挤到左下，观察能否得到同样的结果。') :
          phase % 2 ? '这半步固定了中心，只改样本归属。现在想象每一种颜色的重心在哪里，下一步就把圆环移过去。' :
            '圆环是当前中心。先找离每个点最近的圆环，遇到相同距离时优先选择先放置的中心。',
        disabled, pressed: Array.from(seed, i => 'seed' + i)
      };
    }
  };

  // 14 · For fixed mixture parameters the variational lower bound is a
  // function of q only. Its exact gap is KL(q || posterior).
  const normalPDF = (x, mean, variance) =>
    Math.exp(-.5 * sq(x - mean) / variance) / Math.sqrt(2 * Math.PI * variance);
  function responsibilities(x) {
    const a = normalPDF(x, -1, 1) / 2, b = normalPDF(x, 2, 1) / 2;
    return {
      posterior: a / (a + b), logp: Math.log(a + b),
      bound: q => q * Math.log(a / q) + (1 - q) * Math.log(b / (1 - q))
    };
  }
  experiments.bound = {
    drag: x => ({q: (x - 24) / 310}),
    prompt: '两团高斯等重、方差都为 1，中心在 −1 与 2。设左侧分到的概率为 q。拖动 q，把粉色的差距缩到最小，再按 E 步核对。',
    initial: {x: 0, q: .35},
    controls: choices('x', '观测 x', [[0, '0'], [.5, '0.5'], [1, '1']]) +
      range('q', '分给左侧的概率 q', .02, .98, .0001) +
      actions(button('exact', '执行 E 步', true), reset),
    actions: {exact(s) { s.q = responsibilities(s.x).posterior; }},
    draw({x, q}) {
      const {posterior, logp, bound} = responsibilities(x);
      const sx = t => 24 + 310 * t, sy = value => 45 + (logp - value) * 96;
      const lower = bound(q), gap = q === posterior ? 0 : Math.max(0, logp - lower);
      const plot = line(24, 45, 334, 45, gold, 2) + label(22, 28, 'log p(x)', gold, 'start') +
        label(333, 28, fmt(logp, 4), gold, 'end') +
        line(24, 211, 334, 211) + label(24, 231, '0') + label(179, 231, '0.5') +
        label(334, 231, '1') + label(348, 208, 'q') +
        curve(.02, .98, t => [sx(t), sy(bound(t))], aqua, 3) +
        line(sx(q), 211, sx(q), sy(lower), axis, 1.4, dash) +
        line(sx(q), sy(lower), sx(q), 45, pink, 3.5) + circle(sx(q), sy(lower), 5, aqua) + ring(sx(q), 45, 6, gold);
      return {
        picture: svg(`左侧概率 ${fmt(q, 4)}，下界与对数似然差 ${fmt(gap, 5)}`, plot) +
          legend([gold, '━ 对数似然'], [aqua, '⌒ 下界'], [pink, '┃ 差距']),
        equation: `q ≈ ${fmt(q, 5)}　1 − q ≈ ${fmt(1 - q, 5)}<br>下界 ≈ ${fmt(lower, 5)}　差距 <b>${gap > 0 && gap < .00001 ? '小于 0.00001' : '≈ ' + fmt(gap, 5)}</b>`,
        comment: Math.abs(q - posterior) < 1e-10 ?
          '两项“联合密度 ÷ 责任度”相等，下界触到金线。此时模型参数都没动，只更新了成分概率。' :
          Math.abs(q - posterior) < .001 ? '已经很接近。按“执行 E 步”用精确后验消掉最后一点差距。' :
          `当前下界在${q < posterior ? '上升' : '下降'}段，把 q 向${q < posterior ? '右' : '左'}移可以缩小差距。这里固定了观测与参数，所以金线保持水平。`
      };
    }
  };

  // 15 · Standard-normal prior, x1 = 2z + e1, x2 = z + e2.
  experiments.factor = {
    prompt: '第一路读到 2，除以放大倍数 2 后指向 1。把第二路从 1 改成 −1，再减小它的噪声方差。观察后验中心和宽度怎么动。',
    initial: {x: 1, variance: 4},
    controls: choices('x', '第二路读数', [[1, '1'], [0, '0'], [-1, '−1']]) +
      choices('variance', '第二路噪声方差', [[.25, '0.25'], [1, '1'], [4, '4'], [16, '16']]) +
      actions(reset),
    draw({x, variance}) {
      const precision = 1 / variance, postVar = 1 / (5 + precision), mean = (4 + precision * x) * postVar;
      const sx = t => 180 + 54 * t, sy = value => 195 - 139 * value;
      const plot = line(18, 195, 342, 195) + line(sx(0), 26, sx(0), 195, axis, 1, dash) +
        join(5, i => label(sx(i - 2), 218, fmt(i - 2))) + label(345, 214, 'z') +
        curve(-3, 3, t => [sx(t), sy(normalPDF(t, 0, 1))], lilac, 2.4, dash) +
        curve(-3, 3, t => [sx(t), sy(normalPDF(t, mean, postVar))], aqua, 3) +
        line(sx(mean), sy(normalPDF(mean, mean, postVar)), sx(mean), 195, aqua, 1.6, dash) +
        label(sx(mean), sy(normalPDF(mean, mean, postVar)) - 10, '均值 ' + fmt(mean, 3), aqua) +
        ring(sx(1), 195, 8, gold) + circle(sx(x), 195, 4.5, pink);
      return {
        picture: svg(`后验均值 ${fmt(mean, 3)}，方差 ${fmt(postVar, 3)}`, plot, 230) +
          legend([lilac, '┄ 先验'], [aqua, '━ 后验'], [gold, '○ 第一路'], [pink, '● 第二路']),
        equation: `总精度 = 1 + 4 + ${fmt(precision, 4)} = ${fmt(5 + precision, 4)}<br>后验均值 <b>${fmt(mean, 4)}</b>　方差 ${fmt(postVar, 4)}　E[z² | x] ≈ ${fmt(postVar + sq(mean), 4)}`,
        comment: x === -1 && variance === .25 ? '两路的精度同为 4，正负读数相抵，均值正好为 0。二阶矩仍有 1/9，这部分来自剩下的不确定性。' :
          '三份精度分别来自先验、第一路和第二路。仅改变读数时，后验跟着平移，宽度保持不变。方差越小的传感器，读数在平均里占的分量越大。'
      };
    }
  };

  // 16 · Eight synthetic images contain all +/- combinations of three
  // disjoint patches centered over the eight examples. Their squared norms
  // are the eigenvalues for covariance normalized by the number of images.
  const patches = [
    {size: 90, marks: [[3,8,-1], [8,8,-1], [4,9,-1], [5,9,-1], [6,9,-1], [7,9,-1],
      [3,9,1], [8,9,1], [4,8,1], [5,8,1], [6,8,1], [7,8,1]]},
    {size: 72, marks: [[3,3,1], [3,4,1], [7,3,1], [7,4,1], [4,3,-1], [4,4,-1], [8,3,-1], [8,4,-1]]},
    {size: 42, marks: [[2,6,-1], [9,6,-1]]}
  ];
  const energies = patches.map(({size, marks}) => sq(size) * marks.length);
  function face(offset, signs, kept) {
    const gray = seq(144, i => sq(i % 12 - 5.5) + sq(Math.floor(i / 12) - 5.5) <= 31 ? 222 : 57);
    patches.forEach(({size, marks}, i) => {
      for (const [x, y, sign] of marks) gray[12 * y + x] = 128 + (i < kept ? size * sign * signs[i] : 0);
    });
    return gray.map((value, i) => rect(offset + i % 12 * 12, 42 + Math.floor(i / 12) * 12, 12, 12,
      `rgb(${value},${value},${value})`)).join('');
  }
  experiments.portrait = {
    prompt: '左边的脸由三种变化组合而成。右边只用平均脸和你保留的主成分。先保留两个，再翻转雀斑深浅，比较哪张图会变。',
    initial: {kept: 2, smile: true, eyes: true, freckles: true},
    controls: choices('kept', '保留的主成分数', [[0, '0'], [1, '1'], [2, '2'], [3, '3']]) +
      options('改变原图', toggle('smile', '笑容') + toggle('eyes', '视线向右') + toggle('freckles', '深雀斑')) +
      actions(reset),
    draw({kept, smile, eyes, freckles}) {
      const signs = [smile, eyes, freckles].map(b => b ? 1 : -1);
      const total = sum(energies), retained = sum(energies.slice(0, kept));
      let left = 20;
      const bars = energies.map((v, i) => {
        const w = 320 * v / total;
        const segment = rect(left, 211, w - 1, 13, i < kept ? aqua : axis);
        left += w;
        return segment;
      }).join('');
      const plot = label(90, 27, '原图 · 144 像素') + label(270, 27, kept ? `重建 · ${kept} 个坐标` : '平均脸') +
        '<g shape-rendering="crispEdges">' + face(18, signs, 3) + face(198, signs, kept) + '</g>' + bars;
      return {
        picture: svg(`原图${smile ? '微笑' : '皱眉'}，视线向${eyes ? '右' : '左'}，${freckles ? '深' : '浅'}雀斑。右侧重建保留 ${kept} 个主成分`, plot, 237) +
          legend([aqua, '■ 已保留方差'], [axis, '■ 舍弃方差']),
        equation: `保留方差 = ${retained} / ${total} ≈ <b>${pct(retained / total, 2)}</b><br>每像素均方重建误差 = ${fmt((total - retained) / 144, 2)}`,
        comment: [
          '没有任何坐标时，八张图共用同一张平均脸。试着改变左图，右图始终不动。',
          '第一个方向只移动嘴角。脸颊和眼睛还保留着平均脸的模样。',
          '嘴角和眼睛已经跟着变化了。若任务恰好是识别雀斑深浅，剩下的 2.48% 方差就非常重要。',
          '这八张合成图只有三个独立变化方向，因此能无损重建。存储成本还要计入所有图像共用的平均脸和基向量。'
        ][kept]
      };
    }
  };

  // 17 · Known two-source mixture. Audio is optional, local, synthesized
  // solely after a user gesture and stopped on input changes or navigation.
  const voice = (time, lo, hi) => lo * Math.sin(2 * Math.PI * 220 * time) + hi * Math.sin(2 * Math.PI * 554.37 * time);
  function channels(c) { return [[1, .6], [.25, 1], [1 - .25 * c, .6 - c]]; }
  function audioPanel(host, state) {
    let context, source;
    const message = host.querySelector('.ml-audio-message');
    const getButton = i => host.querySelector(`[data-ml-do="listen${i}"]`);
    const stop = () => {
      if (source) {
        source.onended = null;
        source.stop();
        source.disconnect();
        source = null;
      }
      host.querySelectorAll('.ml-listening').forEach(el => el.classList.remove('ml-listening'));
      message.textContent = '本机合成 1.2 秒短音，无需麦克风。';
    };
    function play(i) {
      stop();
      const Audio = window.AudioContext || window.webkitAudioContext;
      const unavailable = () => {
        stop();
        message.textContent = '当前环境无法播放，可以用波形和高音系数检查结果。';
      };
      if (!Audio) return unavailable();
      try {
        context = context || new Audio();
        const buffer = context.createBuffer(1, Math.round(1.2 * context.sampleRate), context.sampleRate);
        const data = buffer.getChannelData(0), pair = channels(state.c)[i];
        for (let j = 0; j < data.length; j++) {
          const fade = Math.min(1, j / (.025 * context.sampleRate), (data.length - 1 - j) / (.04 * context.sampleRate));
          data[j] = .105 * fade * voice(j / context.sampleRate, ...pair);
        }
        const current = context.createBufferSource();
        source = current;
        source.buffer = buffer;
        source.connect(context.destination);
        source.onended = () => {
          if (current === source) { current.disconnect(); source = null; stop(); }
        };
        getButton(i).classList.add('ml-listening');
        message.textContent = '正在播放' + ['第一路', '第二路', '相减后的声音'][i] + '。';
        if (context.state === 'suspended') context.resume().catch(() => { if (current === source) unavailable(); });
        source.start();
      } catch { unavailable(); }
    }
    host.querySelector('[data-ml-range="c"]').addEventListener('input', stop);
    host.querySelectorAll('[data-ml-do="reset"],[data-ml-do="cancel"]').forEach(el => el.addEventListener('click', stop));
    return {
      listen0: () => play(0), listen1: () => play(1), listen2: () => play(2), stop,
      dispose() {
        stop();
        if (context && context.state !== 'closed') context.close().catch(() => {});
      }
    };
  }
  experiments.mix = {
    prompt: '两路里都有 220 Hz 的低音和约 554 Hz 的高音。试着把第一路减去 c 倍的第二路，让最下方波形只剩低音。也可以点按试听。',
    initial: {c: .25},
    controls: range('c', '相减系数 c', 0, 1, .05) +
      actions(button('listen0', '听第一路'), button('listen1', '听第二路')) +
      actions(button('listen2', '听相减结果', true), button('stop', '停止')) +
      '<div class="ml-audio-message" role="status">本机合成 1.2 秒短音，无需麦克风。</div>' +
      actions(button('cancel', '消掉高音'), reset),
    connect: audioPanel,
    actions: {cancel: s => { s.c = .6; }},
    draw({c}) {
      const signals = channels(c), [low, high] = signals[2];
      const plot = signals.map((pair, i) => {
        const color = [aqua, pink, gold][i], y = 55 + i * 87;
        return label(16, y - 32, ['第一路 x₁', '第二路 x₂', '相减 x₁ − c x₂'][i], color, 'start') +
          line(14, y, 346, y, grid, 1) +
          path(seq(301, j => [14 + 332 * j / 300, y - 19 * voice(.016 * j / 300, ...pair)]), color, 2.1);
      }).join('');
      return {
        picture: svg(`三路波形各显示 16 毫秒。相减后低音系数 ${fmt(low, 4)}，高音系数 ${fmt(high, 4)}`, plot, 265) +
          legend([ink, '每行 16 毫秒，振幅刻度相同']),
        equation: `低音系数 1 − 0.25c = <b>${fmt(low, 4)}</b><br>高音系数 0.6 − c = <b>${fmt(high, 4)}</b>`,
        comment: high === 0 ? '<strong>高音被抵消了。</strong> 低音保留原振幅的 85%。这个例子直接用已知比例消元，后文再讨论比例未知时怎样估计解混矩阵。' :
          high > 0 ? '金色波形里还叠着较快的小起伏。增加 c，观察高音系数何时降到零。' :
            '你已经越过消去点，高音以相反的符号出现。减小 c 直到它刚好抵消。'
      };
    }
  };

  // 18 · Exact same transition rule as the editable six-state corridor.
  function corridorTrace(gamma, slip) {
    const trace = [[0, 0, 0, 0, 0]];
    for (let i = 0; i < 250; i++) {
      const current = trace[trace.length - 1];
      const next = [1, ...[1, 2, 3].map(s => gamma *
        (slip * current[s] + (1 - slip) * Math.max(current[s - 1], current[s + 1]))), 10];
      trace.push(next);
      if (next.every((v, j) => Math.abs(v - current[j]) < 1e-10)) break;
    }
    return trace;
  }
  experiments.corridor = {
    prompt: '从第 2 格出发，往左一步拿 1 分，往右三步拿 10 分。每一步都可能打滑留在原地。按“回传一轮”观察价值传播，再把折扣调低。',
    initial: {gamma: .9, slip: .2, n: 1},
    controls: actions(button('step', '回传一轮', true), button('end', '迭代至稳定')) +
      choices('gamma', '折扣 γ', [[.3, '0.3'], [.5, '0.5'], [.9, '0.9']]) +
      choices('slip', '打滑概率 p', [[0, '0'], [.2, '0.2'], [.5, '0.5']]) +
      actions(button('back', '退一轮'), reset),
    change(s) { s.n = 1; },
    actions: {
      step(s) { s.n++; }, back(s) { s.n--; },
      end(s) { s.n = corridorTrace(s.gamma, s.slip).length - 1; }
    },
    draw({gamma, slip, n}) {
      const trace = corridorTrace(gamma, slip), V = trace[n], done = n === trace.length - 1;
      const r = gamma * (1 - slip) / (1 - gamma * slip);
      const dir = i => Math.abs(V[i + 1] - V[i - 1]) < 1e-10 ? '↔' : V[i + 1] > V[i - 1] ? '→' : '←';
      const plot = label(17, 26, `第 ${n} 轮`, ink, 'start') + label(108, 26, '出发', gold) +
        label(342, 26, done ? '已稳定' : '同步更新', aqua, 'end') +
        V.map((v, i) => {
          const u = 36 + i * 72, endpoint = i === 0 || i === 4;
          return rect(u - 32, 40, 64, 56, grid, i === 1 ? `rx="5" stroke="${gold}" stroke-width="2"` : 'rx="5"') +
            label(u, 62, 's' + i, ink) + label(u, 85, endpoint ? (i ? '+10' : '+1') : dir(i), endpoint ? gold : aqua) +
            rect(u - 22, 185 - v * 7.5, 44, v * 7.5, aqua, 'rx="2" opacity=".8"') +
            label(u, 209, fmt(v, 2), i === 1 ? gold : ink);
        }).join('') + line(13, 185, 347, 185);
      return {
        picture: svg(`第 ${n} 轮各格价值为 ${V.map(v => fmt(v, 3)).join('，')}，s1 方向 ${dir(1)}`, plot, 224) +
          legend([gold, '□ 出发格'], [aqua, '箭头按本轮价值选取'], [ink, '↔ 两边相同']),
        equation: `第 2 格（s1）当前价值 <b>${fmt(V[1], 4)}</b>　${dir(1)}<br>走完一格的有效折扣 r = γ(1 − p)/(1 − γp) ≈ ${fmt(r, 4)}`,
        comment: done ? `一直向左的折扣回报为 ${fmt(r, 4)}，一直向右为 10r³ ≈ ${fmt(10 * r ** 3, 4)}。从 s1 出发，应当向${dir(1) === '→' ? '右' : '左'}。` :
          n === 0 ? '还没有状态得到更新。第一轮先把两端的即时奖励写进表。' :
            '一轮只读取上一轮的数值。远处的 10 分要绕几轮才能影响出发格，早期的箭头可能还会改向。两端奖励各领一次，之后转入图外的终止状态。',
        disabled: [!n && 'back', done && 'step', done && 'end']
      };
    }
  };

  // 19 · A single coordinate slice of a k^d value table.
  function decimalSize(bytes) {
    const units = ['B', 'kB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB'];
    let i = 0;
    while (bytes >= 1000 && i < units.length - 1) { bytes /= 1000; i++; }
    return fmt(bytes, 3) + ' ' + units[i];
  }
  experiments.grid = {
    prompt: '沿同一条直线 V(s) = 1 + 0.5s，从 3.99 跨到 4.01。再把每维切到 100 格。图中只画一个方向，存储量按全部维度计算。',
    initial: {bins: 4, d: 2, s: 3.99},
    controls: choices('s', '在边界两侧读数', [[3.99, '3.99'], [4.01, '4.01']]) +
      choices('bins', '每维格数 k', [[2, '2'], [4, '4'], [10, '10'], [100, '100']]) +
      choices('d', '状态维数 d', [[1, '1'], [2, '2'], [4, '4'], [6, '6'], [10, '10']]) + actions(reset),
    draw({bins, d, s}) {
      const v = t => 1 + .5 * t, mid = i => v((i + .5) * 8 / bins);
      const x = t => 32 + 37 * t, y = t => 199 - 32 * t;
      const idx = Math.floor(s * bins / 8), sample = mid(idx), entries = bins ** d;
      const stairs = seq(bins, i => [[x(8 * i / bins), y(mid(i))], [x(8 * (i + 1) / bins), y(mid(i))]]).flat();
      const plot = line(32, 18, 32, y(0)) + line(32, y(0), 336, y(0)) +
        join(5, i => label(x(2 * i), 222, 2 * i)) + label(345, 214, 's') +
        join(5, i => line(32, y(i + 1), 336, y(i + 1), grid, 1) + label(17, y(i + 1) + 5, i + 1)) +
        line(x(0), y(v(0)), x(8), y(v(8)), aqua, 2.4) +
        path(stairs, lilac, 2.3) + line(x(s), 25, x(s), y(0), gold, 1.5, dash) +
        circle(x(s), y(v(s)), 3.8, aqua) + ring(x(s), y(sample), 7, gold);
      const displayEntries = entries > 1e9 ? `10<sup>${Math.round(Math.log10(entries))}</sup>` : String(entries);
      return {
        picture: svg(`位置 ${s}，连续值 ${v(s)}，取格中点得到 ${fmt(sample, 3)}`, plot, 236) +
          legend([aqua, '━ 连续值'], [lilac, '└ 分格估值'], [gold, '○ 查询位置']),
        equation: `V(${s}) = ${fmt(v(s), 3)}　表中读到 <b>${fmt(sample, 3)}</b><br>${bins}<sup>${d}</sup> = ${displayEntries} 格　按每格 4 字节约 ${decimalSize(4 * entries)}`,
        comment: `横跨边界，连续值只增加 0.01，分格估值却要跳 ${fmt(4 / bins)}。维数再加 1，存表就要多乘 ${bins}。每格只存一个单精度浮点数，单位按十进制换算。`
      };
    }
  };

  // 20 · For two days a 3x3 matrix can show all paths without aggregation.
  const weather = ['晴', '阴', '雨'];
  const transitions = [[.8, .1, .1], [.2, .6, .2], [.1, .2, .7]];
  const emissions = [[.1, .3, .6], [.3, .4, .3], [.6, .3, .1]];
  function weatherTable(a, b, rounded) {
    return transitions.map((row, i) => row.map((p, j) =>
      (rounded ? .33 : 1 / 3) * emissions[i][a - 1] * p * emissions[j][b - 1]));
  }
  experiments.weather = {
    prompt: '每格是一条完整天气路径和两天观测的联合概率，行看昨天，列看今天。切换“求和”与“取最大”，看看胜出的列有没有换。',
    initial: {a: 3, b: 1, mode: 0, rounded: false},
    controls: choices('a', '昨天吃了几个？', [[1, '1'], [2, '2'], [3, '3']]) +
      choices('b', '今天吃了几个？', [[1, '1'], [2, '2'], [3, '3']]) +
      choices('mode', '每列怎样合并？', [[0, '求和'], [1, '取最大']]) +
      actions(toggle('rounded', '用讲义近似值 .33'), reset),
    draw({a, b, mode, rounded}) {
      const cells = weatherTable(a, b, rounded);
      const scores = weather.map((_, j) => {
        const col = cells.map(row => row[j]);
        return mode ? Math.max(...col) : sum(col);
      });
      const total = sum(cells.flat()), best = Math.max(...scores);
      const winners = weather.map((_, j) => j).filter(j => Math.abs(scores[j] - best) < 1e-12);
      const paths = [], maxCell = Math.max(...cells.flat());
      const cx = j => 97 + j * 101;
      let plot = label(25, 28, '今→', ink) + label(25, 51, '昨↓', ink);
      plot += join(3, j => label(cx(j), 28, weather[j], winners.includes(j) ? gold : ink));
      plot += cells.map((row, i) => label(25, 76 + 46 * i, weather[i]) +
        row.map((v, j) => {
          const winning = winners.includes(j) && (!mode || Math.abs(v - best) < 1e-12);
          if (Math.abs(v - maxCell) < 1e-12) paths.push(weather[i] + '→' + weather[j]);
          const u = cx(j), y = 50 + 46 * i;
          return rect(u - 47, y, 94, 40, winning ? gold : aqua, `rx="4" opacity="${.06 + .24 * v / maxCell}"`) +
            (winning ? rect(u - 47, y, 94, 40, 'none', `rx="4" stroke="${gold}" stroke-width="1.5"`) : '') +
            label(u, y + 26, fmt(v, 5), winning ? gold : ink);
        }).join('')).join('');
      plot += line(11, 194, 350, 194, axis, 1) + label(25, 223, mode ? '最大' : '求和', ink) +
        scores.map((v, j) => label(cx(j), 223, fmt(v, 5), winners.includes(j) ? gold : aqua)).join('');
      return {
        picture: svg(`昨天 ${a} 个、今天 ${b} 个。每列${mode ? '取最大' : '求和'}得到 ${scores.map(v => fmt(v, 5)).join('，')}`, plot, 243),
        equation: `观测总概率 ≈ ${fmt(total, 6)}　最佳单条路径 ≈ ${fmt(maxCell, 6)}<br>${mode ? '最可能的完整路径' : '今天后验最高'}　<b>${mode ? paths.join('、') : winners.map(j => weather[j]).join('、') + ' ' + pct(best / total)}</b>`,
        comment: (mode ? '每列只保留最大单格，再在三列里取最大。回溯该单格所在的行，就知道昨天的天气。' :
          '每列先把三条路径都算上，再除以九格总和，就是今天对应天气的后验概率。') +
          (rounded ? '这里沿用 .33 近似值，九个格子都缩小了 1%，归一化后比例不变。' : '初始天气各取精确的 1/3。')
      };
    }
  };

  // 21 · Cholesky solves avoid explicitly inverting the covariance. Holding
  // inputs, kernel and observation noise fixed also fixes the posterior width.
  const gpData = [[0, 1], [-2, -.8], [2, -.45]];
  const handTau = Math.sqrt(-1 / (2 * Math.log(.8)));
  function gpPosterior(points, tau, noise, newReading) {
    const kernel = (x, y) => Math.exp(-.5 * sq((x - y) / tau));
    const L = points.map(() => points.map(() => 0));
    for (let i = 0; i < points.length; i++) {
      for (let j = 0; j <= i; j++) {
        const v = kernel(points[i][0], points[j][0]) - dot(L[i], L[j]);
        L[i][j] = i === j ? Math.sqrt(v + noise) : v / L[j][j];
      }
    }
    function solve(rhs) {
      const out = [];
      for (let i = 0; i < L.length; i++) {
        let v = rhs[i];
        for (let j = 0; j < i; j++) v -= L[i][j] * out[j];
        out.push(v / L[i][i]);
      }
      return out;
    }
    const alpha = solve(points.map(p => p[1]));
    return x => {
      const k = solve(points.map(p => kernel(x, p[0])));
      return {mean: dot(k, alpha), variance: Math.max(0, 1 - dot(k, k)) + (newReading ? noise : 0)};
    };
  }
  experiments.process = {
    drag: x => ({x: (x - 180) / 50}),
    prompt: '金点是已知读数。点击 A、B、C 增删观测，或移动查询线。青色阴影越窄，当前位置的预测越集中。观测噪声方差固定为 0.25。',
    initial: {a: true, b: false, c: false, scale: 1, x: 1, noisy: false},
    controls: options('纳入哪些观测？', toggle('a', 'A') + toggle('b', 'B') + toggle('c', 'C')) +
      choices('scale', '核带宽 τ', [[0, '0.5'], [1, '对应手算'], [2, '3']]) +
      range('x', '查询位置 x*', -3, 3, .1) + actions(toggle('noisy', '预测新读数'), reset),
    draw(state) {
      const selected = [state.a, state.b, state.c], data = gpData.filter((_, i) => selected[i]);
      const tau = [.5, handTau, 3][state.scale];
      const predict = gpPosterior(data, tau, .25, state.noisy);
      const sx = t => 180 + t * 50, sy = t => 125 - t * 39;
      const series = seq(169, i => {
        const x = (i - 84) / 25, {mean, variance} = predict(x);
        return {x, mean, offset: 1.96 * Math.sqrt(variance)};
      });
      const edge = sign => series.map(({x, mean, offset}) => [sx(x), sy(mean + sign * offset)]);
      const {mean, variance} = predict(state.x), half = 1.96 * Math.sqrt(variance);
      const plot = join(7, i => line(sx(i - 3), 9, sx(i - 3), 239, grid, 1) +
        label(sx(i - 3), 259, fmt(i - 3))) +
        join(5, i => line(10, sy(i - 2), 350, sy(i - 2), i === 2 ? axis : grid, 1)) +
        polygon([...edge(1), ...edge(-1).reverse()], aqua, .2) + path(edge(0), aqua, 2.8) +
        line(sx(state.x), 9, sx(state.x), 239, lilac, 2, dash) +
        line(sx(state.x), sy(mean - half), sx(state.x), sy(mean + half), lilac, 3) +
        circle(sx(state.x), sy(mean), 5, lilac) +
        gpData.map(([x, y], i) => spot('abc'[i], sx(x), sy(y),
          (selected[i] ? circle(sx(x), sy(y), 6, gold) : ring(sx(x), sy(y), 6, ink)) +
          label(sx(x) + 10, sy(y) + (y < 0 ? 20 : -9), 'ABC'[i], selected[i] ? gold : ink, 'start', 'class="ml-tag"'))).join('');
      return {
        picture: svg(`${data.length} 个观测，位置 ${state.x} 的均值 ${fmt(mean, 3)}，方差 ${fmt(variance, 3)}`, plot, 268) +
          legend([gold, '● 观测'], [ink, '○ 候选点'], [aqua, '━ 后验均值'], [lilac, '┆ 查询']),
        equation: `${state.noisy ? '新读数 y*' : '潜函数 f*'}　均值 <b>${fmt(mean, 4)}</b>　方差 <b>${fmt(variance, 4)}</b><br>逐点约 95% 区间 [${fmt(mean - half, 3)}, ${fmt(mean + half, 3)}]　τ ≈ ${fmt(tau, 3)}`,
        comment: data.length === 0 ? '没有观测时，潜函数的先验均值为 0，方差为 1。点击金点原来的位置，给曲线一条信息。' :
          state.noisy ? '新读数额外包含一次独立的测量噪声。中心不变，方差比潜函数多了 0.25。' :
            '带宽越大，观测与远处的关联越强。点亮一个空心点，看看新证据会把哪一段阴影收紧。'
      };
    }
  };

  // 22 · Historical cumulative ablation results (ML-advice slide 24).
  // Adjacent counts then illustrate just one release on a hypothetical sample.
  const ablations = ['完整系统', '拼写纠正', '发件主机', '邮件头', '正文解析', '脚本解析', '图片特征'];
  const accuracy = [99.9, 99, 98.9, 98.9, 95, 94.5, 94];
  function removal(j) {
    const x = score => 132 + (score - 94) * 25;
    const plot = label(15, 23, '累计撤掉', ink, 'start') + label(132, 23, '94%', axis) +
      label(278, 23, '100%', axis) +
      join(7, i => line(x(i + 94), 31, x(i + 94), 260, grid, 1)) +
      join(7, i => {
        const y = 50 + 33 * i, c = i === j ? gold : (i < j ? aqua : axis);
        return label(15, y + 5, ablations[i], c, 'start') +
          line(x(94), y, x(accuracy[i]), y, c, 4) + circle(x(accuracy[i]), y, 4, c) +
          label(349, y + 5, fmt(accuracy[i], 1) + '%', c, 'end');
      });
    const delta = j ? accuracy[j - 1] - accuracy[j] : 0;
    return {
      picture: svg(`按顺序累计撤掉 ${j} 个组件，准确率为 ${accuracy[j]}%`, plot, 271) +
        legend([gold, '● 当前'], [aqua, '● 已经过'], [axis, '● 后续记录']),
      equation: `准确率 <b>${accuracy[j]}%</b>　这一步下降 ${fmt(delta, 1)} 个百分点<br>折合每 1,000 封误判 <b>${Math.round(10 * (100 - accuracy[j]))}</b> 封`,
      comment: j === 4 ? '正文解析撤掉后跌了 3.9 个百分点，是这条顺序里最大的一步。把此时的误判计数带到“公开计数”，看看单个用户的影响。' :
        j === 3 ? '撤掉邮件头没有进一步降低准确率。这个结果基于固定的撤回顺序，单独去掉它时可能不同。' :
          '横轴从 94% 起，突出小幅变化。每次再撤掉一个组件，记录这一轮与上一轮的差值。所用数据来自课堂幻灯片。',
      disabled: [!j && 'back', j === 6 && 'step']
    };
  }
  function release({j, epsilon, delta}) {
    const count = Math.round(10 * (100 - accuracy[j])), b = 1 / epsilon;
    const f = w => Math.exp(-Math.abs(w) / b) / (2 * b);
    const sx = t => 180 + 22 * (t - .5), sy = t => 205 - 154 * t;
    const ratio = f(delta) / f(delta - 1);
    const plot = label(17, 24, `两份相邻数据 · 计数 ${count} 与 ${count + 1}`, ink, 'start') +
      line(15, sy(0), 345, sy(0)) + line(15, sy(.5), 345, sy(.5), grid) + line(15, sy(1), 345, sy(1), grid) +
      path(seq(301, i => [sx(i / 20 - 7), sy(f(i / 20 - 7))]), aqua, 2.7) +
      path(seq(301, i => [sx(i / 20 - 7), sy(f(i / 20 - 8))]), pink, 2.7) +
      line(sx(delta), 43, sx(delta), sy(0), gold, 1.8, dash) +
      circle(sx(delta), sy(f(delta)), 4.5, aqua) + ring(sx(delta), sy(f(delta - 1)), 6.5, pink) +
      [-6, -3, 0, 3, 6].map(u => label(sx(u), 228, fmt(count + u))).join('');
    return {
      picture: svg(`Laplace 输出密度，回答 ${count + delta} 处密度比为 ${fmt(ratio, 4)}`, plot, 242) +
        legend([aqua, `━ 真值 ${count}`], [pink, `━ 真值 ${count + 1}`], [gold, '┆ 可能的回答']),
      equation: `b = 1 / ε = <b>${fmt(b)}</b>　回答 = ${fmt(count + delta)}<br>青 / 粉密度比 ≈ ${fmt(ratio, 4)} ≤ e^ε ≈ ${fmt(Math.exp(epsilon), 4)}`,
      comment: `假设每人一封邮件，分类器固定，只发布一次计数。当前绝对误差不超过 2 的概率约为 ${pct(1 - Math.exp(-2 / b))}。降低 ε，分布更难区分，噪声也更分散。图中显示未截断机制的中间一段。`,
      disabled: ['step', 'back']
    };
  }
  experiments.audit = {
    prompt: '按原课幻灯片顺序撤掉分类器的组件。找到最大一次跌幅，再切到“公开计数”，比较只差一位用户时，两种可能的输出分布。',
    initial: {j: 0, view: 0, epsilon: 1, delta: .5},
    controls: choices('view', '评估报告', [[0, '复盘消融'], [1, '公开计数']]) +
      `<div data-ml-view="0">${actions(button('step', '撤掉下一个', true), button('back', '恢复上一个'))}</div>` +
      `<div data-ml-view="1">${choices('epsilon', '隐私参数 ε', [[.25, '0.25'], [.5, '0.5'], [1, '1'], [2, '2']])}${range('delta', '回答减去第一个计数', -4, 5, .25)}</div>` +
      actions(reset),
    actions: {step(s) { s.j = Math.min(6, s.j + 1); }, back(s) { s.j = Math.max(0, s.j - 1); }},
    draw(state) { return state.view ? release(state) : removal(state.j); }
  };

  // 23–29 · August 23, 2026 edition of the public CS229 notes. All examples
  // below are constructed for this reader. The page links live with each lesson.

  // Ch.14. A two-point source, P(X0=−1) = P(X0=1) = 1/2. For the posterior
  // odds the normalizing constant cancels but the plot shows actual densities.
  experiments.twoTones = {
    prompt: '金线标出相机读数。向左或向右拖动它，看两条曲线在这里谁更高。把读数留在 0.45，再试着减弱信号。',
    initial: {retained: .64, gray: .45},
    controls: choices('retained', '累计保留系数 ᾱ', [[.01, '0.01'], [.36, '0.36'], [.64, '0.64'], [.9, '0.9']]) +
      range('gray', '相机读数', -2, 2, .05) + actions(button('cross', '移到交点', true), reset),
    actions: {cross(s) { s.gray = 0; }},
    drag: x => ({gray: (x - 180) / 77}),
    draw({retained, gray}) {
      const mu = Math.sqrt(retained), sd = Math.sqrt(1 - retained);
      const density = (x, mean) => Math.exp(-.5 * sq((x - mean) / sd)) / (sd * Math.sqrt(2 * Math.PI));
      const p = logistic(2 * mu * gray / sq(sd)), mean = 2 * p - 1;
      const best = (gray - mu * mean) / sd;
      const xx = x => 180 + 77 * x, yy = y => 187 - 115 * y;
      const graph = label(17, 24, `黑色 −1  ${pct(1 - p, 2)}`, pink, 'start') +
        label(343, 24, `白色 +1  ${pct(p, 2)}`, aqua, 'end') +
        rect(17, 33, 326 * (1-p), 7, pink) + rect(17 + 326 * (1-p), 33, 326 * p, 7, aqua) +
        [0, .5, 1].map(y => line(26, yy(y), 334, yy(y), y ? grid : axis)).join('') +
        [-2,-1,0,1,2].map(x => label(xx(x), 210, fmt(x))).join('') +
        curve(-2, 2, x => [xx(x), yy(density(x, -mu))], pink) +
        curve(-2, 2, x => [xx(x), yy(density(x, mu))], aqua) +
        line(xx(gray), 49, xx(gray), 187, gold, 1.6, dash) +
        ring(xx(gray), yy(density(gray, -mu)), 6.6, pink) +
        circle(xx(gray), yy(density(gray, mu)), 4.1, aqua) +
        circle(xx(gray), 187, 6, gold, 'class="ml-grip"');
      return {
        picture: svg(`读数 ${fmt(gray)} 下，白色的概率 ${pct(p,2)}`,graph,221) +
          legend([pink, '粉圈 · 原值 −1 的密度'], [aqua, '青点 · 原值 +1 的密度']),
        equation:`信号系数 ${fmt(mu,3)}　噪声标准差 ${fmt(sd,3)}<br>原色条件均值 <b>${fmt(mean,3)}</b>　噪声条件均值 <b>${fmt(best,3)}</b>`,
        comment: gray === 0 ? `两条曲线一样高。原色仍只有黑白两种，但最小均方误差下的噪声预测是 0。此时条件均方误差为 ${fmt(retained/(1-retained),3)}。` :
          `等先验下，拿青点的高度除以两种高度之和，得到原值 +1 的概率 ${pct(p,2)}。概率由两者的相对高度决定，曲线本身的高度是密度。`
      };
    }
  };

  // Ch.15. Columns a,b map the basis vectors to the edges of the transformed square.
  experiments.lowRankInk = {
    prompt: '先看方格纸，切到「只看增量」，再把位移加到每个点。注意横向、纵向两根基向量各去了哪里。',
    initial:{branch:0, scale:1},
    controls: choices('branch', '看哪一层变换', [[0,'原矩阵'],[1,'只看增量'],[2,'叠加后']]) +
      range('scale','增量比例 α / r',0,2,.25) + actions(button('init','令增量为零'),reset),
    actions:{init(s){s.scale=0;s.branch=2;}},
    draw({branch,scale}) {
      const base = +(branch!==1), d = branch===0?0:scale;
      const a = [base+d,d], b = [0,base];
      const at = (u,v)=>[54+63*(u*a[0]+v*b[0]), 226-63*(u*a[1]+v*b[1])];
      const det = a[0]*b[1], rank = det?2:d?1:0;
      const gridLines = join(4,i=> line(54,226-63*i,285,226-63*i,grid) + line(54+63*i,22,54+63*i,226,grid) +
        label(54+63*i,246,i) + (i?label(38,231-63*i,i,axis,'end'):''));
      const shape = polygon([at(0,0),at(1,0),at(1,1),at(0,1)],lilac,.23) +
        join(5,i=>line(...at(i/4,0),...at(i/4,1),lilac,1.3)+line(...at(0,i/4),...at(1,i/4),lilac,1.3)) +
        join(25,i=>circle(...at((i%5)/4,Math.floor(i/5)/4),2.1,ink)) +
        arrow(at(0,0),at(1,0),aqua,3) + arrow(at(0,0),at(0,1),gold,3);
      return {
        picture: svg(`当前变换的秩为 ${rank}，单位方格面积变为 ${fmt(det)}`,gridLines+shape+
          label(336,44,`秩 ${rank}`,gold,'end') + label(336,68,`面积 ${fmt(det)}`,ink,'end'),255) +
          legend([aqua,`横基 → (${a.map(n=>fmt(n)).join(', ')})`],[gold,`纵基 → (${b.map(n=>fmt(n)).join(', ')})`]),
        equation:`${['W₀','(α / r) BA','W₀ + (α / r) BA'][branch]}　矩阵的两列为<br><b>(${fmt(a[0])}, ${fmt(a[1])})</b> 与 <b>(${fmt(b[0])}, ${fmt(b[1])})</b>`,
        comment:branch===0?'原矩阵是单位阵。改变比例只会影响低秩分支。切到「只看增量」检查它单独做了什么。':
          scale===0?(branch===1?'所有点都回到原点，零增量的秩为 0。':'增量消失，变换完整保留了原矩阵。'):
          branch===1?'同一列的点新增的位移完全相同，五列落在一条直线上。纵向基向量的位移为零。':
          `将每个位移加回原坐标，纵向基向量不动。平行四边形的水平宽度为 ${fmt(1+scale)}，竖边长为 1，两个方向都还在。`
      };
    }
  };

  // Ch.16. Center-based retrieval. The centers are normalized vector averages.
  // Estimate relevance with the linear gain in the notes, not 2^grade−1.
  const shelfDocs = [
    {name:'A',dir:-60,grade:0,group:0}, {name:'B',dir:-5,grade:3,group:0},
    {name:'C',dir:12,grade:1,group:1}, {name:'D',dir:28,grade:0,group:1}
  ];
  experiments.twoShelves = {
    prompt: '四页讲义分在甲、乙两个簇。先用 0° 提问，比较检索预算。两簇都读后改到 10°，核对结果总数和先后次序。',
    initial:{budget:1,angle:0},
    controls: choices('budget','读取几个簇',[[1,'最近一簇'],[2,'两簇都读']]) +
      range('angle','同一问题的编码方向（度）',-20,20) + actions(button('tilt','转到 10°',true),reset),
    actions:{tilt(s){s.angle=10;}},
    draw({budget,angle}){
      const rad = a => a * Math.PI / 180;
      const center = [-32.5,20]; // symmetric pairs on the unit circle
      const nearby = Math.abs(angle-center[0])<Math.abs(angle-center[1])?0:1;
      const seen = g => budget===2 || nearby===g;
      const score = d => Math.cos(rad(d.dir-angle));
      const docs = shelfDocs.filter(d=>seen(d.group)).sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name)).slice(0,2);
      const recall = docs.filter(d=>d.grade>0).length/2;
      const ndcg = (docs[0].grade+docs[1].grade/Math.log2(3))/(3+1/Math.log2(3));
      const at = (a,r=149)=>[180+r*Math.sin(rad(a)),205-r*Math.cos(rad(a))];
      const colors=[aqua,pink];
      const graph = path(seq(111,i=>at(i-70)),grid,2)+
        center.map((d,i)=>line(180,205,...at(d),colors[i],1.4,dash)+
          label(...at(d,99),'甲乙'[i],colors[i],'middle','class="ml-tag"')).join('')+
        arrow(at(0,0),at(angle,139),gold,3)+
        shelfDocs.map(d=>{
          const color=seen(d.group)?colors[d.group]:axis;
          return circle(...at(d.dir),5,color) + (docs.includes(d)?ring(...at(d.dir),9,color):'') +
            label(...at(d.dir,172),d.name,color,'middle','font-weight="700"');
        }).join('')+
        label(180,231,`查询 ${fmt(angle)}°  ·  质心最近的是${'甲乙'[nearby]}簇`,gold);
      return {
        picture:svg(`取回 ${docs[0].name} 和 ${docs[1].name}，召回率 ${pct(recall)}`,graph,241)+
          legend([aqua,'甲 · A 与 B'],[pink,'乙 · C 与 D'],[ink,'双圈为前两名']),
        equation:docs.map((d,i)=>`第 ${i+1} 名  <b>${d.name}</b>　内积 ${score(d).toFixed(3)}　等级 ${d.grade}`).join('<br>')+
          `<br>Recall@2 = <b>${pct(recall)}</b>　NDCG@2 = <b>${ndcg.toFixed(3)}</b>`,
        comment:budget===1?`读了 2 页。${nearby===1?'等级 3 的 B 在甲簇，根本没进入候选。':'等级 1 的 C 在乙簇，无法和 A、B 一起比较。'}多读一个簇，再看有多少证据进入前两名。`:
          docs[0].name==='B'?'四页都比较过。B 在 C 前，和人工等级排序一致。两种指标都达到 1。':
          recall===1?'C 比 B 更靠近查询，较高等级的 B 退到第二。两页仍然都在，只有排序分下降。':
          '四页都比较过，B 仍被挤出前两名。此时应检查向量表示和相关性标注，仅扩大检索预算已经无用。'
      };
    }
  };
  // Ch.17. Rows predict the target from an input that is shifted one position.
  // The prompt probability changes without changing any of the later logits.
  experiments.lossLedger = {
    prompt:'先选目标“七”，沿着这一行看它能读哪些输入。换计分方式，再把第一项概率调高。注意蓝色区域有没有变化。',
    initial:{mode:1,word:3,bits:3},
    controls:choices('mode','计入平均损失的目标',[[1,'仅回答'],[0,'全序列']])+
      choices('word','追踪一个预测位置',[[0,'柜'],[1,'号¹'],[2,'？'],[3,'七'],[4,'号²']])+
      choices('bits','模型给“柜”的概率',[[3,'1 / 8'],[2,'1 / 4'],[1,'1 / 2']])+actions(reset),
    draw({mode,word,bits}){
      const tokens=['始','柜','号','？','七','号'];
      const costs=[bits,2,3,1,2], active=i=>mode===0||i>2;
      const loss=sum(costs.filter((_,i)=>active(i))), count=mode?2:5;
      const col=i=>77+i*39, yy=i=>70+38*i;
      const chart=label(28,33,'目标',ink)+label(305,33,'计分',gold)+
        join(5,i=>label(col(i),33,tokens[i],i<=word?aqua:axis))+
        join(5,i=>{
          const top=yy(i)-19;
          return (i===word?rect(4,top-1,352,36,grid,'rx="5"'):'')+
            label(28,yy(i)+4,tokens[i+1],i===word?gold:ink)+
            join(5,j=>rect(col(j)-16,top+2,32,29,j<=i?'#62c3fa':'none',
              `rx="4" fill-opacity="${i===word?1:.32}" stroke="${j<=i?'#62c3fa':axis}"`))+
            rect(270,top+2,70,29,active(i)?gold:'none',`rx="4" stroke="${active(i)?gold:axis}"`)+
            label(305,yy(i)+4,active(i)?costs[i]+' bit':'—',active(i)?'var(--ml-panel)':ink);
        });
      return {
        picture:svg(`预测${tokens[word+1]}，可见输入为${tokens.slice(0,word+1).join('、')}，${active(word)?'计分':'不计分'}`,chart,248)+
          legend(['#62c3fa','蓝格 · 可读输入'],[gold,'金格 · 计分目标']),
        equation:`${active(word)?'本行计入 '+costs[word]+' 比特':'本行不计分'}<br>${mode?'回答':'全序列'}平均损失 = ${loss} / ${count} = <b>${fmt(loss/count)} 比特</b>`,
        comment:`第 ${word+1} 行用「${tokens.slice(0,word+1).join(' ')}」猜「${tokens[word+1]}」。`+
          (mode?'起始标记不作为预测目标。“柜号？”能作为上下文，只对“七号”的两项损失求平均。':'保留同一个因果遮罩，对五个目标都计分。模型把“柜”猜得越准，全序列平均损失就越小。')
      };
    }
  };

  // Ch.18. Keep the four submissions fixed; recompute their grades from the
  // selected verification rule before deriving the relative advantages.
  experiments.rootJudge = {
    prompt:'求 x² = 9 的所有实根，顺序不限。四人交卷后，改一次判分规则。检查有没有漏根得满分或答全却拿零分的情况。',
    initial:{rule:0},
    controls:choices('rule','选择阅卷规则',[[0,'逐字比对'],[1,'比较集合'],[2,'只检查代入']])+actions(reset),
    draw({rule}){
      const submissions=[[-3,3],[3,-3],[3],[-3]];
      const scores=submissions.map(arr=>+(rule===0?arr.join(',')==='-3,3':
        rule===1?arr.every(x=>sq(x)===9)&&new Set(arr).size===2:arr.every(x=>sq(x)===9)));
      const avg=sum(scores)/scores.length;
      const sd=Math.sqrt(sum(scores.map(r=>sq(r-avg)))/scores.length);
      const adv=scores.map(r=>(r-avg)/(sd+1e-6));
      const tally=label(16,26,'答卷',ink,'start')+label(116,26,'奖励',gold)+label(236,26,'组内优势',ink)+
        line(220,39,220,220,axis,1.3,dash)+join(4,i=>{
          const y=65+i*43, width=Math.abs(adv[i])*34;
          const tones=adv[i]<0?pink:aqua;
          return line(14,y+20,346,y+20,grid) +
            label(16,y+5,submissions[i].map(n=>fmt(n)).join('，'),ink,'start')+
            label(116,y+5,scores[i],gold)+
            (width?rect(220-(adv[i]<0?width:0),y-6,width,12,tones,'rx="2"'):circle(220,y,3,ink))+
            label(346,y+5,(adv[i]>0?'+':'')+fmt(adv[i],3),adv[i]?tones:ink,'end');
        });
      return {
        picture:svg(`四份奖励为 ${scores.join('、')}，组内优势为 ${adv.map(v=>fmt(v,3)).join('、')}`,tally,230)+
          legend([pink,'负优势向左'],[aqua,'正优势向右']),
        equation:`通过 <b>${sum(scores)} / 4</b>　平均奖励 ${fmt(avg)}　标准差 ${fmt(sd,3)}<br>优势 = (奖励 − ${fmt(avg)}) / (${fmt(sd,3)} + 10⁻⁶)`,
        comment:[
          '标准串为“−3，3”。第二份列出了同样两个根，只因顺序不同就被判错。它的负优势会让训练误伤一份正确答案。',
          '两份答案完整，两份各漏掉一个根。验算集合与题目要求一致，正负两组的优势绝对值都接近 1。',
          '每人写下的数字都能通过代入，但后两份各少一个根。四个奖励完全相同，组内优势全部为 0。'
        ][rule]
      };
    }
  };

  // Ch.20. Noiseless scalar dynamics x' = x + u, quadratic stage cost and
  // terminal cost x². Draw actual positions from the computed feedback law.
  function railPlan(horizon, price){
    const costs=Array(horizon+1), gains=[], positions=[13], moves=[], bills=[];
    costs[horizon]=1;
    for(let i=horizon-1;i>=0;i--){
      gains[i]=costs[i+1]/(price+costs[i+1]);
      costs[i]=1+price*gains[i];
    }
    for(let i=0;i<horizon;i++){
      moves.push(-gains[i]*positions[i]);
      bills.push(sq(positions[i])+price*sq(moves[i]));
      positions.push(positions[i]+moves[i]);
    }
    bills.push(sq(positions[horizon]));
    return {positions,moves,gains,bills};
  }
  experiments.cameraRail = {
    prompt:'让相机从右边的 13 格处回到中心。点「走一步」查看剩余偏移和这一步的账单。改变移动的单价，比较同样步数的动作。',
    initial:{horizon:3,price:1,stage:0},
    controls:choices('horizon','拍照前可用的调整次数',[[1,'一次'],[3,'三次'],[5,'五次']])+
      choices('price','每单位动作平方的价格 r',[[.25,'0.25'],[1,'1'],[4,'4']])+
      actions(button('step','走一步',true),button('back','退一步'),reset),
    actions:{step(s){s.stage=Math.min(s.horizon,s.stage+1);},back(s){s.stage=Math.max(0,s.stage-1);}},
    change(s){s.stage=0;},
    draw({horizon,price,stage}){
      const {positions,moves,gains,bills}=railPlan(horizon,price);
      const pos=positions[stage], end=stage===horizon;
      const x=v=>30+22*v;
      const bars=positions.map((v,i)=>{
        const h=156+27*i, tone=i===stage?gold:i<stage?aqua:axis;
        return label(16,h+5,i===horizon?'终':i,tone)+
          rect(33,h-5,Math.max(0,v*17),10,tone,'rx="2"')+
          label(341,h+5,fmt(v,3)+' 格',tone,'end');
      }).join('');
      const scene=label(16,24,end?'拍照时刻':`还可调 ${horizon-stage} 次`,ink,'start')+
        label(343,24,`偏移 ${fmt(pos,3)}`,gold,'end')+
        line(x(0),47,x(0),103,aqua,2.2,dash)+line(20,87,338,87,axis,4)+
        join(14,i=>line(x(i),88,x(i),96,axis)+(i%3===0?label(x(i),115,i):''))+
        rect(x(pos)-16,52,32,25,gold,'rx="3"')+rect(x(pos)-11,46,12,7,gold)+
        circle(x(pos),64,9,grid)+circle(x(pos),64,5,aqua)+
        (end?'':arrow([x(pos),85],[x(positions[stage+1]),85],pink,3))+
        line(16,132,344,132,grid)+bars;
      return {
        picture:svg(`时刻 ${stage}，偏移 ${fmt(pos,3)}，${end?'拍照':`下一步移动 ${fmt(moves[stage],3)}`}`,scene,176+27*horizon)+
          legend([aqua,'已走'],[gold,'当前偏移'],[axis,'后续计划']),
        equation:(end?`终点代价 = ${fmt(pos,3)}² ≈ <b>${fmt(bills[stage],3)}</b>`:
          `K = ${fmt(gains[stage],4)}　下一步 u ≈ <b>${fmt(moves[stage],3)}</b><br>这一步的偏移费与动作费 ≈ ${fmt(bills[stage],3)}`)+
          `<br>整段最小代价 ≈ <b>${fmt(sum(bills),3)}</b>`,
        comment:end?`最后偏移 ${fmt(pos,3)} 格。每一步都按偏移和移动的平方收费，终点只收偏移费。切换价格再观察最后一次应该走多远。`:
          `向左移动 ${fmt(-moves[stage],3)} 格，预计下一次偏移为 ${fmt(positions[stage+1],3)} 格。图中各行都从同一个原点量起。`,
        disabled:[...(end?['step']:[]),...(stage===0?['back']:[])]
      };
    }
  };

  // Ch.21. Plot the quantity to maximize, i.e. the negative of the loss.
  experiments.ppoShelf = {
    prompt:'回报固定为 3。把基线从 2 换成 4，先猜哪一侧会变平。再移动金点，检查裁剪到底有没有改变这一项。',
    initial:{baseline:2,ratio:1.4,width:.2},
    controls:choices('baseline','状态基线',[[2,'2 分'],[4,'4 分']])+
      range('ratio','新旧动作概率比 r',.25,1.75,.05)+
      choices('width','裁剪宽度 ε',[[.1,'0.1'],[.2,'0.2'],[.4,'0.4']])+
      actions(button('mirror','移到另一侧',true),reset),
    drag:x=>({ratio:(x-43)/184+.25}),
    actions:{mirror(s){s.ratio=+(2-s.ratio).toFixed(2);}},
    draw({baseline,ratio,width}){
      const advantage=3-baseline,lo=1-width,hi=1+width;
      const term=r=>Math.min(r*advantage,Math.max(lo,Math.min(hi,r))*advantage);
      const value=term(ratio), raw=ratio*advantage;
      const x=r=>43+184*(r-.25), y=v=>128-v*54;
      const flat=Math.abs(value-raw)>1e-8, boundary=Math.abs(ratio-(advantage>0?hi:lo))<1e-8;
      const graph=rect(x(lo),29,x(hi)-x(lo),198,grid,'opacity=".72"')+
        line(35,128,337,128,axis)+line(35,26,35,227,axis)+
        [-1,0,1].map(a=>label(26,y(a)+5,fmt(a),ink,'end')).join('')+
        [lo,hi].map(r=>line(x(r),29,x(r),228,lilac,1.5,dash)+label(x(r),247,fmt(r),lilac)).join('')+
        line(x(.25),y(.25*advantage),x(1.75),y(1.75*advantage),pink,2.4,dash)+
        path([.25,lo,hi,1.75].map(r=>[x(r),y(term(r))]),aqua,3.8)+
        line(x(ratio),y(raw),x(ratio),y(value),gold,1.7)+
        ring(x(ratio),y(raw),7,pink)+circle(x(ratio),y(value),5,gold,'class="ml-grip"')+
        label(18,19,`优势 ${advantage>0?'+1':'−1'}`,ink,'start')+label(341,19,`r = ${fmt(ratio)}`,gold,'end')+
        label(335,247,'r',ink);
      return {
        picture:svg(`优势 ${advantage}，比率 ${fmt(ratio)}，最大化贡献为 ${fmt(value)}`,graph,256)+legend([pink,'粉圈 · 原贡献'],[aqua,'实线 · 取较小值后'],[gold,'金点 · 当前值']),
        equation:`旧概率 0.4 → 新概率 ${fmt(.4*ratio)}<br>rA = ${fmt(raw)}　裁剪后的贡献 C = <b>${fmt(value)}</b>`,
        comment:boundary?'正好位于折点。朝平台方向多移一格，再看贡献是否变化。':
          flat?`曲线已变平。继续${advantage>0?'增加':'减小'}该动作的概率，不再为这一项增加收益。`:
          `这一项仍沿斜线变化。优势${advantage>0?'为正，比率超过 '+fmt(hi):'为负，比率低于 '+fmt(lo)} 才进入平台。`
      };
    }
  };

  window.COURSE_STUDIO = { mount };
})();
