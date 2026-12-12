/* CS336, lecture 8, pp. 32–34. GPipe drains the entire forward pass first.
   A tick is the forward time of one micro-batch on one stage. */
(function () {
  'use strict';
  const stages = 4;
  const samples = 32;
  const ids = [0, 1, 2, 3];
  const gaps = ids.slice(0, -1);

  function schedule(micro, backward) {
    const turn = micro + stages - 1;
    const total = turn * (1 + backward);
    const busy = micro * (1 + backward);
    const idle = total - busy;
    const duration = samples / micro;
    return {micro, backward, turn, total, busy, idle, duration};
  }

  // A forward job crosses one more boundary per tick. The reverse job starts
  // with the last micro-batch and uses one or two ticks per stage.
  function frame(plan, tick) {
    const {micro, turn, backward} = plan;
    const reverse = tick >= turn;
    const phase = reverse ? Math.floor((tick - turn) / backward) : tick;
    const jobs = ids.map(d => {
      const index = phase - (reverse ? stages - 1 - d : d);
      if (index < 0 || index >= micro) return null;
      return reverse ? micro - 1 - index : index;
    });
    const working = jobs.filter(j => j !== null).length;
    return {reverse, phase, jobs, working};
  }

  // The paths and the moving numbers use the same quadratic Bézier curve.
  // Normalized horizontal coordinates let the drawing flex without measuring it.
  function arcs(reverse) {
    const y = reverse ? 0 : 48;
    const control = reverse ? 68 : -20;
    return '<div class="c336m-links ' + (reverse ? 'c336m-b' : 'c336m-f') + '">' +
      '<svg viewBox="0 0 1000 48" preserveAspectRatio="none" focusable="false">' +
      gaps.map(i => {
        const a = 125 + 250 * i;
        return '<path vector-effect="non-scaling-stroke" d="M' + (reverse ? a + 250 : a) + ' ' + y +
          ' Q' + (a + 125) + ' ' + control + ' ' + (reverse ? a : a + 250) + ' ' + y + '"/>';
      }).join('') + '</svg>' +
      gaps.map(() => '<span hidden></span>').join('') + '</div>';
  }

  function percent(a, b) {
    return +(100 * a / b).toFixed(1) + '%';
  }

  function explain(plan, state) {
    const {micro} = plan;
    const {phase, reverse, working, jobs} = state;
    if (micro === 1) {
      const card = jobs.indexOf(0);
      if (reverse && card === 0) return '梯度回到 GPU 0。整轮只有一张卡能算，其余三张都在等。';
      if (reverse) return 'GPU ' + card + ' 算完反向，才能把梯度传给 GPU ' + (card - 1) + '。其余三张卡都空着。';
      if (card === 3) return '整批输入刚到最后一段。没有第二份输入，前三张卡只能等梯度返回。';
      return 'GPU ' + card + ' 正在前向计算。下一张卡要收到它的激活才能开始。';
    }
    if (!reverse) {
      if (phase === 0) return 'GPU 0 先处理 0 号微批次。第一份激活还没算好，其余三张卡暂时空着。';
      if (phase < 3) return 'GPU ' + phase + ' 接到 0 号的激活。GPU 0 已经在算 ' + phase + ' 号，有 ' + working + ' 张卡同时工作。';
      if (phase === 3 && micro > 4) return '从这一格起，四张卡能连续忙 ' + (micro - 3) + ' 格。切成 4 份时，前向只有 1 格能让四张卡同时工作。';
      if (phase === 3) return '0 号刚到 GPU 3，GPU 0 已经在算 3 号。四张卡第一次同时忙起来。';
      if (working === stages) return '四张卡各算一份。GPU 0 处理 ' + jobs[0] + ' 号时，GPU 3 正在处理 ' + jobs[3] + ' 号。';
      if (working === 1) return '最后一份激活到了 GPU 3。等它算完，下一格就从这里开始反向。';
      return 'GPU 0 已经做完所有前向，暂时没有梯度可用。还有 ' + working + ' 张卡在处理余下的输入。';
    }
    if (phase === 0) return '从最后的 ' + (micro - 1) + ' 号开始反传。GPU 3 算出对输入激活的梯度，交给 GPU 2。';
    if (phase < 3) return '梯度已回到 GPU ' + (3 - phase) + '，GPU 0 仍要等。此时有 ' + working + ' 张卡在做反向。';
    if (phase === 3) return '第一份梯度到达 GPU 0。它终于能做反向，另外三张卡也都在算。';
    if (working === stages) return '梯度向左传，每张卡都在做反向。GPU 0 轮到 ' + jobs[0] + ' 号了。';
    if (working === 1) return '最后由 GPU 0 完成 0 号的反向。现在把整轮的空闲与有效时间分别相加。';
    return '还剩 ' + working + ' 张卡在算。右边的卡已没有新的梯度要处理，开始空等。';
  }

  function mount(host) {
    if (!host || host.dataset.motion !== 'pipeline') return () => {};
    host.innerHTML = '<div class="c336m" role="group" aria-label="四张 GPU 的前向和反向传播">' +
      '<div class="c336m-options">' +
      '<div role="group" aria-label="微批次数"><b>微批次</b>' +
        [1, 4, 16, 32].map(n => '<button type="button" data-micro="' + n + '">' + n + '</button>').join('') +
      '</div><span>微批次编号从 0 开始</span>' +
      '<button type="button" data-c336m="cost" aria-pressed="false">反向占两格</button></div>' +
      '<div class="c336m-key"><span>F · 前向传激活 →</span><span>← B · 反向传梯度</span></div>' +
      '<div class="c336m-flow" aria-hidden="true">' + arcs(false) +
        '<div class="c336m-stages">' + ids.map(d => '<div><span>GPU ' + d + '</span><strong></strong><small></small><i></i></div>').join('') + '</div>' +
        arcs(true) + '</div>' +
      '<div class="c336m-story" role="status"></div>' +
      '<div class="c336m-position"><span>拖动 GPU 0 时间线</span><strong></strong></div>' +
      '<div class="c336m-track">' +
        '<div class="c336m-band" aria-hidden="true"><i></i><i></i><i></i><span></span></div>' +
        '<input type="range" min="1" step="1" aria-label="逐格查看四张 GPU 的状态"></div>' +
      '<div class="c336m-controls"><button type="button" data-c336m="play">播放</button>' +
        '<button type="button" data-c336m="prev">上一格</button>' +
        '<button type="button" data-c336m="next">下一格</button>' +
        '<button type="button" data-c336m="turn">看反向</button></div>' +
      '<div class="c336m-results">' + ['空闲 / 有效', '空闲 / 全程', '利用率'].map(label =>
        '<div><span>' + label + '</span><strong></strong><small></small></div>').join('') + '</div>' +
      '<div class="c336m-clock"></div>' +
      '<div class="c336m-race" role="img"></div>' +
      '<div class="c336m-note">固定 32 个样本，先做完所有前向，再倒序反传。单卡处理一个样本的前向用时为 1。各段等速，耗时与样本数成正比，忽略通信和参数更新。比较总耗时请看条形图，动画按格演示。</div>' +
      '</div>';

    const root = host.firstElementChild;
    const get = selector => root.querySelector(selector);
    const list = selector => Array.from(root.querySelectorAll(selector));
    const action = name => get('[data-c336m="' + name + '"]');
    const choices = list('[data-micro]');
    const chips = list('.c336m-stages > div');
    const routes = list('.c336m-links').map(row => ({
      paths: Array.from(row.querySelectorAll('path')),
      numbers: Array.from(row.querySelectorAll('span'))
    }));
    const slider = get('input');
    const band = get('.c336m-band');
    const story = get('.c336m-story');
    const elapsed = get('.c336m-position strong');
    const results = list('.c336m-results > div');
    const reduced = typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let plan = schedule(4, 1);
    let tick = 3;
    let state;
    let running = false, disposed = false, restart = true;
    let handle = null, since = null, offset = 0;

    function totals() {
      const {micro, total, busy, idle, backward, duration} = plan;
      choices.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.micro) === micro)));
      action('cost').setAttribute('aria-pressed', String(backward === 2));
      slider.max = String(total);
      const cell = 100 / total;
      root.style.setProperty('--c336m-cell', cell + '%');
      band.style.gridTemplateColumns = micro + 'fr ' + idle + 'fr ' + (micro * backward) + 'fr';
      [[idle, busy], [idle, total], [busy, total]].forEach(([a, b], i) => {
        results[i].querySelector('strong').textContent = percent(a, b);
        results[i].querySelector('small').textContent = a + ' 格 / ' + b + ' 格';
      });
      get('.c336m-clock').innerHTML = '每份 <b>' + duration + '</b> 个样本，一格用时 <b>' + duration +
        '</b>。每卡<span>计算 <b>' + (busy * duration) + '</b></span>，<span>空等 <b>' + (idle * duration) + '</b></span>。';
      // Unlike the tick ruler above, these bars have a shared absolute time scale.
      const base = stages * samples * (1 + backward);
      const race = get('.c336m-race');
      const compare = [1, micro === 1 ? 4 : micro];
      const descriptions = [];
      race.innerHTML = compare.map(n => {
        const other = schedule(n, backward);
        const time = other.total * other.duration;
        descriptions.push(n + ' 份用时 ' + time);
        return '<span>' + n + ' 份</span><span class="c336m-timebar">' +
          '<i style="width:' + (100 * other.busy * other.duration / base) + '%"></i>' +
          '<i style="width:' + (100 * other.idle * other.duration / base) + '%"></i></span>' +
          '<b>共 ' + time + '</b>';
      }).join('');
      race.setAttribute('aria-label', '同一批样本的总耗时对比，' + descriptions.join('，'));
    }

    function move(progress) {
      const {reverse} = state;
      const segment = reverse ? (tick - plan.turn) % plan.backward : 0;
      // The traveling dots show dependencies, with no separate communication tick.
      const t = (segment + progress) / (reverse ? plan.backward : 1);
      const arch = 136 * t * (1 - t);
      const start = reverse ? 37.5 : 12.5;
      const route = routes[Number(reverse)];
      route.numbers.forEach((point, i) => {
        if (point.hidden) return;
        point.style.left = (start + (reverse ? -25 : 25) * t + 25 * i) + '%';
        point.style.top = (reverse ? arch : 48 - arch) + 'px';
      });
      chips.forEach((card, d) => {
        if (state.jobs[d] !== null) card.style.setProperty('--c336m-fill', String(t));
      });
    }

    function draw(progress) {
      const {total, turn, backward} = plan;
      state = frame(plan, tick);
      const {reverse, phase, jobs, working} = state;
      const labels = [];
      chips.forEach((card, d) => {
        const j = jobs[d];
        const busy = j !== null;
        const wait = reverse ? (phase < stages - 1 - d ? '等梯度' : '已完成') :
          (phase < d ? '等激活' : '等梯度');
        const detail = busy ? (reverse ? '反向' : '前向') : wait;
        card.dataset.pass = busy ? (reverse ? 'b' : 'f') : 'idle';
        card.querySelector('strong').textContent = busy ? (reverse ? 'B' : 'F') + j : '—';
        card.querySelector('small').textContent = detail;
        labels.push('GPU ' + d + ' ' + detail + (busy ? ' ' + j + ' 号' : ''));
      });
      routes.forEach((route, b) => {
        route.paths.forEach((path, i) => {
          const from = i + b;
          const show = b === Number(reverse) && jobs[from] !== null;
          path.classList.toggle('c336m-live', show);
          route.numbers[i].hidden = !show;
          if (show) route.numbers[i].textContent = jobs[from];
        });
      });
      slider.value = String(tick + 1);
      const slot = '第 ' + (tick + 1) + ' / ' + total + ' 格';
      slider.setAttribute('aria-valuetext', slot + '。' + labels.join('，'));
      elapsed.textContent = slot + ' · ' + working + ' 卡在算';
      story.textContent = explain(plan, state) +
        (reverse && backward === 2 ? ' 反向第 ' + ((tick - turn) % 2 + 1) + ' / 2 格。' : '');
      band.style.setProperty('--c336m-left', (100 * tick / total) + '%');
      action('prev').disabled = tick === 0;
      action('next').disabled = tick === total - 1;
      action('turn').textContent = reverse ? '回开头' : '看反向';
      move(progress);
    }

    function pause() {
      running = false;
      if (handle !== null) window.cancelAnimationFrame(handle);
      handle = null;
      since = null;
      story.setAttribute('aria-live', 'polite');
      action('play').textContent = restart ? (tick === plan.total - 1 ? '重播' : '播放') :
        (tick === 0 && offset === 0 ? '播放' : '继续');
    }

    function advance(now) {
      if (!running || disposed) return;
      if (since === null) since = now;
      // Pause the clock while the tab is hidden. Never skip past the last slot.
      const ms = reduced ? 800 : Math.max(220, Math.min(1050, 10000 / plan.total));
      offset += Math.min(Math.max(0, now - since), 100) / ms;
      since = now;
      if (offset >= 1) {
        if (tick === plan.total - 1) {
          restart = true;
          pause();
          move(1);
          return;
        }
        offset -= 1;
        tick++;
        draw(reduced ? 0.5 : offset);
      } else if (!reduced) move(offset);
      handle = window.requestAnimationFrame(advance);
    }

    function play() {
      if (running) { pause(); return; }
      if (restart) { tick = 0; offset = 0; }
      restart = false;
      running = true;
      since = null;
      story.setAttribute('aria-live', 'off');
      action('play').textContent = '暂停';
      draw(reduced ? 0.5 : offset);
      handle = window.requestAnimationFrame(advance);
    }

    function seek(index, preview) {
      tick = Math.max(0, Math.min(plan.total - 1, index));
      restart = preview || tick === plan.total - 1;
      offset = 0;
      pause();
      draw(0.5);
    }

    function choose(event) {
      const button = event.target.closest('button');
      if (!button || disposed || button.disabled) return;
      if (button.dataset.micro) {
        plan = schedule(Number(button.dataset.micro), plan.backward);
        totals();
        seek(stages - 1, true);
      } else if (button === action('cost')) {
        const before = plan;
        plan = schedule(plan.micro, 3 - plan.backward);
        totals();
        seek(state.reverse ? plan.turn + state.phase * plan.backward : tick, restart);
        story.textContent = '每卡计算从 ' + before.busy + ' 格变为 ' + plan.busy + ' 格，空等从 ' +
          before.idle + ' 格变为 ' + plan.idle + ' 格。两项同比例变化，利用率仍是 ' + percent(plan.busy, plan.total) + '。';
      } else if (button === action('play')) play();
      else if (button === action('turn')) seek(state.reverse ? 0 : plan.turn, false);
      else seek(tick + (button === action('prev') ? -1 : 1), false);
    }
    const scrub = () => seek(Number(slider.value) - 1, false);
    const hide = () => { if (document.hidden && running) pause(); };
    root.addEventListener('click', choose);
    slider.addEventListener('input', scrub);
    document.addEventListener('visibilitychange', hide);
    totals();
    draw(0.5);
    return function cleanup() {
      disposed = true;
      pause();
      root.removeEventListener('click', choose);
      slider.removeEventListener('input', scrub);
      document.removeEventListener('visibilitychange', hide);
      root.remove();
    };
  }
  window.COURSE_MOTION = {mount};
})();
