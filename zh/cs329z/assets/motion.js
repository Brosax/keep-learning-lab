/* DyLAN · CS329Z Lecture 8 p.26, Liu et al. Fig. 2, Eq. (11) and Appendix B.2.
 * Two slices of one matrix. Only the middle edge belongs to both.
 * Keep credits in integer tenths until display, including the counterfactuals.
 */
(() => {
  'use strict';
  const agents = [1, 3, 4];
  const givenByThree = [4, 5, 1];
  const receivedByThree = [7, 5, 4];
  const stops = ['递交', '拆分', '换位', '汇总'];
  const times = [5000, 6200, 6200, 5700];
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const spread = i => (i - 1) * 35;

  function mount(host) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const still = () => reduced.matches || typeof window.requestAnimationFrame !== 'function';
    const find = sel => host.querySelector(sel);
    const all = sel => Array.from(host.querySelectorAll(sel));
    const nodes = side => agents.map((a, i) =>
      `<span class="zt-agent zt-a${a} zt-${side}" style="top:${50 + spread(i)}%">${a}</span>`
    ).join('');
    const strands = agents.map(a => `<g class="zt-a${a}">
      <path class="zt-rail"/>
      <path class="zt-flow"/>
      <path class="zt-tip"/>
    </g>`).join('');
    const marks = agents.map(a => `<span class="zt-weight zt-a${a}"></span>`).join('');
    const buttons = stops.map((label, i) =>
      `<button type="button" data-zt-step="${i}" aria-label="第 ${i + 1} 步，${label}">${label}</button>`
    ).join('');
    const variants = [0, ...agents].map(a =>
      `<button type="button" data-zt-dissent="${a}">${a ? a + ' 号' : '无人'}</button>`
    ).join('');

    host.innerHTML = `<div class="zt-trace">
      <div class="zt-head" aria-hidden="true">
        <b>第 3 轮</b><span class="zt-way"></span><b>第 4 轮</b>
      </div>
      <div class="zt-diagram" role="img">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          ${strands}
        </svg>
        ${nodes('left')}${nodes('right')}${marks}
        <div class="zt-points" aria-hidden="true"></div>
      </div>
      <div class="zt-units" aria-hidden="true"></div>
      <div class="zt-read" role="status" aria-atomic="true">
        <strong class="zt-total"></strong><span class="zt-note"></span>
      </div>
      <div class="zt-controls" role="group" aria-label="回放两轮之间的分数传递">
        <button type="button" data-zt-play></button>${buttons}
      </div>
      <div class="zt-votes" hidden>
        <span>末轮谁答得不同？</span>
        <div role="group" aria-label="末轮谁答得不同">${variants}</div>
      </div>
      <div class="zt-source">权重取自第 8 讲 p.26，2 号已退出。假设第 4 轮结束，按 DyLAN 论文式 (11) 和附录 B.2 分配。选人时还要把同一智能体各轮的贡献相加。</div>
    </div>`;

    const root = find('.zt-trace');
    const play = find('[data-zt-play]');
    const stepButtons = all('[data-zt-step]');
    const voteButtons = all('[data-zt-dissent]');
    const graph = find('.zt-diagram');
    const units = find('.zt-units');
    const points = find('.zt-points');
    const rows = agents.map(a => ({
      left: find('.zt-left.zt-a' + a), right: find('.zt-right.zt-a' + a),
      rail: find('.zt-a' + a + ' .zt-rail'), flow: find('.zt-a' + a + ' .zt-flow'),
      tip: find('.zt-a' + a + ' .zt-tip'), mark: find('.zt-weight.zt-a' + a)
    }));
    let step = 0, dissent = 0, reverse, focusLeft;
    let beads, tiles, weights;
    let raf = 0, elapsed = 0, previous = null, playing = false, paused = false, auto = false, gone = false;

    function playerLabel() {
      const label = still() ? (step === 3 ? '重看' : '下一步') :
        playing ? '暂停' : paused ? '继续' : step === 3 ? '重播' : '播放';
      play.textContent = label;
      play.setAttribute('aria-label', label + (still() ? '分镜' : '动画'));
      play.dataset.running = String(playing);
    }

    // One segment is one tenth of a voter's share. No share is assigned to a dissenter.
    function buildUnits() {
      const contents = [];
      if (step < 2) {
        const colored = givenByThree.flatMap((n, i) => Array(n).fill(agents[i]));
        if (step === 1) contents.push(...Array(10).fill(0));
        contents.push(...colored);
        if (step === 1) contents.push(...Array(10).fill(0));
      } else {
        agents.forEach((a, i) => {
          if (a !== dissent) for (let j = 0; j < 10; j++) contents.push(j < weights[i] ? a : 0);
        });
      }
      const n = contents.length;
      let lit = 0, blank = contents.filter(Boolean).length;
      units.innerHTML = contents.map((a, j) => {
        const destination = a ? lit++ : blank++;
        return `<i class="zt-a${a}" data-to="${destination}" style="width:${100 / n}%;left:${j * 100 / n}%"></i>`;
      }).join('');
      tiles = all('.zt-units i').map((tile, j) => ({
        tile, from: j * 100 / n, to: Number(tile.dataset.to) * 100 / n
      }));
      const particles = [];
      weights.forEach((k, row) => {
        for (let j = 0; j < (reverse ? k : 1); j++) {
          if (agents[row] !== dissent) particles.push({row, j});
        }
      });
      points.innerHTML = particles.map(({row}) => `<i class="zt-a${agents[row]}"></i>`).join('');
      beads = all('.zt-points i').map((dot, j) => ({...particles[j], dot}));
    }

    function scene(index, omitted = 0) {
      step = index;
      dissent = omitted;
      reverse = step % 2 === 1;
      focusLeft = step >= 2;
      weights = focusLeft ? receivedByThree : givenByThree;
      const contributions = weights.filter((_, i) => agents[i] !== dissent);
      const n = contributions.length * 10;
      const k = contributions.reduce((a, b) => a + b, 0);
      const total = `${k} / ${n} ${dissent ? '=' : '≈'} ${(100 * k / n).toFixed(1)}%`;
      const last = dissent
        ? `${dissent} 号这次没分到末轮的 1 分，另外两人各拿一半。去掉${dissent === 1 ? '较高' : '较低'}的权重后，3 号这轮的贡献从 53.3% ${dissent === 1 ? '降到' : '升到'} ${(100 * k / n).toFixed(1)}%。`
        : '三人各分得 1/3，沿三条边送回 7 格、5 格、4 格。若 4 号没给出共同答案，3 号这轮的得分会升还是降？';
      const text = [
        ['回答向右 →', '0.4 + 0.5 + 0.1 = 1',
          '右边的 3 号读了上一轮的三份回答，给每份回答一个权重。哪一份占了一半？'],
        ['分数向左 ←', '(4 + 5 + 1) / 30 = 1/3',
          '假设末轮三人同答，平分 1 分，每人各有 10 格。右边 3 号把其中 5 格分给自己上一轮的回答。'],
        ['回答向右 →', '7 / 10　 5 / 10　 4 / 10',
          '改看左边 3 号写的那份回答。中间的 0.5 没变。三人各有 10 格，这次要从三组里分别取出几格？'],
        ['分数向左 ←', total, last]
      ][step];
      root.dataset.step = String(step);
      find('.zt-way').textContent = text[0];
      find('.zt-total').textContent = text[1];
      find('.zt-note').textContent = text[2];
      find('.zt-votes').hidden = step !== 3;
      stepButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === step)));
      voteButtons.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.ztDissent) === dissent)));
      rows.forEach(({left, right, mark}, i) => {
        left.hidden = step === 3 && i !== 1;
        right.hidden = !focusLeft && i !== 1;
        left.classList.toggle('zt-focus', focusLeft && i === 1);
        right.classList.toggle('zt-focus', !focusLeft && i === 1);
        right.classList.toggle('zt-off', agents[i] === dissent);
        mark.textContent = agents[i] === dissent ? '0 分' :
          reverse ? `${weights[i]}/${n}` : (weights[i] / 10).toFixed(1);
      });
      graph.setAttribute('aria-label', `第 ${step + 1} 步，${text[0]}。${agents.map((a, i) =>
        `${focusLeft ? '第 4 轮' : '第 3 轮'}${a} 号，${rows[i].mark.textContent}`).join('。')}。`);
      buildUnits();
      playerLabel();
    }

    // Normalised cubic with linear x. Switching the focus preserves the central edge.
    function draw(ms) {
      const pivot = step === 2 ? ease(ms / 750) : Number(focusLeft);
      const start = step === 2 ? 750 : 0;
      const progress = clamp((ms - start) / 2100);
      const opacity = 1 - 4 * pivot * (1 - pivot);
      const yAt = (i, t) => 50 + spread(i) * ((1 - pivot) * (1 - ease(t)) + pivot * ease(t));
      rows.forEach(({rail, flow, tip, mark, left, right}, i) => {
        const active = agents[i] !== dissent;
        const y0 = yAt(i, 0), y1 = yAt(i, 1);
        const d = `M0 ${y0} C33.333 ${y0} 66.667 ${y1} 100 ${y1}`;
        rail.setAttribute('d', d);
        // Draw the exact subcurve reached by the pulse. A dash length in SVG
        // units would change with the aspect ratio of this responsive drawing.
        const front = ease(progress);
        const a = reverse ? 1 - front : 0, b = reverse ? 1 : front;
        const tangent = t => 2 * t * (1 - t) * (y1 - y0) * front;
        flow.setAttribute('d', [
          'M', 100 * a, yAt(i, a), 'C', 100 * (a + front / 3), yAt(i, a) + tangent(a),
          100 * (b - front / 3), yAt(i, b) - tangent(b), 100 * b, yAt(i, b)
        ].join(' '));
        const visible = i === 1 ? 1 : opacity;
        rail.style.opacity = String(visible);
        flow.style.opacity = active ? String(visible) : '0';
        flow.style.strokeWidth = (2 + weights[i] * 0.76) + 'px';
        const t = 0.23 + 0.54 * pivot;
        mark.style.left = (100 * t) + '%';
        mark.style.top = yAt(i, t) + '%';
        mark.style.opacity = String(step === 2 && i !== 1 ? ease((pivot - 0.55) / 0.45) : 1);
        const x = 0.405 + 0.19 * pivot;
        const back = x + (reverse ? 0.022 : -0.022);
        const peak = `${100 * x} ${yAt(i, x)}`;
        tip.setAttribute('d', `M${100 * back} ${yAt(i, back) - 2.4} L${peak} L${100 * back} ${yAt(i, back) + 2.4}`);
        tip.style.opacity = active ? String(visible * ease((front - (reverse ? 1 - x : x)) * 5)) : '0';
        if (i !== 1) {
          left.style.opacity = String(1 - pivot);
          right.style.opacity = String(pivot);
        }
      });
      beads.forEach(({row, dot, j}) => {
        const travel = clamp((progress - j * 0.064) / (reverse ? 0.60 : 1));
        const x = reverse ? 1 - ease(travel) : ease(travel);
        dot.style.left = (100 * x) + '%';
        dot.style.top = yAt(row, x) + '%';
        dot.style.opacity = String(clamp(Math.min(x, 1 - x) * 18));
      });
      if (step === 3) {
        const blend = ease((ms - 1850) / 1050);
        tiles.forEach(({tile, from, to}) => {
          tile.style.left = (from + (to - from) * blend) + '%';
        });
      }
    }

    function stop() {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
      playing = false;
      previous = null;
      playerLabel();
    }
    function tick(now) {
      if (gone || !playing) return;
      if (previous !== null) elapsed += Math.min(100, Math.max(0, now - previous));
      previous = now;
      if (auto && elapsed >= times[step] && step < 3) {
        elapsed -= times[step];
        scene(step + 1);
      }
      const end = auto ? times[step] : 3050;
      if (elapsed < 3100) draw(elapsed);
      if (elapsed < end) raf = window.requestAnimationFrame(tick);
      else {
        auto = false;
        stop();
      }
    }

    function run() {
      playing = true;
      paused = false;
      playerLabel();
      raf = window.requestAnimationFrame(tick);
    }

    function jump(index, omitted = 0) {
      stop();
      paused = auto = false;
      elapsed = 0;
      scene(index, omitted);
      draw(still() ? times[step] : 0);
      if (!still()) run();
    }
    function click(event) {
      const b = event.target.closest('button');
      if (!b || gone) return;
      if (b === play) {
        if (still()) jump((step + 1) % 4);
        else if (playing) {
          paused = true;
          stop();
        } else {
          if (!paused) {
            auto = true;
            elapsed = 0;
            if (step === 3) scene(0);
          }
          run();
        }
      } else if (b.hasAttribute('data-zt-step')) jump(Number(b.dataset.ztStep));
      else if (b.hasAttribute('data-zt-dissent')) jump(3, Number(b.dataset.ztDissent));
    }
    function preferenceChanged() {
      paused = auto = false;
      stop();
      draw(times[step]);
    }

    scene(0);
    draw(times[0]);
    root.addEventListener('click', click);
    reduced.addEventListener?.('change', preferenceChanged);
    return () => {
      gone = true;
      stop();
      root.removeEventListener('click', click);
      reduced.removeEventListener?.('change', preferenceChanged);
    };
  }
  window.COURSE_MOTION = {mount};
})();
