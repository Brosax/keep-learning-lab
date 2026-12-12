/* CS336 • Small, inspectable models for the 2026 lectures. Each view is local
 * to its host. The scripts need no timers, rendering loop or network access. */
(() => {
  'use strict';
  const lessons = {};
  const sequence = (n, fn) => Array.from({length: n}, (_, i) => fn(i)).join('');
  const sum = values => values.reduce((a, b) => a + b, 0);
  const fixed = (x, places = 2) => Number(x.toFixed(places)).toString();
  const percent = x => fixed(100 * x, 1) + '%';
  const value = (name, number) => `<span>${name}<b>${number}</b></span>`;
  const facts = (...items) => `<div class="s-facts">${items.join('')}</div>`;
  const slot = name => `<div data-view="${name}"></div>`;
  const note = '<p class="s-note" role="status" aria-atomic="true" data-view="note"></p>';
  const svg = (width, height, label, content) =>
    `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">${content}</svg>`;
  const buttons = (name, label, options) => `<div class="s-select" role="group" aria-label="${label}">
    ${options.map(([number, text]) => `<button type="button" data-pick="${name}" data-value="${number}" aria-pressed="false">${text}</button>`).join('')}
  </div>`;
  const action = (name, text) => `<button type="button" data-do="${name}">${text}</button>`;
  const toggle = (name, text) => `<button type="button" data-toggle="${name}" aria-pressed="false">${text}</button>`;
  const slider = (name, label, min, max, step = 1) => `<label class="s-knob">
    <span>${label} <output data-read="${name}"></output></span>
    <input type="range" min="${min}" max="${max}" step="${step}" data-range="${name}" aria-label="${label}">
  </label>`;

  // Never rebuild an active control while its value changes. Draw only the
  // named views, using the local numerical state and fixed teaching examples.
  function desk(host, state, markup, paint, commands = {}) {
    host.innerHTML = `<div class="c336">${markup}</div>`;
    const el = host.querySelector('.c336');
    const view = (name, html) => { el.querySelector(`[data-view="${name}"]`).innerHTML = html; };
    const refresh = () => {
      el.querySelectorAll('[data-pick]').forEach(button => {
        button.setAttribute('aria-pressed', String(state[button.dataset.pick] === Number(button.dataset.value)));
      });
      el.querySelectorAll('[data-toggle]').forEach(button => {
        button.setAttribute('aria-pressed', String(!!state[button.dataset.toggle]));
      });
      el.querySelectorAll('[data-range]').forEach(input => {
        const key = input.dataset.range;
        input.value = String(state[key]);
        el.querySelector(`[data-read="${key}"]`).textContent = String(state[key]);
      });
      paint(state, view, el);
    };
    el.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !el.contains(button) || button.disabled) return;
      const {pick, value: selected, do: operation, toggle: key} = button.dataset;
      if (pick) {
        state[pick] = Number(selected);
        if (commands.changed) commands.changed(state, pick);
      } else if (key) state[key] = !state[key];
      else if (operation && commands[operation]) commands[operation](state);
      else return;
      refresh();
      if (commands.afterClick) commands.afterClick(el);
    });
    el.addEventListener('input', ({target}) => {
      if (!target.dataset.range) return;
      state[target.dataset.range] = Number(target.value);
      refresh();
    });
    refresh();
  }

  // 01. Adjacent-pair counts include overlaps. Merge replacements do not.
  // Token spellings are a fixed alphabet; 0xe7 0x8c 0xab is UTF-8 for 猫.
  const cat = [231, 140, 171];
  const bytesOf = text => Array.from(text, ch => ch.charCodeAt(0));
  const corpora = [
    {train: bytesOf('the cat in the hat'), test: bytesOf('the quick brown fox'), label: 'the quick brown fox'},
    {train: bytesOf('aaaaa'), test: bytesOf('aaa'), label: 'aaa'},
    {train: [...cat, ...cat], test: [...cat, 33], label: '猫!'}
  ];
  function spelling(bytes) {
    if (bytes.every(b => b < 128)) return bytes.map(b => b === 32 ? '␣' : String.fromCharCode(b)).join('');
    if (bytes.length % 3 === 0 && bytes.every((b, i) => b === cat[i % 3])) return '猫'.repeat(bytes.length / 3);
    return bytes.map(b => b.toString(16).toUpperCase()).join('·');
  }
  function nextPair(ids) {
    const count = new Map();
    for (let i = 0; i + 1 < ids.length; ++i) {
      const key = ids[i] + ',' + ids[i + 1];
      count.set(key, (count.get(key) || 0) + 1);
    }
    let best = null;
    for (const [key, freq] of count) {
      if (!best || freq > best.freq) {
        const [a, b] = key.split(',').map(Number);
        best = {a, b, freq};
      }
    }
    return best;
  }
  function merge(ids, {a, b}, newId) {
    const out = [];
    for (let i = 0; i < ids.length; i++) {
      if (ids[i] === a && ids[i + 1] === b) { out.push(newId); i++; }
      else out.push(ids[i]);
    }
    return out;
  }
  lessons['01'] = host => desk(host, {corpus: 0, round: 0}, `
    ${buttons('corpus', '选择训练文本', [[0, '猫与帽子'], [1, 'aaaaa'], [2, '猫猫']])}
    ${slot('tapes')}
    <div class="s-row s-bpe-actions">${action('next', '合并一轮')}${action('back', '退一轮')}${action('reset', '回到字节')}</div>
    ${note}
    ${slot('test')}
  `, ({corpus, round}, show, el) => {
    const data = corpora[corpus];
    let ids = data.train, test = data.test, last;
    const vocab = Array.from({length: 256}, (_, i) => [i]);
    for (let i = 0; i < round; i++) {
      const pair = nextPair(ids);
      last = pair;
      vocab.push([...vocab[pair.a], ...vocab[pair.b]]);
      ids = merge(ids, pair, 256 + i);
      test = merge(test, pair, 256 + i);
    }
    const label = id => spelling(vocab[id]);
    const next = nextPair(ids);
    const chosen = new Set();
    if (next) {
      for (let i = 0; i + 1 < ids.length; i++) {
        if (ids[i] === next.a && ids[i + 1] === next.b) { chosen.add(i); chosen.add(++i); }
      }
    }
    const tape = (list, highlight) => `<div class="s-tape">${list.map((id, i) =>
      `<span class="${id >= 256 ? 's-packed' : ''} ${id === 255 + round ? 's-new-token' : ''} ${highlight && chosen.has(i) ? 's-next' : ''}">${label(id)}<small>${id}</small></span>`).join('')}</div>`;
    const trainText = corpus === 2 ? '猫猫' : String.fromCharCode(...data.train);
    const change = last ? `<span class="s-iris">第 ${round} 轮　${last.a} + ${last.b} → ${255 + round}「${label(255 + round)}」</span>` : '<span>从字节开始</span>';
    show('tapes', `<div class="s-line"><strong>${trainText}</strong>${change}</div>${tape(ids, true)}
      <div class="s-line"><span>${data.train.length} 字节 → <b>${ids.length} 个 token</b></span>
      <span>平均 ${fixed(data.train.length / ids.length)} 字节 / token</span></div>`);
    el.querySelector('[data-do="next"]').disabled = !next;
    el.querySelector('[data-do="back"]').disabled = round === 0;
    el.querySelector('[data-do="reset"]').disabled = round === 0;
    if (next) {
      const times = chosen.size / 2;
      const why = next.freq > times ? '重叠位置只能用一次。' :
        (next.freq === 1 ? '每一对只出现一次，继续合并会记住这句话的细节。' :
          (corpus === 2 ? '猫的三个字节以十六进制显示，合齐后才显示汉字。' : '并列取先出现的一对。␣ 表示空格。'));
      show('note', `下轮圈出的「${label(next.a)}」和「${label(next.b)}」相邻 ${next.freq} 次，实际可合并 ${times} 处，记作 ${256 + round}。${why}`);
    } else show('note', '训练串已合成一个编号。比较下面的新句子，词表记住整句并不保证它处处管用。');
    show('test', `<div class="s-line"><span>用同一份词表读「${data.label}」</span><b>${test.length} 个 token</b></div>${tape(test, false)}`);
  }, {
    changed: s => { s.round = 0; }, next: s => { s.round++; },
    back: s => { s.round--; }, reset: s => { s.round = 0; }
  });

  // 02. Display binary MiB, reusing the D = 1024, L = 16 lecture example.
  lessons['02'] = host => desk(host, {adam: 1, micro: 64}, `
    <p>16 层方阵，每层 1024 × 1024，参数数目 P = 16,777,216。每攒够 64 个样本的梯度更新一次。能把这四笔开销压到 190 MiB 以内吗？</p>
    <div class="s-row">${buttons('adam', '优化器', [[1, 'Adam'], [0, 'AdaGrad']])}
      ${buttons('micro', '微批大小', [[64, '一趟 64'], [16, '一趟 16'], [1, '一趟 1']])}</div>
    ${slot('memory')}${note}
  `, ({adam, micro}, show) => {
    const params = 1024 * 1024 * 16, mib = 2 ** 20;
    const entries = [
      ['参数', '2 × P', 2 * params],
      ['梯度', '2 × P', 2 * params],
      ['优化器', (adam ? '8' : '4') + ' × P', (adam ? 8 : 4) * params],
      ['激活', '2 × ' + micro + ' × 1024 × 16', 2 * micro * 1024 * 16]
    ];
    const total = sum(entries.map(e => e[2])) / mib;
    show('memory', `<div class="s-stack" aria-hidden="true">${entries.map(([, , n], i) =>
      `<span class="s-tone-${i}" style="width:${100 * n / (mib * 200)}%"></span>`).join('')}<i style="left:95%"></i></div>
      <div class="s-line s-small"><span>0 MiB</span><span>虚线 190 MiB</span></div>
      <div class="s-ledger">${entries.map(([key, formula, bytes], i) => `
        <div><b><i class="s-dot s-tone-${i}"></i>${key}</b><span>${formula}</span><strong>${bytes / mib} MiB</strong></div>`).join('')}</div>
      ${facts(value('常驻与激活合计', total + ' MiB'), value('每步要跑', 64 / micro + ' 趟'))}`);
    show('note', adam ? `仍超出 ${total - 190} MiB。只看参数、梯度和两份 Adam 历史，已经有 192 MiB。把微批再缩小也动不了它们。` :
      `低于预算 ${190 - total} MiB。AdaGrad 少存一份 fp32 历史，省了 64 MiB。改变优化器也会改变更新规律，需重新验证效果。`);
  });

  // 03. RMS normalization projects onto a circle. Centering first projects
  // the input onto y = −x. Use the same axis scale in the two directions.
  lessons['03'] = host => desk(host, {shift: 0}, `
    <p>给 (1, 3) 两个分量同时加上一个数。试着让两支箭头叠在一起。</p>
    ${slider('shift', '共同偏移量', -5, 3, 0.25)}
    ${slot('projection')}${note}
  `, ({shift}, show) => {
    const x = 1 + shift, y = 3 + shift, rms = Math.hypot(x, y) / Math.SQRT2;
    const rx = x / rms, ry = y / rms;
    const vector = (a, b, color, dashed) => {
      const angle = -Math.atan2(b, a) * 180 / Math.PI;
      return `<g transform="translate(106 106) rotate(${angle})" fill="${color}">
        <path d="M0 0 H86" stroke="${color}" stroke-width="3" ${dashed ? 'stroke-dasharray="5 3"' : ''}/>
        <path d="${dashed ? 'M79 -4 L90 0 L79 4 Z' : 'M79 -6 L90 0 L79 6 Z'}"/></g>`;
    };
    const result = '(' + fixed(rx, 3) + ', ' + fixed(ry, 3) + ')';
    const graphic = svg(212, 212, `归一化圆。LayerNorm 指向负一、一，RMSNorm 指向 ${result}`, `
      <circle cx="106" cy="106" r="90" fill="none" stroke="var(--line)" stroke-width="1.5"/>
      <path d="M6 106 H206 M106 6 V206 M36 36 L176 176" stroke="var(--line)" stroke-dasharray="3 3"/>
      <text x="202" y="100">x</text><text x="112" y="12">y</text>
      ${vector(rx, ry, 'var(--sea)', false)}${vector(-1, 1, 'var(--ember)', true)}
      <circle cx="106" cy="106" r="3" fill="var(--ink)"/>`);
    show('projection', `<div class="s-duo"><div>${graphic}</div><div class="s-results">
      ${value('输入', '(' + x + ', ' + y + ')')}
      ${value('均值 / 均方根', fixed(shift + 2) + ' / ' + fixed(rms, 3))}
      <span class="s-sea">实线 · RMSNorm<b>${result}</b></span>
      <span class="s-ember">虚线 · LayerNorm<b>(−1, 1)</b></span>
      </div></div>`);
    show('note', shift === -2 ? '重合了。输入均值恰好为零，减去它没有影响。两种归一化此时做了同一次缩放。' :
      `先减去均值 ${fixed(shift + 2)}，总能回到 (−1, 1)。直接除以均方根会保留输入方向，实线箭头随偏移转动。`);
  });

  // 04. Fedus et al. routing example as transcribed on Lecture 4, p.27.
  lessons['04'] = host => desk(host, {axis: 0, k: 2, boost: 0}, `
    <p>圈出每列或每行最大的 k 个数。格子显示参与排序的分数，粗框表示入选。</p>
    <div class="s-row">${buttons('axis', '由谁挑选', [[0, 'token 挑专家'], [1, '专家挑 token']])}
      ${buttons('k', '挑选数量', [[1, 'k=1'], [2, 'k=2'], [3, 'k=3']])}</div>
    ${slot('matrix')}
    ${slider('boost', '给 E5 全行加偏置', 0, 3, 0.1)}${note}
  `, ({axis, k, boost}, show) => {
    const raw = [[3.13, .14, .74], [.51, -.25, 1.58], [-1.32, 1.97, .1], [2.25, 2.61, .02], [-2.81, -.68, -.41]];
    const matrix = raw.map((row, i) => row.map(x => i === 4 ? x + boost : x));
    const hits = matrix.map((row, i) => row.map((_, j) => {
      const group = axis ? row : matrix.map(values => values[j]);
      const ranked = group.map((v, idx) => [v, idx]).sort(([a], [b]) => b - a);
      return ranked.slice(0, k).some(([, idx]) => idx === (axis ? j : i));
    }));
    const loads = hits.map(row => sum(row.map(Number)));
    const counts = [0, 1, 2].map(j => sum(hits.map(row => Number(row[j]))));
    show('matrix', `<div class="s-matrix">
      <span></span><b>T1</b><b>T2</b><b>T3</b><b>负载</b>
      ${matrix.map((row, i) => `<b>E${i + 1}</b>${row.map((v, j) =>
        `<span class="${hits[i][j] ? 's-hit' : ''}">${v.toFixed(2)}${hits[i][j] ? '<span class="sr-only">入选</span>' : ''}</span>`).join('')}<b>${loads[i]}</b>`).join('')}
      <b>入选</b>${counts.map(n => `<b>${n}</b>`).join('')}<b>Σ ${sum(counts)}</b>
    </div>`);
    show('note', axis ? `每位专家各挑 ${k} 个，共 ${5 * k} 次调用。三个 token 分别被选 ${counts.join('、')} 次。整行加同一个数不改变行内名次。` :
      `每个 token 挑 ${k} 位，共 ${3 * k} 次调用。E5 接到 ${loads[4]} 次。${boost ? '偏置只用于改变入选顺序，这里不计算门控权重。' : '试着调高最后一行，观察哪一列先改变。'}`);
  });

  // 05. Rescale the old denominator before combining two softmax tiles.
  lessons['05'] = host => desk(host, {reverse: 0, skip: false}, `
    <p>每次只能读一块。换个读取顺序，看看两块最终拿到的概率是否应该改变。</p>
    <div class="s-row">${buttons('reverse', '分块读取顺序', [[0, '先读 [1, 2]'], [1, '先读 [4, 3]']])}
      ${toggle('skip', '故意跳过重缩放')}</div>
    ${slot('denominator')}${note}
  `, ({reverse, skip}, show) => {
    const first = reverse ? [4, 3] : [1, 2], second = reverse ? [1, 2] : [4, 3];
    const m1 = Math.max(...first), m = Math.max(m1, ...second);
    const d1 = sum(first.map(x => Math.exp(x - m1)));
    const factor = skip ? 1 : Math.exp(m1 - m);
    const old = d1 * factor, fresh = sum(second.map(x => Math.exp(x - m)));
    const all = [...first, ...second];
    const reference = sum(all.map(x => Math.exp(x - m)));
    const p = (reverse ? fresh : old) / (old + fresh);
    const truth = sum([1, 2].map(x => Math.exp(x - m))) / reference;
    const bar = (name, ratio) => `<div class="s-line"><span>${name}</span><b>${percent(ratio)} / ${percent(1 - ratio)}</b></div>
      <div class="s-stack" aria-hidden="true"><span class="s-tone-0" style="width:${100 * ratio}%"></span><span class="s-tone-2" style="width:${100 * (1 - ratio)}%"></span></div>`;
    show('denominator', `<div class="s-formulas">
      <span>读 [${first.join(', ')}]，暂取 m = ${m1}</span><b>d₁ = ${fixed(d1, 3)}</b>
      <span>读 [${second.join(', ')}]，更新 m = ${m}</span><b>${skip ? '跳过换算' : '乘 exp(' + m1 + ' − ' + m + ')'} → × ${fixed(factor, 4)}</b>
      <span>旧块与新块相加</span><b>${fixed(old, 3)} + ${fixed(fresh, 3)} ≈ ${fixed(old + fresh, 3)}</b></div>
      <div class="s-line"><b class="s-sea">[1, 2] 概率</b><b class="s-iris">[4, 3] 概率</b></div>
      ${bar('分块计算', p)}${bar('整行核对', truth)}`);
    show('note', skip && !reverse ? '出错了。两块使用不同的零点，直接相加会让它们平分概率。重新打开重缩放，观察第一块怎样让出份额。' :
      reverse ? '最大值从第一块起就是 4，换算因子恰好为 1。只用这个顺序测试，漏写重缩放也可能通过。' :
      '新最大值多了 2，第一块的每个指数项都缩成 e⁻² 倍。对旧和只乘一次就能得到相同结果。');
  });

  // 06. Single-stream thought experiment. Only the GPU kernel is represented
  // by the two idealized events, queued after any host-side setup.
  lessons['06'] = host => desk(host, {watch: 0, cold: false}, `
    <p>提交任务需 1 ms，随后 GPU 执行 4 ms。排队前没有别的任务。换一种计时范围，再试一次冷启动。</p>
    ${buttons('watch', '计时起止点', [[0, '提交后停表'], [1, '等 GPU 完成'], [2, '只量内核']])}
    ${slot('timing')}
    <div class="s-row">${toggle('cold', '计入首次准备 7 ms')}</div>
    ${note}
  `, ({watch, cold}, show) => {
    const setup = cold ? 7 : 0, launch = setup + 1, total = launch + 4;
    const from = watch === 2 ? launch : 0;
    const to = watch === 0 ? launch : total;
    const lane = (label, left, width, tint) => `<div class="s-lane"><b>${label}</b>
      <div><i class="s-tone-${tint}" style="left:${left / 12 * 100}%;width:${width / 12 * 100}%"></i></div></div>`;
    show('timing', `<div class="s-watch">
      ${lane('准备', 0, setup, 3)}${lane('提交', setup, 1, 2)}
      ${lane('GPU', launch, 4, 0)}${lane('秒表', from, to - from, 1)}
      <div class="s-lane"><b>ms</b><div class="s-ticks">${sequence(7, i => `<span>${i * 2}</span>`)}</div></div>
      </div>${facts(value('起点', from + ' ms'), value('终点', to + ' ms'), value('读数', to - from + ' ms'))}`);
    show('note', watch === 0 ? `表停在提交结束时，设备还要算 4 ms。${cold ? '读数甚至比内核时间更大，因为还混入了首次准备。' : '把队列提交时间当作内核时间，会低估执行开销。'}` :
      watch === 1 ? `从 CPU 开始工作一直等到 GPU 结束，这是本次墙钟用时。${cold ? '做过预热就能把一次性的准备时间移出计时段。' : '它包含 1 ms 的提交开销。'}` :
      '这里只看绿色那段设备计算。图中假设首事件紧靠内核起点，实际跑基准仍需预热、同步和重复测量。');
  });

  // 07. all_to_all transposes the sender × receiver layout for equal splits.
  function packetBoard(received) {
    return `<div class="s-board" role="group" aria-label="${received ? '接收表' : '发送表'}">
      <b>${received ? '接收' : '发送'}</b>${sequence(4, i => `<b>${received ? '自' : '到'} ${i}</b>`)}
      ${sequence(4, row => `<b>卡 ${row}</b>${sequence(4, col => {
        const id = received ? col * 4 + row : row * 4 + col;
        return `<button type="button" data-pick="packet" data-value="${id}" aria-label="编号 ${id}，卡 ${Math.floor(id / 4)} 发给卡 ${id % 4}">${id}</button>`;
      })}`)}
    </div>`;
  }
  lessons['07'] = host => desk(host, {packet: 6}, `
    <p>每张卡给每个目的地发一份。按行找来源，按列找去向，再去右边或下方的接收表核对。</p>
    <div class="s-boards">${packetBoard(false)}${packetBoard(true)}</div>
    ${note}
  `, ({packet}, show) => {
    const src = Math.floor(packet / 4), dst = packet % 4;
    show('note', `编号 ${packet} 从卡 ${src} 的第 ${dst} 列，来到卡 ${dst} 的第 ${src} 列（从 0 数）。${src === dst ? '它留在本地。再试试对角线上其他编号。' : '来源和目的地交换了位置，数值没有被相加。'}`);
  }, {
    // Trace a packet between the real slots, whichever way the boards wrap.
    afterClick(el) {
      if (!el.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      el.querySelector('.s-parcel')?.remove();
      const [from, to] = el.querySelectorAll('.s-board [aria-pressed="true"]');
      const start = from.getBoundingClientRect(), end = to.getBoundingClientRect();
      const x = end.left - start.left, y = end.top - start.top;
      const parcel = document.createElement('span');
      parcel.className = 's-parcel';
      parcel.setAttribute('aria-hidden', 'true');
      parcel.textContent = from.textContent;
      from.appendChild(parcel);
      const animation = parcel.animate([
        {transform: 'translate(0,0)', opacity: 0},
        {transform: 'translate(' + x / 2 + 'px,' + y / 2 + 'px)', opacity: 1, offset: .5},
        {transform: 'translate(' + x + 'px,' + y + 'px)', opacity: 1}
      ], {duration: 500, easing: 'ease-in-out'});
      animation.onfinish = () => parcel.remove();
    }
  });

  // 08. ZeRO preserves a 2 + 2 + 12 byte accounting convention, different
  // from the 12-byte total used in lecture 02 without master weights.
  lessons['08'] = host => desk(host, {stage: 0, cards: 64}, `
    <p>每个参数 16 字节。先选切分方式，再在 8 张与 64 张卡之间切换，找出始终留在每张卡上的那几份副本。</p>
    ${buttons('stage', '状态切分方式', [[0, '普通 DP'], [1, 'ZeRO-1'], [2, 'ZeRO-2'], [3, 'ZeRO-3']])}
    ${buttons('cards', '卡数', [[1, '1 张'], [8, '8 张'], [64, '64 张']])}
    ${slot('shards')}${note}
  `, ({stage, cards}, show) => {
    const parts = [['参数', 2, 3], ['梯度', 2, 2], ['主权重与两个矩', 12, 1]];
    const amounts = parts.map(([, bytes, cut]) => 7.5 * bytes / (stage >= cut ? cards : 1));
    show('shards', `<div class="s-shards">${parts.map(([what, bytes, cut], i) => {
      const split = stage >= cut && cards > 1;
      return `<div class="s-line"><span>${what} · ${bytes} 字节</span><b>${fixed(amounts[i], 4)} GB</b></div>
        <div class="s-strip" aria-hidden="true">${sequence(cards, j =>
          `<i class="${!split || j === 0 ? 's-tone-' + i : ''}"></i>`)}</div>
        <small>${split ? '每张只存 1/' + cards : '每张保留完整副本'}</small>`;
    }).join('')}</div>
      ${facts(value('每卡常驻', fixed(sum(amounts), 4) + ' GB'), value('相对普通 DP 缩小至', percent(sum(amounts) / 120)))}`);
    show('note', cards === 1 ? '只有一张卡，再怎么切分也没人接手。增加卡数后再看每条带子中实心部分的比例。' :
      ['普通数据并行切分样本，每张卡仍持有三份完整状态。每条带子单独以该项的总量为基准。',
       '最厚的一项已经分摊，但参数和梯度合计 30 GB。想再降，就得把梯度也切开。',
       '整份参数仍占 15 GB。逐层反向时可及时归约并释放梯度，避免保留全部梯度。',
       '连参数也只常驻一片。轮到某一层计算时还要临时聚合，图上这个数不能当作实测峰值。'][stage]);
  });

  // 09. Fit L(x) = E + (4 − E) x^−α through x = 1, 16, then reveal x = 256.
  lessons['09'] = host => desk(host, {floor: 0, seen: false}, `
    <p>数据量 1 倍时损失 4.0，16 倍时损失 2.5。假定其中 E 是再加数据也减不掉的部分，拟合其余部分的幂律。</p>
    ${slider('floor', '假定下限 E', 0, 2.4, 0.1)}
    ${slot('forecast')}
    <div class="s-row">${toggle('seen', '显示留出实验')}</div>${note}
  `, ({floor, seen}, show) => {
    const alpha = Math.log((4 - floor) / (2.5 - floor)) / Math.log(16);
    const estimate = multiple => floor + (4 - floor) * multiple ** -alpha;
    const prediction = estimate(256), actual = 2 + 2 / Math.sqrt(256);
    const x = t => 32 + 340 * t / 8, y = l => 182 - 40 * l;
    const curve = sequence(81, i => (i === 0 ? 'M' : 'L') + x(i / 10) + ' ' + y(estimate(2 ** (i / 10))));
    show('forecast', svg(408, 222, `拟合数据与损失，预测 256 倍数据的损失 ${fixed(prediction, 3)}${seen ? '，留出值为 ' + actual : ''}`, `
      ${sequence(5, i => `<path d="M32 ${y(i)} H372" stroke="var(--line)"/><text x="12" y="${y(i) + 4}">${i}</text>
        <text x="${x(2 * i)}" y="205" text-anchor="middle">${4 ** i}×</text>`)}
      <path d="M32 ${y(floor)} H372" stroke="var(--iris)" stroke-dasharray="3 5"/>
      <path d="${curve}" fill="none" stroke="var(--sea)" stroke-width="2.5"/>
      <circle cx="32" cy="${y(4)}" r="5" fill="var(--ink)"/><circle cx="${x(4)}" cy="${y(2.5)}" r="5" fill="var(--ink)"/>
      <circle cx="372" cy="${y(prediction)}" r="6" fill="var(--surface)" stroke="var(--sea)" stroke-width="3"/>
      ${seen ? `<path d="M365 ${y(actual) - 7} l14 14 m-14 0 l14 -14" stroke="var(--ember)" stroke-width="3"/>` : ''}
      <text x="372" y="17" text-anchor="end">损失随数据量变化（横轴为对数）</text>`) +
      `<div class="s-line s-small"><span>● 已知点　○ 预测${seen ? '　× 留出点' : ''}</span><span>虚线为下限</span></div>` +
      facts(value('指数 α', fixed(alpha, 3)), value('256× 预测', fixed(prediction, 3)), value('留出值', seen ? actual : '待揭晓')));
    show('note', seen ? `绝对误差 ${fixed(Math.abs(prediction - actual), 3)}。合成数据来自 L = 2 + 2 / √x。现在再调 E，这个点就不再是独立检验了。` :
      `预测式 L = ${floor} + ${fixed(4 - floor, 1)} × x⁻ᵅ。两个已知点都能拟合，试着改变 E，观察右端空心圆会移动多远。`);
  });

  // 10. Simulate two slots. Static batches restart only when both slots are
  // free. Continuous batches can admit one request on any step boundary.
  function schedule(longest, continuous) {
    const queue = [longest, 2, 3, 2].map((length, i) => ({length, arrival: [0, 0, 1, 2][i], id: i}));
    const jobs = [], free = [0, 0];
    for (let t = 0; queue.length; t++) {
      if (!continuous && Math.max(...free) > t) continue;
      for (let slot = 0; slot < free.length; ++slot) {
        if (free[slot] > t || !queue.length || queue[0].arrival > t) continue;
        const task = queue.shift();
        free[slot] = t + task.length;
        jobs.push({...task, slot, start: t});
      }
    }
    return {jobs, end: Math.max(...free)};
  }
  lessons['10'] = host => desk(host, {length: 6}, `
    <p>A、B 在时刻 0 到达，C、D 分别在时刻 1 和 2 到达。B、C、D 各需 2、3、2 步。改变 A 的长度，看 C 要等多久。</p>
    ${slider('length', 'A 的生成步数', 2, 8)}
    ${slot('orders')}${note}
  `, ({length}, show) => {
    const batch = schedule(length, false), rolling = schedule(length, true);
    const lane = (data, name) => `<div class="s-line"><b>${name}</b><span>时刻 ${data.end} 结束</span></div>
      <div class="s-jobs" style="--steps:${batch.end}">
        ${sequence(batch.end, i => `<span>${i}</span>`)}
        ${data.jobs.map(task => `<b class="s-tone-${task.id}" style="grid-area:${task.slot + 2}/${task.start + 1}/span 1/span ${task.length}"
          aria-label="请求 ${'ABCD'[task.id]}，时刻 ${task.start} 至 ${task.start + task.length}">${'ABCD'[task.id]}</b>`).join('')}
      </div>`;
    const wait = data => data.jobs[2].start - data.jobs[2].arrival;
    show('orders', lane(batch, '整批结束再接单') + lane(rolling, '每步都可补位') +
      facts(value('C 原本等待', wait(batch) + ' 步'), value('现在等待', wait(rolling) + ' 步'), value('总工期减少', batch.end - rolling.end + ' 步')));
    show('note', length === 2 ? 'A 和 B 同时结束，没有提前空出的席位。此时改调度对这四个请求没有收益。' :
      `C 到达时两路都忙。B 在时刻 2 结束，C 就能接上，提前 ${wait(batch) - wait(rolling)} 步开始。调度改的是等待，不会减少它要生成的 3 个 token。`);
  });

  // 11. Share an identical warmup and stable prefix. Always include 60N.
  lessons['11'] = host => desk(host, {ten: true, twenty: true, forty: true}, `
    <p>N 表示参数量。主线在 60N 个 token 后衰减，另选几个提前分叉的检查点。每个副本再跑分叉位置的 10%。</p>
    <div class="s-row">${toggle('ten', '10N 分叉')}${toggle('twenty', '20N 分叉')}${toggle('forty', '40N 分叉')}</div>
    ${slot('learning')}${note}
  `, ({ten, twenty, forty}, show) => {
    const forks = [ten && 10, twenty && 20, forty && 40, 60].filter(Boolean);
    const total = sum(forks) * 1.1, shared = 60 + sum(forks) / 10;
    const x = t => 24 + 5.4 * t;
    show('learning', svg(408, 176, `WSD 学习率示意。共用预热和稳定期，从 ${forks.join('、')} 倍参数量处分叉衰减。`, `
      <text x="20" y="20">学习率</text><text x="380" y="20" text-anchor="end">已训练的 token 数</text>
      <path d="M24 33 V128 H388" fill="none" stroke="var(--line)"/>
      <path d="M24 128 L${x(2)} 49 H${x(60)}" fill="none" stroke="var(--sea)" stroke-width="3"/>
      ${forks.map(t => `<path d="M${x(t)} 49 L${x(t * 1.1)} 128" stroke="var(--ember)" stroke-width="3"/>
        <circle cx="${x(t)}" cy="49" r="4" fill="var(--ink)"/>
        <text x="${x(t)}" y="39" text-anchor="middle">${t}N</text>
        <text x="${x(t * 1.1)}" y="151" text-anchor="middle">${Math.round(t * 1.1)}N</text>`).join('')}`) +
      facts(value('分别训练', Math.round(total) + 'N'), value('复用前缀', fixed(shared) + 'N'), value('节约', percent(1 - shared / total))));
    show('note', forks.length === 1 ? '只有一条完整轨迹，无需复用。打开一个分叉，看看新增开销只落在哪一段。' :
      `稳定主线只跑一次，共 60N。各段衰减再花 ${forks.map(v => v / 10 + 'N').join(' + ')}。衰减后的副本不回到主线上。`);
  });

  // 12. Score a contiguous suffix. Tokens before that boundary stay in context.
  const sentence = ['Stanford', 'was', 'founded', 'in', '1885'];
  const probabilities = [[.8, .9, .8, .95, .2], [.25, .3, .2, .3, .85]];
  lessons['12'] = host => desk(host, {start: 0}, `
    <p>点击要计分的第一个词。它和后面的词进入平均，之前的词只提供上下文。表里是给定前文后各模型对这个词的概率。</p>
    <div class="s-sentence" role="group" aria-label="选择计分起点">
      ${sentence.map((word, i) => `<button type="button" data-pick="start" data-value="${i}" aria-label="从 ${word} 开始计分">
        <b>${word}</b><span>A　${probabilities[0][i].toFixed(2)}</span><span>B　${probabilities[1][i].toFixed(2)}</span>
      </button>`).join('')}
    </div>
    ${slot('scores')}${note}
  `, ({start}, show, el) => {
    el.querySelectorAll('[data-pick="start"]').forEach((button, i) => button.classList.toggle('s-count', i >= start));
    const count = sentence.length - start;
    const ppl = probabilities.map(row => Math.exp(-sum(row.slice(start).map(Math.log)) / count));
    const winner = ppl[0] < ppl[1] ? 'A' : 'B';
    show('scores', `<div class="s-line"><span>从 <b>${sentence[start]}</b> 起共 ${count} 词</span><span>困惑度越低越好</span></div>` +
      facts(value('模型 A', fixed(ppl[0], 3)), value('模型 B', fixed(ppl[1], 3))));
    show('note', `模型 ${winner} 的困惑度更低。${start === 4 ? '现在只问年份。模型 B 给正确年份的概率为 0.85，条件困惑度就是 1 / 0.85。' :
      start === 0 ? '若你只想查建校年份，点一下 1885，看看领先者是否变化。' : '每多算一个词，就多奖励一次对这段英文的预测能力。年份的条件概率始终没变。'}`);
  });

  // 13. A minimal, transparent subset of the C4 rules. The page-level brace
  // check considers the original text. Count retained one-sentence lines.
  const log = ['Sky notes.', 'A thin moon rose over the lake.', 'We saw two stars beside it.', 'Stars = {A, B}.'];
  lessons['13'] = host => desk(host, {short: true, minimum: true, brace: true}, `
    <p>按钮按下时规则生效。试着放宽几条，让两行观测记录重新进入语料。</p>
    <div class="s-row">${toggle('short', '每行至少 5 词且有句末标点')}${toggle('minimum', '整页至少 3 句')}${toggle('brace', '原页见 { 就剔除')}</div>
    ${slot('page')}${note}
  `, ({short, minimum, brace}, show) => {
    const rows = log.map(text => {
      const n = text.split(' ').length;
      return {text, n, keep: !short || n >= 5 && /[.!?]$/.test(text)};
    });
    const retained = rows.filter(row => row.keep).length;
    const blocked = brace && log.some(text => text.includes('{'));
    const sparse = minimum && retained < 3;
    show('page', `<div class="s-page">${rows.map(({text, n, keep}) =>
      `<div><span lang="en" class="${keep ? '' : 's-skip'}">${text}</span><small>${n} 词 · ${keep ? '通过' : '删行'}</small></div>`).join('')}</div>
      ${facts(value('逐行筛完', retained + ' 句'), value('整页裁决后', blocked || sparse ? '0 句' : retained + ' 句'))}`);
    show('note', blocked || sparse ?
      `整页出局。${blocked ? '原文里有左花括号，连自然语言正文也一起被挡下。' : ''}${sparse ? '删行后只剩两句，未达到三句。' : ''}` :
      `保留 ${retained} 句。观测记录留下了，集合记号也可能一起进来。让规则重新生效，看看它是在行级还是页级改变了结果。`);
  });

  // 14. Counts are in billions of tokens. A small corpus can be exhausted
  // long before most of the large corpus has been observed.
  lessons['14'] = host => desk(host, {mode: 0, share: 50}, `
    <p>通用网页有 10T 个 token，精选来源只有 10B。将预算缩到百分之一，再考虑是否同步缩小可采样的语料池。</p>
    ${buttons('mode', '实验规模', [[0, '大训练 1T'], [1, '小实验 10B'], [2, '10B 并缩小语料池']])}
    ${slider('share', '精选来源占预算的百分比', 0, 100)}
    ${slot('mix')}${note}
  `, ({mode, share}, show) => {
    const budget = mode === 0 ? 1000 : 10, scale = mode === 2 ? .01 : 1;
    const scarce = 10 * scale, large = 10000 * scale;
    const high = budget * share / 100, low = budget * (100 - share) / 100;
    const epochs = high / scarce, ordinary = low / large;
    show('mix', `<div class="s-line"><span><b>精选</b>　${fixed(high)}B / ${scarce}B</span><b>${fixed(epochs, 4)} 轮</b></div>
      <div class="s-epochs" aria-hidden="true">${sequence(100, i => `<span><i style="width:${100 * Math.max(0, Math.min(1, epochs - i))}%"></i></span>`)}</div>
      <small>每一小格表示完整读过精选语料一轮</small>
      <div class="s-line"><span><b>通用</b>　${fixed(low)}B / ${large}B</span><b>${fixed(ordinary, 5)} 轮</b></div>`);
    show('note', mode === 1 ? `小实验只读了 ${fixed(epochs)} 轮精选数据。若按同一占比扩大预算，精选来源会被读 ${share} 轮。` :
      mode === 2 ? `预算和两个语料池都除以 100，精选来源恢复到 ${share} 轮。重复程度对上了，缩小后的样本多样性仍可能不同。` :
      `同样的训练预算里，两个来源的分母相差千倍。${epochs > 1 ? '一条精选样本平均会被学到 ' + fixed(epochs) + ' 次，需留意过拟合。' : '目前精选来源平均不超过一轮。'}`);
  });

  // 15. Compare the observed mix with a counterfactual 50:50 mix using
  // group means. Reweighting is descriptive and cannot identify causation.
  function ballots() {
    return Object.fromEntries(Array.from({length: 12}, (_, i) => ['vote' + i, i < 8]));
  }
  lessons['15'] = host => desk(host, {...ballots(), balanced: 0}, `
    <p>每格是一组回答，字母表示标注者选中的模型。点票可改判。两组分别有 9 票和 3 票，它们在总分里该占多少？</p>
    <div class="s-ballots">${[0, 1].map((group, i) => `<div><b>${i ? 'B 更长' : 'A 更长'}</b>
      <div class="s-row">${sequence(i ? 3 : 9, j => toggle('vote' + (i ? j + 9 : j), 'A'))}</div></div>`).join('')}</div>
    ${buttons('balanced', '偏好票权重', [[0, '每张票等重'], [1, '两组各占一半']])}
    ${slot('weights')}${note}
    <div class="s-row">${action('reset', '恢复原始票数')}</div>
  `, (state, show, el) => {
    const votes = Array.from({length: 12}, (_, i) => Number(state['vote' + i]));
    const one = sum(votes.slice(0, 9)), two = sum(votes.slice(9));
    const w = state.balanced ? .5 : .75, win = w * one / 9 + (1 - w) * two / 3;
    el.querySelectorAll('[data-toggle]').forEach((button, i) => {
      button.textContent = votes[i] ? 'A' : 'B';
      button.setAttribute('aria-label', `第 ${i + 1} 票，${i < 9 ? 'A' : 'B'} 更长，是否选 A`);
    });
    show('weights', `<div class="s-line"><span>A 获胜的比例</span><b>${one}/9 × ${percent(w)} + ${two}/3 × ${percent(1 - w)}</b></div>
      <div class="s-stack" aria-hidden="true"><span class="s-tone-0" style="width:${100 * win}%"></span><span class="s-tone-2" style="width:${100 * (1 - win)}%"></span><i style="left:50%"></i></div>
      <div class="s-line"><b class="s-sea">A　${percent(win)}</b><b class="s-iris">B　${percent(1 - win)}</b></div>`);
    const result = Math.abs(win - .5) < 1e-10 ? '两边打平。' : (win > .5 ? 'A' : 'B') + ' 领先。';
    show('note', result + (state.balanced ?
      '这是对“两类样本各半”的估计。若题目难度或回答内容也不同，调整权重仍无法单独量出长度的影响。' :
      '当前样本里 A 较长的情况占四分之三。先保持每张票不变，只改组间权重，比较胜率。'));
  }, {reset: state => Object.assign(state, ballots(), {balanced: 0})});

  // 16. The length term on p.43 is clipped above at zero for incorrect
  // answers. Keep the longest response > 300 to make the range nonzero.
  lessons['16'] = host => desk(host, {last: 500, r0: false, r1: true, r2: true, r3: false}, `
    <p>点每行的判分可以切换对错。拖动最长回答的长度，盯着 300 token 那一行。</p>
    ${slider('last', '最长回答的 token 数', 400, 900, 50)}
    <div class="s-axis"><span>长度 / 判分</span><span><span>−0.5</span><span>0</span><span>+0.5</span></span><span>长度项</span></div>
    <div class="s-awards">${sequence(4, i => `<div>${toggle('r' + i, '正确')}${slot('award' + i)}<b data-score="${i}"></b></div>`)}</div>
    ${note}
  `, (state, show, el) => {
    const middle = (100 + state.last) / 2;
    const scores = [100, 200, 300, state.last].map((n, i) => {
      const correct = state['r' + i];
      const lambda = .5 - (n - 100) / (state.last - 100), reward = correct ? lambda : Math.min(0, lambda);
      const button = el.querySelector(`[data-toggle="r${i}"]`);
      button.textContent = n + (correct ? '　对' : '　错');
      button.setAttribute('aria-label', n + ' 个 token 的回答是否正确');
      el.querySelector(`[data-score="${i}"]`).textContent = (reward > 0 ? '+' : '') + fixed(reward, 3);
      show('award' + i, `<div class="s-diverge" aria-hidden="true"><i class="s-tone-${reward < 0 ? 1 : 0}" style="left:${50 + 100 * Math.min(reward, 0)}%;width:${Math.abs(reward) * 100}%"></i></div>`);
      return reward;
    });
    show('note', `当前中点 ${middle}，300 token 这一行的长度项是 ${fixed(scores[2], 3)}。${!state.r2 && middle > 300 ? '短于中点也不能让错误回答拿正分。' : '中点随组内极值移动。这里只比较长度项，不包含答对本身的奖励。'}`);
  });

  // 17. Stylized scene with a geometric overlay; no feature values are
  // invented. A 32 × 32 grid is one spatial interpretation of 1,024 codes.
  const layouts = [
    [16, '224 × 224 像素', '16 × 16 个 patch', '256 个图像块', '每边 224 ÷ 14 = 16。下一步切换到四格合一，同一幅图的空间位置会减到四分之一。'],
    [8, '224 × 224 像素', '8 × 8 个位置', '64 个视觉位置', '每格由 2 × 2 个相邻特征合成。网格里只有 64 个位置。Qwen2-VL 论文第 4 页还在两端各放了一个边界标记，送入语言模型的图像序列就有 66 个 token。'],
    [24, '336 × 336 像素', '24 × 24 个 patch', '576 个图像块', 'CLIP ViT-L/14 每边有 24 个图像块。这里只数 patch，不含其他标记，也不代表最终传给语言模型的长度。'],
    [32, '512 × 512 像素', '等效 32 × 32 网格', '1024 个离散编号', 'Chameleon 每个位置从 8192 个编号中选一个。网格只是空间示意，不能把编号理解为一块图像的原始像素。']
  ];
  lessons['17'] = host => desk(host, {layout: 0, hide: false}, `
    ${buttons('layout', '图像表示方式', [[0, 'Qwen2-VL 切块'], [1, '四格合一'], [2, 'CLIP'], [3, 'Chameleon']])}
    ${slot('scene')}
    <div class="s-row">${toggle('hide', '隐藏网格')}</div>${note}
  `, ({layout, hide}, show) => {
    const [n, size, grid, count, text] = layouts[layout];
    const lines = sequence(n - 1, i => {
      const p = 240 * (i + 1) / n;
      return `M0 ${p} H240 M${p} 0 V240`;
    });
    const picture = svg(240, 240, `带路牌的山谷和河流，${hide ? '网格已隐藏' : grid}，${count}`, `
      <rect width="240" height="240" fill="#efe9cf"/>
      <circle cx="181" cy="54" r="27" fill="#eb8758"/>
      <path d="M0 121 L73 30 L120 91 L144 70 L211 130 L240 99 V240 H0Z" fill="#749ba0"/>
      <path d="M45 65 L73 30 L99 64 L78 54 L64 65 L62 55Z" fill="#fffdf3"/>
      <path d="M0 99 Q81 123 119 148 Q157 118 240 93 V240 H0Z" fill="#245752"/>
      <path d="M108 143 Q194 158 142 184 Q91 209 200 240 H66 Q21 211 116 179 Q174 159 108 143Z" fill="#a5dcd5"/>
      <path d="M42 129 V194" stroke="#382d23" stroke-width="6"/>
      <path d="M20 130 H69 L81 144 L69 159 H20Z" fill="#d45936"/>
      <text x="27" y="151" style="fill:#fffdf3;font-size:17px;font-weight:bold">山口</text>
      ${hide ? '' : `<path d="${lines}" fill="none" stroke="#10252e" stroke-width=".75" opacity=".58"/>
        <rect x="0" y="0" width="${240 / n}" height="${240 / n}" fill="none" stroke="#c74329" stroke-width="2.5"/>`}`);
    show('scene', `<div class="s-duo"><div>${picture}</div><div class="s-results">
      ${value('图像尺寸', size)}${value('空间划分', grid)}${value('计数单位', count)}</div></div>
      ${layout===1 ? `<div class="s-vision-seq" role="img" aria-label="图像起始标记、64 个视觉位置、图像结束标记">
        <b>开始</b><div>${sequence(64,()=>'<i></i>')}</div><b>结束</b>
      </div><div class="s-line"><span>图像序列</span><b>1 + 64 + 1 = 66</b></div>` : ''}`);
    show('note', text);
  });

  // The crop is defined on a 672 × 336 source. Keep a single scene so that
  // a half-visible sign is the result of clipping, not a second illustration.
  function panorama(table) {
    const view = document.createElement('div');
    view.className = 'c336 s-panorama';
    view.innerHTML = `<div role="group" aria-label="观察同一条横幅" class="s-select">
      <button type="button" data-framing="full">原横幅</button>
      <button type="button" data-framing="clip">中心裁剪</button>
      <button type="button" data-framing="pair">分成两块</button>
    </div>
    <svg viewBox="0 0 672 336" aria-hidden="true">
      <defs>
        <linearGradient id="pass-sky" x2="0" y2="1">
          <stop stop-color="#accece"/><stop offset=".62" stop-color="#ffebca"/>
        </linearGradient>
      </defs>
      <rect width="672" height="336" fill="url(#pass-sky)"/>
      <circle cx="506" cy="82" r="44" fill="#ec8350"/>
      <path d="M58 67h112M4 75h126M394 51h117M371 62h87" stroke="#fff9e6" stroke-width="6" stroke-linecap="round"/>
      <path d="M0 195l110-107 53 53 79-46 45 45 68-43 133 40 122-92 62 77v149H0Z" fill="#8fafad"/>
      <path d="M0 204 91 127 136 148 246 34 365 172 404 144 480 202 571 133 606 147 672 80V302H0Z" fill="#527e8a"/>
      <path d="M170 112 246 34 328 130 272 100 252 74 220 107 220 90Z" fill="#fffae8"/>
      <path d="M246 34 365 172 268 128 252 74Z" fill="#285264" opacity=".46"/>
      <path d="M0 139 81 153 212 202 341 218 470 203 540 183 672 172V336H0Z" fill="#2d635c"/>
      <path d="M0 253 Q100 275 270 230L354 219Q500 243 672 195V336H0Z" fill="#7fa780"/>
      <path d="M351 217C440 225 483 236 361 255S308 283 541 336H289C158 271 231 259 332 248S416 229 346 217Z" fill="#b3e4d7"/>
      <path d="M0 260Q140 287 245 336H0ZM496 288Q543 232 672 244V336Z" fill="#184942"/>
      <g fill="#1a504b">${[9,22,47,69,136,157,191,568,596,626,641,654,670].map((x,i)=>{
        const h=46+(i*19)%72;
        return `<path d="M${x} ${247-h} l-18 ${h} h36Z"/>`;
      }).join('')}</g>
      <g data-road-sign>
        <rect x="-5" y="214" width="10" height="90" fill="#3c3225"/>
        <path d="M-54 170H32L54 195 32 220H-54Z" fill="#b03c22" stroke="#fff5de" stroke-width="3"/>
        <text x="-9" y="207" style="fill:#fff6e6;font:bold 34px sans-serif" text-anchor="middle">山口</text>
      </g>
      <g class="s-panorama-mask">
        <path fill="#10232b" fill-opacity=".92" d="M0 0H168V336H0ZM504 0H672V336H504Z"/>
        <path stroke="#fffdeb" stroke-width="3" stroke-dasharray="9 6" d="M168 0V336M504 0V336"/>
      </g>
      <path class="s-panorama-seam" stroke="#fffdeb" stroke-width="5" stroke-dasharray="10 5" d="M336 0V336"/>
    </svg>
    <label class="s-panorama-lever">移动路牌<input type="range" min="54" max="618" step="6" value="90"><span data-position aria-hidden="true"></span></label>
    <div role="status" aria-atomic="true"></div>
    <small>站内示意。路牌宽 108 像素。两个方块只示意第 6 节的局部切图，暂不计缩略图或额外标记。</small>`;
    table.parentElement.querySelector('p').after(view);
    const slider = view.querySelector('input');
    const sign = view.querySelector('[data-road-sign]');
    const status = view.querySelector('[role=status]');
    const position = view.querySelector('[data-position]');
    const options = view.querySelectorAll('button');
    function showFrame(mode) {
      view.dataset.frame = mode;
      for (const button of options) button.setAttribute('aria-pressed',String(button.dataset.framing===mode));
      const x = Number(slider.value), a=x-54, b=x+54;
      const visible = Math.max(0, Math.min(b,504)-Math.max(a,168));
      sign.setAttribute('transform',`translate(${x} 0)`);
      position.textContent=`x = ${x}`;
      slider.setAttribute('aria-valuetext',`路牌中心在第 ${x} 像素`);
      const result = mode==='full'?
        `路牌横跨 ${a} 到 ${b}。中间只保留 168 到 504，能留下几个像素？`:
        mode==='clip'?
          `只保留中央的 336 × 336。路牌还剩 ${visible} / 108 像素。` + (visible===0?'暗区不会送入编码器。':visible===108?'试试把它挪到左端。':'横向移动，找到刚好能看到整块路牌的位置。'):
          `两块 336 × 336 视野合起来覆盖整幅图。`+(a<336&&336<b?'路牌被分到两边，需要把两块连起来读。':'路牌完整保留在'+(x<336?'左边':'右边')+'一块。');
      if(status.textContent!==result) status.textContent=result;
    }
    options.forEach(button=>button.addEventListener('click',()=>showFrame(button.dataset.framing)));
    slider.addEventListener('input',()=>showFrame(view.dataset.frame));
    showFrame('full');
  }

  // Experiments in the source discussion. Keep each one next to its cited
  // measurement. They never submit jobs or run code on the instructor's GPU.
  const examples = {};
  const runURL = (trace, step, label) =>
    `<a href="https://cs336.stanford.edu/lectures/?trace=lecture_${trace}&amp;step=${step}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
  const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + fixed(Math.abs(n), 3);

  // Values come from the env objects in the public CS336 Trace Viewer.
  // The recording run uses 1 and 0 as sentinels. Do not turn them into
  // a hardware rating or a measured amount of memory.
  examples['trace-audit'] = host => desk(host, {run:0, metric:0},
    buttons('run','选择第 2 讲执行记录',[[0,'录制版 · 无 CUDA'],[1,'常规版 · H100']])+
    buttons('metric','核对哪一项',[[0,'矩阵乘法'],[1,'显存峰值']])+
    slot('measure')+note+slot('link'),
    ({run,metric},show) => {
      const file = run ? '02' : '02_recording';
      let steps;
      if (!metric) {
        const [b,d,k,seconds,peak] = run ?
          [16384,32768,8192,0.16473602780000007,67.5e12] :
          [1024,256,64,0.004330188792664558,1];
        const ops = 2*b*d*k, rate = ops/seconds;
        const throughput = run ? `${(rate/1e12).toFixed(2)} TFLOP/s` : `${(rate/1e9).toFixed(2)} GFLOP/s`;
        show('measure',`<div class="s-line"><b>2 × ${b} × ${d} × ${k}</b><span>${(seconds*1000).toFixed(2)} ms</span></div>`+
          facts(value('计算吞吐量',throughput),value('代码取到的峰值',run?'67.5 TFLOP/s':'1（占位）'))+
          `<div class="sx-result"><span>mfu 字段</span><b>${(rate/peak).toLocaleString('en-US',{maximumFractionDigits:run?4:3})}</b></div>`);
        show('note',run ?
          `可以核对的比值。FP32 的矩阵乘法约用了峰值的 ${percent(rate/peak)}。换到录制版，分母从哪里来？`:
          '吞吐量可用，利用率无法计算。检查峰值函数，无 CUDA 时它直接返回了 1。');
        steps = run ? [248,252] : [231,235];
      } else {
        const raw = run ? [202114048,202900480] : [0,0];
        const display = bytes => run ? fixed(bytes/2**20,3)+' MiB' : '0（未测）';
        show('measure',`<div class="s-line"><b>16 层 × 64 个样本</b><span>宽度 1024</span></div>`+
          facts(value('普通前向与反向',display(raw[0])),value('逐层检查点',display(raw[1])))+
          `<div class="sx-result"><span>记录中的峰值差</span><b>${run?signed((raw[1]-raw[0])/2**20)+' MiB':'未知'}</b></div>`);
        show('note',run ?
          '这次分配器的总峰值略高。先核对模型、已有分配和检查点开销，不能直接推出所有模型用检查点都更耗显存。':
          '两个 0 都表示没有测到。切到常规版，比较同样形状下实际记录的两次峰值。');
        steps = run ? [933,941] : [970,978];
      }
      show('link',`<div class="sx-links">${runURL(file,steps[0],metric?'普通模型':'查看分母')}${runURL(file,steps[1],metric?'检查点模型':'查看读数')}</div>`);
    });

  // Lecture 6, step=159. Each number is the mean of three CUDA event timings
  // in milliseconds. Use a linear scale for the bars, starting at zero.
  examples['matmul-timing'] = host => {
    const ms = [0.7438933253288269,0.6991466681162516,0.7078079978624979,
      0.7564266721407572,2.6289066473642984,17.650890986124676];
    desk(host,{larger:1},'<div class="s-line"><b>方阵边长</b><span>平均用时（毫秒）</span></div>'+
      slot('bars')+slider('larger','比较第几次翻倍',1,5)+note,
      ({larger},show)=>{
        show('bars',ms.map((time,i)=>`<div class="sx-time ${i===larger?'s-sea':i===larger-1?'s-iris':''}">
          <span>${256*2**i}</span><div aria-hidden="true"><i style="width:${100*time/ms[5]}%"></i></div><b>${time.toFixed(3)}</b></div>`).join(''));
        show('note',`边长从 ${256*2**(larger-1)} 变到 ${256*2**larger}，运算量约为原来的 8 倍，用时是原来的 ${(ms[larger]/ms[larger-1]).toFixed(2)} 倍。`);
      });
  };

  examples['logit-tile'] = host => desk(host,{chunks:1},
    '<b>把位置分几次算完？</b>'+
    buttons('chunks','计算输出表的分段数',[[1,'整张表'],[4,'4 段'],[16,'16 段'],[64,'64 段']])+
    slot('tiles')+note,
    ({chunks},show)=>{
      const rows = 2*32768/chunks;
      const bytes = rows*151936*2;
      show('tiles',`<div class="sx-tiles" aria-hidden="true">${sequence(64,i=>`<i class="${i<64/chunks?'sx-filled':''}"></i>`)}</div>`+
        '<small>一格代表 1024 个位置。绿色为同时保存的行。</small>'+
        facts(value('这一段的位置数',rows.toLocaleString('en-US')),value('这段分数的大小',bytes>=2**30 ? fixed(bytes/2**30,3)+' GiB' : fixed(bytes/2**20,2)+' MiB')));
      show('note',chunks===1 ?
        '每行都要记 151,936 项。试试只留一段的位置，词表的列数会一起变小吗？' :
        `每行仍有 151,936 项。单段只占原表的 1/${chunks}，但若把所有段留到最后才算损失，整张表仍占约 18.55 GiB。`);
    });

  // A local illustration of reservation accounting, in minutes. This does
  // not simulate elapsed queue time, which is not the reserved runtime.
  examples.reservation = host => desk(host,{stage:0,ask:20},
    buttons('stage','甲的运行状态',[[0,'排队中'],[1,'12 分钟完成'],[2,'30 分钟超时']])+
    slot('timeline')+slider('ask','乙申请几分钟',5,45,5)+note,
    ({stage,ask},show)=>{
      const used = stage===1?12:30, left = 45-used;
      const blocked = ask>left;
      show('timeline',`<div class="sx-minutes" aria-hidden="true">${sequence(45,i=>
        `<i class="${i<used?'s-tone-2':i<used+ask?'s-tone-0':''}"></i>`)}</div>`+
        `<div class="s-line"><span class="s-iris">甲${stage===0?'预留':'扣除'} ${used} 分钟</span><span class="s-sea">乙能申请至多 ${left} 分钟</span></div>`+
        '<small>每一格是 1 分钟。绿色只画得下剩余额度允许的部分。</small>');
      show('note',blocked ? `乙还差 ${ask-left} 分钟。`+(stage===0?'排队已经占用额度，看看甲提前完成会怎样。':'这次不能再预留这么多时间。') :
        `可以预留，之后还剩 ${left-ask} 分钟。`+(stage===1?'甲提前完成，未用的 18 分钟已经退回。':''));
    });

  examples['corpus-pass'] = host => desk(host,{keep:50},
    '<b>假设预筛后有 160 亿个 token</b>'+slider('keep','再过滤后保留的百分比',10,100,5)+
    slot('reads')+note,
    ({keep},show)=>{
      const target = 8*128*512*16384, available = 16e9*keep/100, passes=target/available;
      show('reads',`<div class="sx-copies" aria-hidden="true">${sequence(6,i=>
        `<div><i style="width:${Math.min(1,Math.max(0,passes-i))*100}%"></i></div>`)}</div>`+
        '<small>每格表示一份过滤后的库存。填色表示训练所需的总量。</small>'+
        facts(value('剩余 token',`${fixed(available/1e8)} 亿`),value('相当于读了',`${passes.toFixed(2)} 遍`)));
      show('note',passes>1?
        `至少要重复取用约 ${fixed((target-available)/1e8,1)} 亿个位置。把保留比例往上调，看看什么时候一份库存就够了。`:
        `库存比预算多约 ${fixed((available-target)/1e8,1)} 亿个位置。总量足够，随机取样仍可能重复。`);
    });

  examples.maxrl = host => desk(host,{hits:1,miss:0},
    slider('hits','八份里答对几份',0,8)+slot('answers')+
    buttons('miss','看哪一种回答的优势',[[0,'正确回答'],[1,'错误回答']])+
    slot('weights')+note,
    ({hits,miss},show)=>{
      const mean = hits/8, delta = (1-miss)-mean, exists = miss ? hits<8 : hits>0;
      const sampleSD = Math.sqrt(mean*(1-mean)*8/7);
      const scores = [['Dr. GRPO',delta],['GRPO',delta/(sampleSD+1e-6)],['MaxRL',delta/(mean+1e-6)]];
      show('answers',`<div class="sx-answers" aria-hidden="true">${sequence(8,i=>i<hits?'<i class="sx-hit">✓</i>':'<i>×</i>')}</div>
        <div class="s-line">组均值 ${mean}<span>样本标准差 ${sampleSD.toFixed(3)}</span></div>`);
      show('weights',scores.map(([name,v])=>`<div class="sx-weight"><span>${name}</span>
        <div aria-hidden="true"><i style="width:${exists?Math.abs(v)/7*50:0}%;${v<0?'right':'left'}:50%" class="${v<0?'s-tone-1':'s-tone-0'}"></i></div>
        <b>${exists?signed(v):'—'}</b></div>`).join('')+
        '<small>中线是 0，向右为正，向左为负。GRPO 和 MaxRL 的分母都加 0.000001。</small>');
      show('note',!exists ? `组内没有${miss?'错误':'正确'}回答。换一边看，或调节答对数。` :
        hits===8 || hits===0 ? '八份回答同分。减去均值后，每条回答的系数都是 0。' :
        `奖励减去均值得 ${signed(delta)}。MaxRL 再除以 ${fixed(mean+1e-6,6)}，得到 ${signed(scores[2][1])}。`);
    });

  // Compare changes to the clipped objective. Equality at a boundary leaves
  // the objective unchanged, irrespective of how a backend defines a subgradient.
  examples.gspo = host => desk(host,{ratio:0.8,sign:1},
    '<b>第一个概率比固定为 1.25，第二个呢？</b>'+
    buttons('ratio','第二个位置的概率比',[[0.64,'0.64'],[0.8,'0.80'],[0.81,'0.81'],[1.04,'1.04']])+
    buttons('sign','回答的优势',[[1,'优势 +1'],[-1,'优势 −1']])+
    slot('compare')+note,
    ({ratio,sign},show)=>{
      const gm = Math.exp((Math.log(1.25)+Math.log(ratio))/2);
      const changed = (r,eps) => sign>0?r>1+eps:r<1-eps;
      const affected = [1.25,ratio].filter(r=>changed(r,0.2)).length;
      const whole = changed(gm,3e-4);
      const cell = (name,val,eps) =>
        `<div class="sx-ratio ${changed(val,eps)?'sx-clipped':''}"><span>${name}</span><b>${val.toFixed(4)}</b><span>${changed(val,eps)?'触发裁剪':'保持原值'}</span></div>`;
      show('compare',`<div class="sx-clip">${cell('位置 1',1.25,0.2)}${cell('位置 2',ratio,0.2)}${cell('GSPO 整句',gm,3e-4)}</div>
        <div class="s-line"><b>√(1.25 × ${ratio}) = ${gm.toFixed(4)}</b><span>${sign>0?'上限 1.2 与 1.0003':'下限 0.8 与 0.9997'}</span></div>`);
      show('note',`逐位置看，有 ${affected} 个位置的目标值因裁剪改变。整句的几何平均比${whole?'越过了这一侧的界限。':'没有越过这一侧的界限。'}`+
        (ratio===0.8?'两个概率比正好互为倒数。':'两个方法使用的裁剪宽度也不同。'));
    });

  window.COURSE_STUDIO = {
    mount(host, lesson) {
      const render = lessons[lesson.id];
      if (render) render(host);
      const page = host.closest('.lesson-content');
      lesson.sections.forEach((section,index) => {
        if (!Object.hasOwn(examples,section.experiment)) return;
        const paragraph = page.querySelector(`[data-part="part-${index+1}"] .lesson-section p`);
        if (!paragraph) return;
        const panel = document.createElement('div');
        panel.className = 'sx-reading';
        panel.setAttribute('role','group');
        panel.setAttribute('aria-label',section.title);
        panel.dataset.example = section.experiment;
        paragraph.after(panel);
        examples[section.experiment](panel);
      });
      const table = page.querySelector('[data-interactive-table="clip-frame"]');
      if (table) panorama(table);
    }
  };
})();
