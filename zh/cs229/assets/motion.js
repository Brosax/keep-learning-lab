/* CS229, lecture 13. A dissection of the one-dimensional k-means objective. */
(() => {
  'use strict';
  const unit = 48, baseline = 169;
  const X = x => 60 + unit * x;
  const Y = y => baseline - unit * y;
  const clamp = n => Math.min(1, Math.max(0, n));
  const ease = n => n * n * (3 - 2 * n);
  const phase = (p, a, b) => ease(clamp((p - a) / (b - a)));
  const lerp = (a, b, t) => a + (b - a) * t;
  const fmt = n => String(+n.toFixed(4));
  const set = (el, attrs) => {
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  };

  function pair(side, m) {
    return `<g class="d229-${side}">
      <g class="d229-raw">
        <rect/><rect/>
      </g>
      <g class="d229-cut">
        <rect/><rect/><rect/><rect class="d229-gold"/><rect class="d229-gold"/>
      </g>
      <g class="d229-units">
        <path d="M${X(m - 1)} ${baseline}v-48h96v48Z M${X(m)} ${baseline}v-48"/>
        <text x="${X(m - .5)}" y="151">1</text>
        <text x="${X(m + .5)}" y="151">1</text>
      </g>
      <path class="d229-guide" d="M${X(m)} ${baseline}v-108 M${X(m - 1)} ${Y(1)}h96"/>
    </g>`;
  }

  function points() {
    return [0, 2, 8, 10].map(n => `<g class="d229-${n < 5 ? 'left' : 'right'}">
      <circle cx="${X(n)}" cy="${baseline}" r="7" fill="currentColor"/>
      <text x="${X(n)}" y="205">${n}</text>
    </g>`).join('');
  }

  function center() {
    return `<g class="d229-center">
      <circle r="23" fill="transparent"/>
      <path d="M-13 -13L-6 -6 M6 6L13 13 M-13 13L-6 6 M6 -6L13 -13" stroke="#101c2a" stroke-width="8"/>
      <path d="M-13 -13L-6 -6 M6 6L13 13 M-13 13L-6 6 M6 -6L13 -13" stroke="currentColor" stroke-width="4"/>
    </g>`;
  }

  function markup() {
    return `<div class="d229">
      <div class="d229-board">
        <div class="d229-sum">
          <div class="d229-terms"></div>
          <div class="d229-total">J = <strong data-distortion>8</strong></div>
        </div>
        <svg class="d229-scene" viewBox="0 0 600 218" role="img">
          <path class="d229-axis" d="M21 169H579 M569 163L579 169L569 175"/>
          <path class="d229-ticks" d="${Array.from({length: 11}, (_, i) => `M${X(i)} 165v8`).join('')}"/>
          <g class="d229-curve">
            <path d="M218 47H382 M218 119H382" class="d229-guide"/>
            <text x="169" y="36" class="d229-ylabel">J</text>
            <text x="195" y="54">8</text><text x="195" y="126">4</text>
            <text x="218" y="149">0</text><text x="300" y="149">1</text>
            <text x="382" y="149">2</text><text x="418" y="149">μ₁</text>
            <path class="d229-parabola" d="M218 47Q300 191 382 47"/>
            <path class="d229-projection"/>
            <circle class="d229-score" r="7"/>
          </g>
          ${pair('left', 1)}${pair('right', 9)}
          <text class="d229-extra" x="300"></text>
          ${points()}${center()}${center()}
        </svg>
        <label class="d229-control">
          <span class="d229-left">μ₁ = <b>0</b></span>
          <input type="range" min="0" max="2" step="0.01" value="0" aria-label="左中心位置，右中心对称移动">
          <span class="d229-right">μ₂ = <b>10</b></span>
        </label>
      </div>
      <div class="d229-actions">
        <button type="button" data-dist="mean">移到均值</button>
        <button type="button" data-dist="over">越过半格</button>
        <button type="button" data-dist="cut" aria-pressed="false">剪开重拼</button>
        <button type="button" data-dist="reset">复位</button>
      </div>
      <div class="d229-note"></div>
      <span class="d229-readout" role="status" aria-atomic="true"></span>
    </div>`;
  }

  function square(el, x, y, w, h = w) {
    set(el, {x: X(x), y: Y(y + h), width: unit * w, height: unit * h});
  }

  // Local coordinates u run from -1 to 1 with the larger square on the
  // positive side. Reflect a pair to get the same construction on either side.
  // Its top row has height d and widths d, 1-d, d. The middle strip exactly
  // fills the notch over the short square. Each end leaves a d-by-d tile.
  function construction(group, m) {
    const raw = group.querySelector('.d229-raw'), cut = group.querySelector('.d229-cut');
    const [small, large] = raw.querySelectorAll('rect');
    const [foot, base, strip, outer, inner] = cut.querySelectorAll('rect');
    const units = group.querySelector('.d229-units'), guide = group.querySelector('.d229-guide');
    return (center, d, p) => {
      const sign = center <= m ? 1 : -1;
      const left = (u, w) => m + (sign > 0 ? u : -u - w);
      const short = 1 - d, long = 1 + d;
      const reveal = phase(p, 0, .14);
      square(small, left(-1, short), 0, short);
      square(large, left(-d, long), 0, long);
      set(raw, {opacity: 1 - reveal});
      set(guide, {opacity: 1 - reveal});
      set(cut, {opacity: reveal});
      set(units, {opacity: phase(p, .94, 1)});
      if (!reveal) return;

      square(foot, left(-1, short), 0, short);
      square(base, left(-d, long), 0, long, 1);
      const slide = phase(p, .62, .83), drop = phase(p, .83, .96);
      square(strip, left(-slide, short), 1 - d * drop, short, d);

      // Lift the outer tile first so the two do not pass through each other.
      const rise = phase(p, .14, .32), move = phase(p, .32, .68), fall = phase(p, .68, .87);
      const tiles = [left(-d, d), left(short, d)];
      const [far, near] = sign === (m < 5 ? 1 : -1) ? tiles : tiles.reverse();
      const target = m < 5 ? 5 - d : 5;
      const bottom = 1 + .12 * Math.sin(Math.PI * move) - fall;
      square(outer, lerp(far, target, move), bottom + d * rise, d);
      square(inner, lerp(near, target, move), bottom, d);
    };
  }

  function mount(host) {
    if (host.dataset.motion !== 'distortion') return;
    host.innerHTML = markup();
    const get = selector => host.querySelector(selector);
    const svg = get('.d229-scene'), slider = get('.d229-control input');
    const centers = svg.querySelectorAll('.d229-center'), values = host.querySelectorAll('.d229-control b');
    const left = construction(get('g.d229-left'), 1), right = construction(get('g.d229-right'), 9);
    const curve = get('.d229-curve'), dot = get('.d229-score'), projection = get('.d229-projection');
    const extra = get('.d229-extra'), terms = get('.d229-terms'), total = get('[data-distortion]');
    const note = get('.d229-note'), readout = get('.d229-readout'), cut = get('[data-dist="cut"]');
    let t = 0, split = 0, frame = 0, closed = false, targetSplit = 0;
    const reduced = () => !window.requestAnimationFrame || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    function explanation(d, a, b, cost) {
      if (split === 1) {
        if (!d) return '金色面积归零，只剩四个单位方格，J 最小。即使单独移动一个中心，离开均值 d 也会给这一对点多添 2d²。';
        return `每个中心偏离均值 d = ${fmt(d)}。四个单位方格加上四块边长 d 的金色小方块，正好是 J = 4 + 4d²。拖动滑杆，让金色消失。`;
      }
      if (t === 0) return '把样本到金色十字的距离当作边长。拖动任一十字，两个中心会对称移动，曲线上的金点记录总面积 J。';
      if (t === 1) return '四块面积都是 1。再走半格，总面积还会是 4 吗？按「剪开重拼」看多出来的面积藏在哪里。';
      return `每一对点贡献 ${a}² + ${b}² = ${fmt(cost / 2)}。${t > 1 ? '中心越过均值，面积又开始增加。' : '两条边长之和仍是 2。'}试着剪开重拼。`;
    }

    function draw(resting = false) {
      // The centers move equal distances inward. With 0 <= t <= 2 the
      // partition never changes: its boundary is always at x = 5.
      const u = 10 - t, d = Math.abs(1 - t), cost = 4 + 4 * d * d;
      left(t, d, split);
      right(u, d, split);
      set(centers[0], {transform: `translate(${X(t)} ${baseline})`});
      set(centers[1], {transform: `translate(${X(u)} ${baseline})`});
      const x = 218 + 82 * t, y = 119 - 18 * (cost - 4);
      set(curve, {opacity: 1 - phase(split, 0, .19)});
      set(dot, {cx: x, cy: y});
      set(projection, {d: `M${x} ${y}V119`});
      set(extra, {opacity: phase(split, .85, 1), y: Y(2 * d) - 19});
      extra.textContent = d === 0 ? '多出 0' : `4d² = ${fmt(cost - 4)}`;
      total.textContent = fmt(cost);
      const a = fmt(t), b = fmt(2 - t);
      terms.innerHTML = split < .9
        ? `<span class="d229-left">${a}² + ${b}²</span> + <span class="d229-right">${b}² + ${a}²</span>`
        : `4 + <span class="d229-remainder">4 × ${fmt(d)}²</span>`;
      values[0].textContent = a;
      values[1].textContent = fmt(u);
      slider.value = a;
      const description = `两个中心在 ${a} 和 ${fmt(u)}，各离均值 ${fmt(d)}。总面积 J 为 ${fmt(cost)}。`;
      set(slider, {'aria-valuetext': description});
      set(svg, {'aria-label': description + (split < .9 ?
        `四个正方形的边长依次为 ${a}、${b}、${b}、${a}。曲线最低点在左中心等于 1 时。` :
        '四个单位方格之外，金色部分是四个边长等于均值偏差的小正方形。')});
      if (resting) {
        note.textContent = explanation(d, a, b, cost);
        readout.textContent = description;
      } else if (split === 1) {
        note.textContent = '四个单位方格不动。中心越接近均值，金色面积越小。';
      } else if (split > 0 && !targetSplit) {
        note.textContent = '把金色方块拼回两边，恢复原来的平方项。';
      } else if (split > 0 && d === 1) {
        note.textContent = '每个大正方形恰好切成四块。把上面两块搬到中央。';
      } else if (split > 0) {
        note.textContent = split < .63 ? '从每个大正方形顶部切出两个金色小方块。' : '把剩下的长条平移，恰好能补齐小正方形上方的缺口。';
      } else {
        note.textContent = '留意十字两侧，一条边缩短，另一条边变长。';
      }
    }

    function stop() {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
    }
    function play(steps) {
      if (closed) return;
      stop();
      targetSplit = steps[steps.length - 1].split;
      cut.textContent = targetSplit ? '拼回原图' : '剪开重拼';
      set(cut, {'aria-pressed': !!targetSplit});
      const advance = () => {
        if (closed) return;
        const goal = steps.shift(), from = {t, split};
        const finish = () => {
          t = goal.t;
          split = goal.split;
          frame = 0;
          if (steps.length) advance();
          else draw(true);
        };
        if (!goal.ms || reduced() || (goal.t === t && goal.split === split)) return finish();
        let start;
        function tick(time) {
          if (closed) return;
          start ??= time;
          const p = clamp((time - start) / goal.ms);
          if (p === 1 || reduced()) return finish();
          t = Math.round(100 * lerp(from.t, goal.t, ease(p))) / 100;
          split = lerp(from.split, goal.split, p);
          draw();
          frame = window.requestAnimationFrame(tick);
        }
        frame = window.requestAnimationFrame(tick);
      };
      advance();
    }
    const seek = v => play([{t: Math.round(200 * clamp(v / 2)) / 100, split: targetSplit}]);
    slider.addEventListener('input', () => seek(+slider.value));
    get('[data-dist="mean"]').addEventListener('click', () => play([{t: 1, split: targetSplit, ms: 1750}]));
    get('[data-dist="over"]').addEventListener('click', () => play([{t: 1.5, split: targetSplit, ms: 1750}]));
    get('[data-dist="reset"]').addEventListener('click', () => play([{t: 0, split: 0}]));
    cut.addEventListener('click', () => {
      if (targetSplit) return play([{t, split: 0, ms: 1800}]);
      if (t === 1) return play([{t: 1.5, split: 0, ms: 900}, {t: 1.5, split: 1, ms: 3000}]);
      play([{t, split: 1, ms: 3000}]);
    });

    // Keep the same SVG and pointer capture throughout a drag. The native
    // slider offers the same state space to keyboards and assistive tech.
    let map;
    function drag(event) {
      if (closed || !svg.hasPointerCapture(event.pointerId)) return;
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const {x} = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      if (!map) map = x < 188 ? px => (px - X(0)) / unit :
        x > 412 ? px => (X(10) - px) / unit : px => (px - 218) / 82;
      seek(map(x));
    }
    svg.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || closed) return;
      map = null;
      svg.setPointerCapture(event.pointerId);
      if (event.pointerType !== 'touch') drag(event);
    });
    svg.addEventListener('pointermove', drag);
    svg.addEventListener('pointerup', drag);
    draw(true);
    return () => { closed = true; stop(); };
  }

  window.COURSE_MOTION = {mount};
})();
