/* CS230 · C4M1 p.17. A window, three dot products and a single output.
   Values follow the printed image and filter, with no bias or padding. */
(() => {
  'use strict';
  const image = [
    [2, 3, 7, 4, 6, 2, 9],
    [6, 6, 9, 8, 7, 4, 3],
    [3, 4, 8, 3, 8, 9, 7],
    [7, 8, 3, 6, 6, 3, 4],
    [4, 2, 1, 8, 3, 4, 6],
    [3, 2, 4, 1, 9, 8, 3],
    [0, 1, 3, 9, 2, 1, 4]
  ];
  const filter = [[3, 4, 4], [1, 0, 2], [-1, 0, 3]];
  const sum = row => row.reduce((total, x) => total + x, 0);
  const seq = n => Array.from({ length: n }, (_, i) => i);

  function convolve(stride) {
    const size = 1 + Math.floor((image.length - filter.length) / stride);
    const entries = seq(size * size).map(index => {
      const row = Math.floor(index / size), col = index % size;
      const y = row * stride, x = col * stride;
      const patch = image.slice(y, y + 3).map(r => r.slice(x, x + 3));
      const sums = patch.map((r, i) => sum(r.map((pixel, j) => pixel * filter[i][j])));
      return { x, y, row, col, patch, sums, total: sum(sums) };
    });
    return { stride, entries, size, last: (size - 1) * stride };
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  function ease(t, start, end) {
    const u = Math.min(1, Math.max(0, (t - start) / (end - start)));
    return u * u * (3 - 2 * u);
  }
  function at(node, x, y) {
    node.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
  }
  function visible(node, opacity) {
    node.setAttribute('opacity', opacity.toFixed(3));
  }

  // Two coordinate systems keep every number legible without measuring the reader.
  const layouts = [
    { mode: 'wide', width: 690, height: 276,
      left: 21, top: 50, tile: 31, termsX: 271, termsY: 72, dx: 50, dy: 39,
      subtotal: 462, baseline: 237, outX: 601, outY: 153, outputTile: [0, 34, 49, 56] },
    { mode: 'narrow', width: 312, height: 433,
      left: 53, top: 49, tile: 28, termsX: 2, termsY: 285, dx: 42, dy: 33,
      subtotal: 151, baseline: 414, outX: 242, outY: 336, outputTile: [0, 27, 38, 46] }
  ];

  const text = (x, y, value, cls = '') => `<text x="${x}" y="${y}" class="${cls}">${value}</text>`;
  const box = (x, y, w, h, cls, r = 3) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`;
  const path = (d, cls) => `<path d="${d}" class="${cls}"/>`;

  function drawing(svg, layout, model) {
    const { left, top, tile, termsX, termsY, dx, dy, subtotal, baseline, outX, outY } = layout;
    const { size, stride, entries, last } = model;
    const narrow = layout.mode === 'narrow';
    const side = layout.outputTile[stride];
    const labelY = narrow ? 265 : 12;
    const ox = col => outX + (col - (size - 1) / 2) * side;
    const oy = row => outY + (narrow && size === 5 ? 16 : 0) + (row - (size - 1) / 2) * side;
    const tx = col => termsX + (col + .5) * dx;
    const ty = row => termsY + (row + .5) * dy;
    const ix = col => left + (col + .5) * tile;
    const iy = row => top + (row + .5) * tile;
    const products = filter.flatMap((r, i) => r.map((v, j) => ({
      i, j, endX: tx(j) - (v < 0 ? 14 : 11)
    })));
    const parts = [text(ix(3), 12, '输入 7 × 7', 'csstride-label'),
      text((termsX + subtotal) / 2, labelY, '像素 × 权重', 'csstride-label'),
      text(outX, labelY, `输出 ${size} × ${size}`, 'csstride-label')];

    image.forEach((row, i) => row.forEach((value, j) => {
      const unused = i >= last + 3 || j >= last + 3;
      parts.push(`<g class="${unused ? 'csstride-unused' : 'csstride-pixel'}">
        ${box(left + j * tile + 1, top + i * tile + 1, tile - 2, tile - 2, 'csstride-base')}
        ${text(ix(j), iy(i), value)}</g>`);
    }));

    // Rails label legal top-left coordinates. The red extension is the rejected next jump.
    seq(size).forEach(i => {
      const mark = i * stride;
      parts.push(text(ix(mark), top - 15, mark + 1, 'csstride-mark'),
        text(left - 12, iy(mark), mark + 1, 'csstride-mark'));
    });
    const beyond = last + stride;
    parts.push(`<g class="csstride-limit">
      ${box(left + tile * beyond + 1, top - 26, 3 * tile - 2, 22, 'csstride-reject')}
      ${seq(3).map(i => text(ix(beyond + i), top - 15, beyond + i + 1, beyond + i < 7 ? 'csstride-mark' : 'csstride-missing')).join('')}
      ${path(`M${left + tile * 7} ${top - 28}v${tile * 7 + 28}`, 'csstride-cut')}
    </g>`);
    parts.push(`<g class="csstride-window">
      ${box(0, 0, 3 * tile, 3 * tile, 'csstride-frame', 5)}
    </g>`);
    parts.push(`<g class="csstride-track">
      ${box(left + tile * 4 + 2, top + 2 * tile + 2, tile * 3 - 4, tile - 4, 'csstride-band', 4)}
      ${image[2].slice(4).map((value, i) => text(ix(4 + i), iy(2), value, 'csstride-hot')).join('')}
    </g>`);

    // Empty slots receive a copy of each digit. The nine weights never move.
    seq(3).forEach(i => {
      parts.push(`<g class="csstride-stripe">
        ${box(termsX, termsY + i * dy + 1, subtotal - termsX + 16, dy - 2, 'csstride-row', 5)}
        ${filter[i].map((w, j) => text(tx(j) + (w < 0 ? -5 : 0), ty(i), '×', 'csstride-times') +
          text(tx(j) + (w < 0 ? (narrow ? 8 : 10) : 11), ty(i), w < 0 ? '−1' : w,
            w < 0 ? 'csstride-negative' : 'csstride-weight') +
          (j < 2 ? text(tx(j) + dx / 2, ty(i), '+', 'csstride-times') : '')).join('')}
        ${text(subtotal - (narrow ? 19 : 23), ty(i), '→', 'csstride-times')}
        ${text(subtotal, ty(i), '', 'csstride-sum')}</g>`);
    });
    const middle = (termsX + subtotal) / 2;
    const gap = narrow ? 39 : 51;
    const equalX = middle + gap;
    const answerX = middle + gap * 1.65;
    const term = i => middle + (i - 1.5) * gap;
    parts.push(path(`M${termsX + 3} ${baseline - 24}H${subtotal + 12}`, 'csstride-line'));
    parts.push(`<g class="csstride-plus">
      ${text(term(.5), baseline, '+')}${text(term(1.5), baseline, '+')}${text(equalX, baseline, '=')}</g>`);
    parts.push(text(answerX, baseline, '', 'csstride-answer'));

    entries.forEach(({ row, col, total }) => {
      const cx = ox(col), cy = oy(row);
      const kept = stride === 1 && row % 2 === 0 && col % 2 === 0;
      parts.push(`<g class="csstride-cell">
        ${box(cx - side / 2 + 1, cy - side / 2 + 1, side - 2, side - 2, 'csstride-result', 4)}
        ${kept ? path(`M${cx + side / 2 - 1} ${cy - side / 2 + 1}h-8l8 8z`, 'csstride-kept') : ''}
        ${text(cx, cy, total, 'csstride-value')}</g>`);
    });
    const traveler = (r, cls) => `<g class="${cls}"><circle r="${r}"/>${text(0, 0, '')}</g>`;
    parts.push(products.map(() => traveler(11, 'csstride-factor')).join(''),
      seq(3).map(() => traveler(14, 'csstride-amount')).join(''),
      text(0, 0, '', 'csstride-drop'));
    svg.innerHTML = parts.join('');

    const one = suffix => svg.querySelector('.csstride-' + suffix);
    const all = suffix => [...svg.querySelectorAll('.csstride-' + suffix)];
    const frame = one('window'), limit = one('limit'), track = one('track');
    const cells = all('cell'), rows = all('stripe'), digits = all('factor'), sums = all('sum');
    const amounts = all('amount'), answer = one('answer'), drop = one('drop'), plus = one('plus');
    const ticks = all('mark').slice(0, size * 2);
    let selected = -1;
    return function draw(index, from, phase) {
      const target = entries[index], previous = entries[from];
      const { x, y, row, col, patch, total } = target;
      const shared = stride === 2 && x === 4 && y <= 2 ? 2 - y : -1;
      if (selected !== index) {
        selected = index;
        ticks.forEach((tick, i) => tick.classList.toggle('csstride-active', i === col * 2 || i === row * 2 + 1));
        rows.forEach((node, i) => {
          node.classList.toggle('csstride-follow', i === shared);
          amounts[i].classList.toggle('csstride-hot', i === shared);
          sums[i].textContent = String(target.sums[i]).replace('-', '−');
          amounts[i].lastElementChild.textContent = Math.abs(target.sums[i]);
          if (i > 0) plus.children[i - 1].textContent = target.sums[i] < 0 ? '−' : '+';
        });
        digits.forEach((node, k) => {
          const { i, j } = products[k];
          node.classList.toggle('csstride-hot', i === shared);
          node.lastElementChild.textContent = patch[i][j];
        });
        cells.forEach((cell, i) => {
          cell.classList.toggle('csstride-current', i === index);
          cell.classList.toggle('csstride-pending', i > index);
          visible(cell.lastElementChild, i < index ? 1 : 0);
        });
        answer.textContent = drop.textContent = total;
      }
      const slide = ease(phase, 0, .21);
      at(frame, left + tile * lerp(previous.x, x, slide), top + tile * lerp(previous.y, y, slide));
      visible(limit, x === last ? ease(phase, .15, .26) : 0);
      const vertical = stride === 2 && previous.x === x && previous.y <= 2;
      visible(track, shared < 0 ? 0 : vertical ? 1 : ease(phase, .12, .23));

      digits.forEach((node, k) => {
        const { i, j, endX } = products[k], start = .19 + i * .044;
        const u = ease(phase, start, start + .226);
        const lift = Math.sin(Math.PI * u) * (narrow ? 0 : 20);
        at(node, lerp(ix(x + j), endX, u), lerp(iy(y + i), ty(i), u) - lift);
        node.classList.toggle('csstride-transit', u < .98);
        visible(node, ease(phase, start, start + .03));
      });
      sums.forEach((node, i) => {
        const start = .41 + i * .044;
        visible(node, ease(phase, start, start + .07));
        const u = ease(phase, .56 + i * .025, .72 + i * .025);
        at(amounts[i], lerp(subtotal, term(i), u), lerp(ty(i), baseline, u));
        amounts[i].classList.toggle('csstride-transit', u < .95);
        visible(amounts[i], ease(phase, .56 + i * .025, .61 + i * .025));
      });
      visible(plus, ease(phase, .61, .7));
      visible(answer, ease(phase, .75, .8));
      const arrival = ease(phase, .79, .955);
      at(drop, lerp(answerX, ox(col), arrival), lerp(baseline, oy(row), arrival) + (narrow ? -9 : 22) * Math.sin(arrival * Math.PI));
      visible(drop, ease(phase, .79, .825) * (1 - ease(phase, .93, .957)));
      visible(cells[index].lastElementChild, ease(phase, .93, .96));
    };
  }

  function mount(host) {
    if (host.dataset.motion !== 'stride') return;
    host.innerHTML = `<div class="csstride">
      <div class="csstride-toolbar">
        <div class="csstride-steps" role="group" aria-label="步长">
          <span>步长</span>
          ${[1, 2, 3].map(n => `<button type="button" data-stride="${n}" aria-pressed="${n === 2}">${n}</button>`).join('')}
        </div>
        <button type="button" class="csstride-jump" data-stride-action="trace">跳到右上角</button>
      </div>
      <div class="csstride-figure" role="img">
        ${layouts.map(l => `<svg aria-hidden="true" focusable="false" class="csstride-${l.mode}" viewBox="0 0 ${l.width} ${l.height}"></svg>`).join('')}
      </div>
      <div class="csstride-controls">
        <button type="button" data-stride-action="play">播放</button>
        <button type="button" data-stride-action="prev" aria-label="上一个窗口">‹</button>
        <input type="range" min="1" value="1" step="1" aria-label="按行扫描的窗口次序">
        <button type="button" data-stride-action="next" aria-label="下一个窗口">›</button>
        <span class="csstride-count"></span>
      </div>
      <div class="csstride-readout" role="status" aria-atomic="true">
        <span class="csstride-sr"></span>
        <span class="csstride-note"></span>
      </div>
    </div>`;
    const root = host.firstElementChild;
    const figure = root.querySelector('.csstride-figure');
    const notes = root.querySelector('.csstride-note');
    const spoken = root.querySelector('.csstride-sr');
    const range = root.querySelector('input');
    const count = root.querySelector('.csstride-count');
    const action = name => root.querySelector(`[data-stride-action="${name}"]`);
    const reduced = () => typeof requestAnimationFrame !== 'function' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let model, draw;
    let index = 0, from = 0, phase = 1, elapsed = 0, lastTime = null;
    let playing = false, stepping = false, initial = true, request = null, disposed = false;
    const fullTime = 1540;

    function describe() {
      const { stride, entries, last, size } = model;
      const { x, y, sums, total, row, col, patch } = entries[index];
      const position = `第 ${y + 1} 行、第 ${x + 1} 列`;
      const rows = matrix => matrix.map(r => r.join('、')).join('，');
      figure.setAttribute('aria-label',
        `输入窗口左上角在${position}。九个数逐行为 ${rows(patch)}。权重逐行为 ${rows(filter)}。各行点积为 ${sums.join('、')}，输出第 ${row + 1} 行、第 ${col + 1} 列为 ${total}。`);
      spoken.textContent = `第 ${index + 1} 个窗口，从${position}开始，行和分别是 ${sums.join('、')}，合计 ${total}。`;
      let note;
      if (stride === 2 && x === last && y === 0) {
        note = '再向右跳就缺第 8、9 列。记住橙色的 8、9、7，这一行贡献 13。讲义第 17 页手写为 83，逐项重算这格得 88。';
      } else if (stride === 2 && x === last && y === 2) {
        note = '8、9、7 来到窗口顶部，改乘 3、4、4，单行贡献从 13 变成 88。再加 14 和 15 得到 117。讲义手写为 127。';
      } else if (stride === 3) {
        note = '起点只有 1 和 4。窗口最远只到第 6 格，末行和末列都用不上。再从第 7 格起步，就会越界。';
      } else if (stride === 1) {
        note = '每次只挪一格，一行能放下五个窗口。输出里带三角标记的 9 格，恰好是步长为 2 时保留下来的位置。';
      } else if (index === entries.length - 1) {
        note = `${size} 行，每行 ${size} 个起点，正好 ${entries.length} 个输出。把步长换成 3，看看哪些像素再也碰不到窗口。`;
      } else if (index === 0) {
        note = '看蓝框里的九个数怎样落到右边的一格。跳到右上角，沿最右列追踪一行会被用到两次的像素。';
      } else if (x === 0) {
        note = `另起一行，窗口从第 ${y + 1} 行开始。最右边放不下完整的下一个窗口，扫描回到左边。`;
      } else {
        note = `左上角移到${position}。前后两个窗口共用一列。权重的排列没变，共用的像素前后各乘了什么？`;
      }
      notes.textContent = note;
    }

    function controls() {
      const { stride, entries, size } = model;
      const { x, y } = entries[index];
      const end = index === entries.length - 1;
      const right = x === model.last && y === 0;
      const below = x === model.last && y === stride;
      action('trace').textContent = right ? `向下跳 ${stride} 格 ↓` : below ? '回到右上角 ↑' : '跳到右上角 ↗';
      action('play').textContent = playing ? '暂停' : phase < 1 && !stepping ? '继续' :
        end && !stepping ? '重播' : '播放';
      spoken.parentElement.setAttribute('aria-live', playing ? 'off' : 'polite');
      action('prev').disabled = index === 0;
      action('next').disabled = end;
      range.value = index + 1;
      range.setAttribute('aria-valuetext', `第 ${index + 1} 个窗口，共 ${size * size} 个。左上角在第 ${y + 1} 行第 ${x + 1} 列`);
      count.textContent = `${index + 1} / ${entries.length}`;
    }

    function stop() {
      if (request !== null) cancelAnimationFrame(request);
      request = null;
      lastTime = null;
      playing = stepping = false;
    }
    function render() {
      draw.forEach(paint => paint(index, from, phase));
    }

    // One finite sweep. Preserve the fraction of a window on pause; a manual move
    // or a stride change discards the old clock and creates no parallel callbacks.
    function tick(time) {
      request = null;
      if (disposed || !(playing || stepping)) return;
      if (lastTime !== null) elapsed += Math.max(0, Math.min(125, time - lastTime));
      lastTime = time;
      const previous = phase;
      phase = reduced() ? 1 : Math.min(1, elapsed / (stepping ? 910 : fullTime));
      if (previous !== phase) render();
      if (stepping && phase === 1) {
        stop();
        controls();
        return;
      }
      const { x, y } = model.entries[index];
      const hold = model.stride === 2 && x === 4 && y <= 2 ? 3000 : 1980;
      if (elapsed >= hold) {
        if (index + 1 >= model.entries.length) {
          stop();
          controls();
          return;
        }
        from = index;
        index += 1;
        elapsed = 0;
        phase = reduced() ? 1 : 0;
        render();
        controls();
        describe();
      }
      request = requestAnimationFrame(tick);
    }

    function toggle() {
      if (typeof requestAnimationFrame !== 'function') return seek((index + 1) % model.entries.length);
      if (playing) {
        stop();
      } else {
        if (stepping) {
          stop();
          elapsed = phase * fullTime;
        }
        if (initial || (index === model.entries.length - 1 && phase === 1)) {
          from = index = 0;
          elapsed = 0;
          phase = reduced() ? 1 : 0;
          initial = false;
          render();
          describe();
        }
        playing = true;
        request = requestAnimationFrame(tick);
      }
      controls();
    }

    function seek(target, animate = false) {
      stop();
      initial = false;
      from = index;
      index = Math.max(0, Math.min(model.entries.length - 1, target));
      stepping = animate && !reduced() && from !== index;
      phase = stepping ? 0 : 1;
      elapsed = phase * fullTime;
      if (stepping) request = requestAnimationFrame(tick);
      render();
      controls();
      describe();
    }

    function reset(stride) {
      stop();
      model = convolve(stride);
      draw = layouts.map(l => drawing(figure.querySelector('.csstride-' + l.mode), l, model));
      root.querySelectorAll('button[data-stride]').forEach(button => {
        button.setAttribute('aria-pressed', String(Number(button.dataset.stride) === stride));
      });
      root.dataset.strideSize = model.size;
      range.max = model.entries.length;
      index = 0;
      seek(0);
      initial = true;
    }

    function activate(event) {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.stride) return reset(Number(button.dataset.stride));
      const lastCol = model.size - 1;
      switch (button.dataset.strideAction) {
        case 'play': toggle(); break;
        case 'prev': seek(index - 1, true); break;
        case 'next': seek(index + 1, true); break;
        case 'trace': seek(index === lastCol ? lastCol + model.size : lastCol, true); break;
      }
    }

    const scrub = () => seek(Number(range.value) - 1);
    root.addEventListener('click', activate);
    range.addEventListener('input', scrub);
    reset(2);
    return () => {
      disposed = true;
      stop();
      root.removeEventListener('click', activate);
      range.removeEventListener('input', scrub);
    };
  }

  window.COURSE_MOTION = { mount };
})();
