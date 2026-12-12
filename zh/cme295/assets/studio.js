/* CME295 · The same teddy bear, nine ways to reason about sequences.
   All state lives in the mounted lesson. Only authored strings and computed
   numbers enter the diagrams. Range input values are read as numbers. */
(() => {
  'use strict';
  const fixed = (x, places = 2) => x.toFixed(places).replace('-', '−');
  const percent = x => `${fixed(100 * x, 1)}%`;
  const sum = xs => xs.reduce((a, b) => a + b, 0);
  const seq = n => Array.from({length: n}, (_, i) => i);

  function choices(key, label, names, active = 0) {
    return `<div class="cm-choices" role="group" aria-label="${label}" data-cm-group="${key}">
      ${names.map((name, i) => `<button type="button" data-cm-option="${i}" aria-pressed="${i === active}">${name}</button>`).join('')}
    </div>`;
  }

  function range(key, name, min, max, step, value) {
    return `<label class="cm-range">
      <span>${name}</span><output data-cm-out="${key}"></output>
      <input type="range" aria-label="${name}" min="${min}" max="${max}" step="${step}" value="${value}" data-cm-range="${key}">
    </label>`;
  }

  function panel(host, html) {
    host.classList.add('cm-studio');
    host.innerHTML = html;
    const find = selector => host.querySelector(selector);
    return {
      find,
      all: selector => Array.from(host.querySelectorAll(selector)),
      text: (selector, value) => { find(selector).textContent = value; },
      onChoice(key, callback) {
        const group = find(`[data-cm-group="${key}"]`);
        group.addEventListener('click', event => {
          const button = event.target.closest('[data-cm-option]');
          if (!button) return;
          for (const other of group.querySelectorAll('button')) {
            other.setAttribute('aria-pressed', String(other === button));
          }
          callback(Number(button.dataset.cmOption));
        });
      },
      onRange(key, callback) {
        const input = find(`[data-cm-range="${key}"]`);
        input.addEventListener('input', () => callback(Number(input.value)));
      },
      setRange(key, value, label) {
        const input = find(`[data-cm-range="${key}"]`);
        input.value = String(value);
        input.setAttribute('aria-valuetext', label);
        find(`[data-cm-out="${key}"]`).textContent = label;
      }
    };
  }

  // 01. A query chooses a row. A single marked value is enough to witness
  // whether the context vector can carry a signal from a particular column.
  function attention(host) {
    const tokens = ['[BOS]', 'A', 'cute', 'teddy bear', 'is', 'reading', '.', '[EOS]'];
    const Q = [[0,0], [0,1], [0,2], [2,1], [1,2], [-1,2], [1,0], [1,-1]];
    const K = [[-1,0], [-1,1], [1,1], [0,2], [0,0], [2,0], [0,-1], [-1,-1]];
    let query = 3;
    let causal = false;
    let trace = 5;
    const view = panel(host, `
      <p>点右边的词，把它放在左边发出查询。线越粗，读回的信息占比越大。试着让 teddy bear 只能看见自己和左边的词。</p>
      ${choices('mask', '注意力视野', ['整句可见', '因果遮罩'])}
      <div class="cm-attention">
        <div class="cm-att-head" aria-hidden="true"><span>查询</span><span>来源词元</span><span>分数</span><span>权重</span></div>
        <div class="cm-thread">
          <svg viewBox="0 0 100 80" preserveAspectRatio="none" aria-hidden="true"></svg>
          <div class="cm-origin"><small></small><b></b></div>
        </div>
        <div class="cm-key-list" role="group" aria-label="选一个词元发出查询">
          ${tokens.map((t, i) => `<button type="button" class="cm-key" data-cm-key="${i}">
            <span>${t}</span><span></span><strong></strong>
          </button>`).join('')}
        </div>
      </div>
      <div class="cm-inline"><span>给一个来源标记 1</span>${choices('signal', '选择携带单位信号的值向量', ['reading', 'cute'])}</div>
      <p class="cm-result" role="status"></p>
      <details>
        <summary>沿一条线验算</summary>
        <p class="cm-calc"></p>
        <p>给每个可见分数取指数，除以同一行的指数之和，就得到权重。这里点亮的一个来源携带 1，其余都携带 0，加权和恰好等于那一条线的权重。</p>
        <p class="cm-small">按表中顺序，八个键分别是 ${K.map(pair => `(${pair.join(', ')})`).join('、')}。表内显示四舍五入的结果。</p>
      </details>`);

    const keys = view.all('.cm-key');
    function draw() {
      const [x, y] = Q[query];
      const scores = K.map(([a, b], i) => causal && i > query ? -Infinity : (x*a + y*b) / Math.SQRT2);
      const weights = scores.map(s => Math.exp(s));
      const total = sum(weights);
      const probs = weights.map(v => v / total);
      view.text('.cm-origin small', `第 ${query + 1} 行`);
      view.text('.cm-origin b', tokens[query]);
      view.find('.cm-thread svg').innerHTML = probs.map((p, i) => {
        if (!p) return '';
        const end = 5 + i*10;
        return `<path d="M 28 40 C 62 40, 65 ${end}, 99 ${end}" vector-effect="non-scaling-stroke"
          class="${i === trace ? 'cm-hot' : ''}" stroke-width="${1 + p*16}" opacity="${.36 + .64*Math.sqrt(p)}" />`;
      }).join('');
      keys.forEach((key, i) => {
        const visible = probs[i] > 0;
        key.setAttribute('aria-pressed', String(i === query));
        key.classList.toggle('cm-muted', !visible);
        key.classList.toggle('cm-marked', i === trace);
        key.children[1].textContent = visible ? fixed(scores[i]) : '−∞';
        key.children[2].textContent = visible ? percent(probs[i]) : '遮住';
        key.setAttribute('aria-label', `${tokens[i]}，${visible ? '分数 ' + fixed(scores[i]) + '，权重 ' + percent(probs[i]) : '被遮住，权重为零'}。选为查询`);
      });
      const lead = `${tokens[query]} 从 ${tokens[trace]} 读回 ${fixed(probs[trace], 3)}。`;
      view.text('.cm-result', lead + (!probs[trace]
        ? '它位于查询右侧，已被挡住。左侧与当前词重新分配整份权重。'
        : `可见的 ${weights.filter(Boolean).length} 个词一起分配 100% 的权重。换个标记，看看连线会不会变。`));
      const [a,b] = K[trace];
      view.text('.cm-calc', `查询 ${tokens[query]} 的 Q = (${x}, ${y})，来源 ${tokens[trace]} 的 K = (${a}, ${b})。内积为 ${x*a + y*b}，除以 √2 得 ${fixed((x*a + y*b)/Math.SQRT2, 3)}。` +
        (!probs[trace] ? '因果遮罩把这个分数改为 −∞，取指数后为 0。' : `取指数为 ${fixed(weights[trace], 3)}，再除以 ${fixed(total, 3)} 得 ${fixed(probs[trace], 3)}。`));
    }
    keys.forEach((node, i) => node.addEventListener('click', () => { query = i; draw(); }));
    view.onChoice('mask', i => { causal = i === 1; draw(); });
    view.onChoice('signal', i => { trace = i ? 2 : 5; draw(); });
    draw();
  }

  // 02. Only the two paths with probabilities printed on slide 100 are compared.
  function beam(host) {
    let width = 1;
    let chance = .7;
    const view = panel(host, `
      <p>第一步选 the 的概率为 0.6，a 只有 0.2。先让模型只留一条路，再试着保留两条。虚线表示第一步就被剪掉的分支。</p>
      ${choices('beam', '每步保留的路径数', ['贪心 · 留 1 条', '束搜索 · 留 2 条'])}
      <div class="cm-tree" role="img">
        <div class="cm-root">[BOS]</div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M 10 50 C 25 50, 19 25, 34 25 H 91" />
          <path d="M 10 50 C 25 50, 19 75, 34 75 H 91" />
        </svg>
        <div class="cm-branch"><span>a<small>0.20</small></span><span>cute<small class="cm-next"></small></span><b></b></div>
        <div class="cm-branch"><span>the<small>0.60</small></span><span>fluffy<small>0.20</small></span><b>0.120</b></div>
      </div>
      <div class="cm-inline">${range('p', '在 a 后写 cute 的概率', 40, 95, 5, 70)}<button type="button" class="cm-restore">恢复 0.70</button></div>
      <p class="cm-result" role="status"></p>
      <p class="cm-small">图中只画出讲义标明了两步概率的路径。其余候选没有给出完整数值，这里不能据此断定最后整句的赢家。</p>`);
    function draw() {
      const a = 0.2 * chance;
      const tie = Math.abs(a - .12) < 1e-10;
      const high = !tie && a > .12;
      view.setRange('p', 100 * chance, fixed(chance));
      view.text('.cm-next', fixed(chance));
      const branches = view.all('.cm-branch');
      branches[0].querySelector('b').textContent = width === 1 ? '剪掉' : fixed(a, 3);
      view.find('.cm-tree').classList.toggle('cm-pruned', width === 1);
      view.find('.cm-tree').setAttribute('aria-label', `贪心或束搜索，两条有标注的路径。a 的概率 0.2，cute 的条件概率 ${fixed(chance)}。${width === 1 ? '这一路被剪掉' : '乘积 ' + fixed(a,3)}。the 的概率 0.6，fluffy 的条件概率 0.2，乘积 0.12。`);
      branches[0].classList.toggle('cm-win', width === 2 && (high || tie));
      branches[1].classList.toggle('cm-win', width === 1 || !high);
      const result = width === 1
        ? '只留 the，第二步只会比较它的后续。无论怎样改 cute 的概率，已经删掉的 a 都回不来。'
        : `a cute 的路径概率是 0.2 × ${fixed(chance)} = ${fixed(a, 3)}，the fluffy 是 0.6 × 0.2 = 0.120。${tie ? '两条路正好打平。' : high ? '落后的 a 反超了。' : 'the 仍然领先。'}`;
      view.text('.cm-result', result);
    }
    view.onChoice('beam', i => { width = i + 1; draw(); });
    view.onRange('p', value => { chance = value / 100; draw(); });
    view.find('.cm-restore').addEventListener('click', () => { chance = .7; draw(); });
    draw();
  }

  // 03. Teacher forcing uses the true prefix even when its own target is ignored.
  function loss(host) {
    const tokens = ['熊','能','机洗','吗','？','看','洗标','。'];
    const initial = [.20,.70,.25,.80,.90,.40,.70,.80];
    let probs = initial.slice();
    let selected = 4;
    let answerOnly = true;
    const group = (name, start, end) => `<div class="cm-span"><span>${name}</span><div>${
      tokens.slice(start,end).map((token,i) => `<button type="button" data-cm-token="${i+start}">
        <span aria-hidden="true"><i></i></span><b>${token}</b><small></small>
      </button>`).join('')}</div></div>`;
    const view = panel(host, `
      <p>选中一个目标词，改动模型分给它的概率。柱子越高，猜错这个词的代价越大。试着把问号的概率降到 0.05。</p>
      ${choices('loss','哪些词直接计分',['全句计分','只算回答 · SFT'],1)}
      <div class="cm-loss">${group('输入问题',0,5)}${group('示范回答',5,8)}</div>
      <div class="cm-inline">${range('guess','选中词的预测概率',5,95,5,90)}<button type="button" class="cm-restore">恢复概率</button></div>
      <p class="cm-prefix"></p>
      <p class="cm-result" role="status"></p>
      <p class="cm-small">每项损失取自然对数的相反数。底部数字是目标词概率，淡色柱表示该位置没有直接计分。本实验只改表中的一个概率，其他位置的预测不联动。</p>`);
    const buttons = view.all('[data-cm-token]');
    function draw() {
      const first = answerOnly ? 5 : 0;
      const costs = probs.map(p => -Math.log(p));
      buttons.forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === selected));
        button.classList.toggle('cm-skip', i < first);
        button.querySelector('i').style.height = percent(costs[i] / -Math.log(.05));
        button.querySelector('small').textContent = fixed(probs[i]);
        button.setAttribute('aria-label', `目标词 ${tokens[i]}，概率 ${fixed(probs[i])}，${i < first ? '不直接计分' : '计入损失 ' + fixed(costs[i], 3)}`);
      });
      view.setRange('guess', probs[selected]*100, fixed(probs[selected]));
      const subtotal = sum(costs.slice(first));
      const count = tokens.length-first;
      const prefix = tokens.slice(0,selected).join(' ');
      view.text('.cm-prefix', `已读 [BOS] ${prefix}  →  预测「${tokens[selected]}」。该词的 −ln p 为 ${fixed(costs[selected],3)}。`);
      view.text('.cm-result', `平均损失 ${fixed(subtotal,3)} ÷ ${count} ≈ ${fixed(subtotal/count,3)} nats。` +
        (selected < first ? '问题仍提供上下文，调整这个词的预测概率不会改变当前平均损失。' : `这个词占平均值的 1/${count}。把它猜得越准，平均损失越低。`));
    }
    buttons.forEach((button, i) => button.addEventListener('click', () => { selected = i; draw(); }));
    view.onChoice('loss', i => { answerOnly = i === 1; draw(); });
    view.onRange('guess', value => { probs[selected] = value/100; draw(); });
    view.find('.cm-restore').addEventListener('click', () => { probs = initial.slice(); draw(); });
    draw();
  }

  // 04. min(ratio * advantage, clippedRatio * advantage) has exactly
  // one kink for each nonzero sign of the advantage.
  function clipping(host) {
    let A = .25;
    let ratio = 1.5;
    const bound = r => Math.max(.8, Math.min(1.2, r));
    const X = r => 46 + (r-.4)*240;
    const Y = y => 102 - y*204;
    const points = fn => [.4,.8,1.2,1.6].map(r => `${X(r)},${Y(fn(r))}`).join(' ');
    const view = panel(host, `
      <p>横轴是新策略与旧策略给同一个词的概率比 ρ。观察 ρ = 1.5 的实心点，试着把优势 A 的正负号翻转。</p>
      ${choices('sign','优势的正负号',['A = +0.25','A = −0.25'])}
      <svg class="cm-plot" viewBox="0 0 360 218" role="img">
        <rect x="142" y="12" width="96" height="180" class="cm-band"></rect>
        <g class="cm-axis">
          <path d="M 46 12 V 192 M 46 102 H 349" />
          ${[.4,.8,1,1.2,1.6].map(r => `<path d="M ${X(r)} 12 V 192" stroke-dasharray="3,5"/>`).join('')}
        </g>
        <g class="cm-ticks" text-anchor="middle">
          ${[.4,.8,1,1.2,1.6].map(r => `<text x="${X(r)}" y="210">${r}</text>`).join('')}
          ${[.4,.2,0,-.2,-.4].map(y => `<text x="24" y="${Y(y)+5}">${String(y).replace('-','−')}</text>`).join('')}
        </g>
        <polyline class="cm-raw" />
        <polyline class="cm-lower" />
        <path class="cm-measure"></path>
        <circle class="cm-dot-shadow" r="5"></circle>
        <circle class="cm-dot" r="6"></circle>
      </svg>
      <div class="cm-legend"><span>虚线 ρA</span><strong>实线 min 后的目标</strong><span>浅色区 [0.8, 1.2]</span></div>
      ${range('ratio','同一词的概率比 ρ',40,160,5,150)}
      <p class="cm-result" role="status"></p>
      <p class="cm-small">ε = 0.2。单独看一个词元的裁剪项，忽略 KL 惩罚和其他词元。这里的斜率针对 ρ，梯度还要沿网络反传。</p>`);
    function draw() {
      const raw = r => r*A;
      const clipped = r => bound(r)*A;
      const objective = r => Math.min(raw(r), clipped(r));
      const kink = A > 0 ? 1.2 : .8;
      const plateau = A > 0 ? ratio > kink : ratio < kink;
      const slope = ratio === kink ? '正好在折点，两侧斜率不同。'
        : plateau ? '斜率为 0，这个词元已经进入平台区。'
        : `斜率为 ${A > 0 ? '+' : ''}${fixed(A)}，目标仍随概率比变化。`;
      const description = `min(${fixed(raw(ratio),3)}, ${fixed(clipped(ratio),3)}) = ${fixed(objective(ratio),3)}。${slope}`;
      view.find('.cm-raw').setAttribute('points', points(raw));
      view.find('.cm-lower').setAttribute('points', points(objective));
      view.find('.cm-measure').setAttribute('d', `M ${X(ratio)} 12 V 192`);
      for (const [selector,y] of [['.cm-dot-shadow',raw(ratio)],['.cm-dot',objective(ratio)]]) {
        const node = view.find(selector);
        node.setAttribute('cx', X(ratio));
        node.setAttribute('cy', Y(y));
      }
      view.find('.cm-plot').setAttribute('aria-label', `纵轴为目标值，横轴为 ρ。A = ${fixed(A)} 时，${A > 0 ? '右侧超过 1.2' : '左侧低于 0.8'} 的部分为平台。当前 ρ = ${fixed(ratio)}，${description}`);
      view.setRange('ratio', ratio*100, fixed(ratio));
      view.text('.cm-result', description);
    }
    view.onChoice('sign', index => { A = index ? -.25 : .25; draw(); });
    view.onRange('ratio', value => { ratio = value/100; draw(); });
    draw();
  }

  // 05. Count live K and V elements, separately from paging and weights.
  function cache(host) {
    const groups = [1,2,3,4,6,8,12,24];
    let G = 2;
    let lengthPower = 12;
    let requests = 4;
    const view = panel(host, `
      <p>模型有 24 个查询头。把上下文从 4096 拉长到 16384，给缓存的空间只有 8 GiB。保留多少个 KV 头还能装得下？</p>
      <div class="cm-inline"><span>KV 头数</span>${choices('kv','KV 头数',groups,1)}</div>
      <div class="cm-cache">
        <span>24 个查询头</span><svg viewBox="0 0 480 88" preserveAspectRatio="none" role="img"></svg>
        <strong></strong>
      </div>
      <div class="cm-sliders">
        ${range('context','每条请求的词元数',10,16,1,12)}
        ${range('batch','并发请求',1,12,1,4)}
      </div>
      <div class="cm-meter"><span></span></div>
      <div class="cm-meters"><strong></strong><span>预算 8 GiB</span></div>
      <p class="cm-result" role="status"></p>
      <details>
        <summary>逐项核对字节数</summary>
        <p>每个位置、每一层都要给每个 KV 头存 K 和 V。站内设定为 32 层，头宽 128，每个标量占 2 字节。忽略分页浪费、权重和其他开销。</p>
        <p class="cm-calc"></p>
        <p>这个算例比较几种架构的存储需求，已经训练好的模型更换分组方式还需要相应的权重处理和质量验证。</p>
      </details>`);
    function draw() {
      const length = 2**lengthPower;
      const bytesPerHead = 2 * 32 * 128 * 2 * length * requests;
      const bytes = bytesPerHead * G;
      const gib = bytes / 2**30;
      const limit = Math.max(0, ...groups.filter(group => group*bytesPerHead <= 8*2**30));
      const kind = G === 24 ? 'MHA' : G === 1 ? 'MQA' : 'GQA';
      const link = `${kind} · ${G} 对 K、V，每对供 ${24/G} 个查询头读取`;
      const diagram = view.find('.cm-cache svg');
      const center = i => (i+.5) * 480/G;
      const size = Math.min(39, 480/G - 4);
      diagram.setAttribute('aria-label', link);
      diagram.innerHTML = seq(24).map(i => {
        const x = 10 + i*20;
        const group = Math.floor(i*G/24);
        const end = center(group);
        return `<g class="cm-wire-${group%2}"><path d="M ${x} 12 C ${x} 43, ${end} 43, ${end} 69" /><circle cx="${x}" cy="10" r="6"/></g>`;
      }).join('') + seq(G).map(i => `<g class="cm-wire-${i%2}">
        <rect x="${center(i)-size/2}" y="66" width="${size}" height="8" rx="2" />
        <rect x="${center(i)-size/2}" y="77" width="${size}" height="8" rx="2" />
      </g>`).join('');
      view.text('.cm-cache strong', link);
      view.setRange('context', lengthPower, String(length));
      view.setRange('batch', requests, `${requests} 条`);
      view.find('.cm-meter span').style.width = percent(Math.min(1,gib/8));
      view.find('.cm-meter').classList.toggle('cm-over', gib > 8);
      const quantity = v => `${Number(v.toFixed(5))} GiB`;
      view.text('.cm-meters strong', `占用 ${quantity(gib)}`);
      const fitting = gib > 8 ? `超出 ${quantity(gib-8)}，试试更少的 KV 头。`
        : G === limit ? '这是当前预算下能保留最多 KV 头的一组。' : '还有空间，试试增加 KV 头。';
      view.text('.cm-result', `${fitting}同等条件下，MHA 需要 ${quantity(bytesPerHead*24 / 2**30)}，当前节省 ${percent(1-G/24)}。`);
      view.text('.cm-calc', `2 × 32 × 128 × 2 × ${length} × ${requests} × ${G} = ${bytes.toLocaleString('en-US')} 字节。除以 2³⁰ 得 ${quantity(gib)}。`);
    }
    view.onChoice('kv', i => { G = groups[i]; draw(); });
    view.onRange('context', value => { lengthPower = value; draw(); });
    view.onRange('batch', value => { requests = value; draw(); });
    draw();
  }

  // 06. Keep the judged corpus fixed, even if a candidate drops out.
  function ranking(host) {
    const snippets = {
      a: '洗标写明洗后应平铺阴干。',
      b: '保养说明提醒晾干时避免暴晒。',
      c: '这只泰迪熊出生在 2020 年。',
      d: '泰迪熊最爱在图书馆读诗。',
      e: '泰迪熊的尺寸为 17 英寸。'
    };
    const relevant = id => id === 'a' || id === 'b';
    let order = ['d', 'b', 'a', 'c'];
    let missing = false;
    const view = panel(host, `
      <p>洗完这只泰迪熊，怎样晾干？只有前两条能交给模型。用箭头重排，再让初筛漏掉洗标，看哪些指标恢复不了。</p>
      <ol class="cm-rank" aria-label="候选资料顺序"></ol>
      <div class="cm-inline">
        <label class="cm-check"><input type="checkbox">初筛漏掉洗标 a，换入 e</label>
        <button type="button" class="cm-reset">恢复原排序</button>
      </div>
      <dl class="cm-numbers"></dl>
      <p class="cm-result" role="status"></p>
      <details><summary>看名次怎样折算成分数</summary><p class="cm-calc"></p>
        <p>整个资料库中，只有 a 和 b 相关。理想排序把两条都放在最前，IDCG@4 = 1 + 1/log₂3 ≈ 1.631。即使初筛漏掉一条，仍用这个完整资料库作比较。</p>
      </details>`);
    function draw() {
      const list = view.find('.cm-rank');
      list.innerHTML = order.map((id,i) => {
        const control = (up, disabled) => `<button type="button" data-cm-move="${up ? -1 : 1}" data-cm-id="${id}" aria-label="${up ? '上' : '下'}移资料 ${id}" ${disabled ? 'disabled' : ''}>${up ? '↑' : '↓'}</button>`;
        return `<li class="${i < 2 ? 'cm-kept' : ''}">
          <strong aria-label="第 ${i+1} 名">${i+1}</strong>
          <div><b>${id} · ${relevant(id) ? '相关' : '无关'}</b>${snippets[id]}</div>
          <div class="cm-move">${control(true, i===0)}${control(false, i===3)}</div>
        </li>`;
      }).join('');
      const ranks = order.map((id,i) => relevant(id) ? i+1 : 0).filter(Boolean);
      const hit = ranks.filter(r => r <= 2).length;
      const dcg = sum(ranks.map(r => 1/Math.log2(r+1)));
      const ndcg = dcg / (1 + 1/Math.log2(3));
      const values = [['Recall@2',`${hit}/2`], ['Precision@2',`${hit}/2`], ['RR',fixed(1/ranks[0],3)], ['NDCG@4', fixed(ndcg,3)]];
      view.find('.cm-numbers').innerHTML = values.map(([label,value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
      view.text('.cm-result', `前两条中有 ${hit} 条相关。` + (missing
        ? '所有候选中只剩 b 相关。再怎么调名次，召回率都无法超过 1/2。'
        : hit === 2 ? '两条证据都到了模型手里。把 a 和 b 对调，二元相关性分数会变吗？'
        : '把相关材料移进前两名。只调整顺序不会改变 Recall@4，这里仍是 2/2。'));
      view.text('.cm-calc', `第一条相关资料排第 ${ranks[0]}，因此 RR = 1/${ranks[0]}。DCG@4 = ${ranks.map(r => `1/log₂(${r+1})`).join(' + ')} ≈ ${fixed(dcg,3)}，归一化后是 ${fixed(ndcg,3)}。`);
    }
    view.find('.cm-rank').addEventListener('click', event => {
      const button = event.target.closest('[data-cm-move]');
      if (!button || button.disabled) return;
      const id = button.dataset.cmId;
      const start = order.indexOf(id);
      const end = start + Number(button.dataset.cmMove);
      [order[start], order[end]] = [order[end], order[start]];
      draw();
      // Keep focus on the same document, including at the first/last rank.
      const direction = end === 0 ? 1 : end === 3 ? -1 : end - start;
      view.find(`[data-cm-id="${id}"][data-cm-move="${direction}"]`).focus({preventScroll:true});
    });
    view.find('.cm-check input').addEventListener('change', event => {
      missing = event.target.checked;
      order[order.indexOf(missing ? 'a' : 'e')] = missing ? 'e' : 'a';
      draw();
    });
    view.find('.cm-reset').addEventListener('click', () => {
      missing = false;
      view.find('.cm-check input').checked = false;
      order = ['d','b','a','c'];
      draw();
    });
    draw();
  }
  // 07. Enumerate without replacement so the denominator is visible.
  function pass(host) {
    const labels = 'ABCDE';
    const initial = [true,true,true,false,false];
    let outcomes = initial.slice();
    let k = 2;
    let strict = false;
    const view = panel(host, `
      <p>点击 A 到 E 切换每次尝试的结果。取样不放回，每个组合机会相同。换一条验收规则，看看哪些组合还亮着。</p>
      <div class="cm-samples" role="group" aria-label="尝试是否通过">${seq(5).map(i => `<button type="button" data-cm-trial="${i}"><strong>${labels[i]}</strong><span></span></button>`).join('')}</div>
      <div class="cm-inline"><span>一次抽几个？</span>${choices('size','每组样本数 k',[1,2,3,4,5],1)}</div>
      ${choices('rule','验收条件',['至少一个通过','每个都通过'])}
      <div class="cm-sets" role="list" aria-label="所有可能的组合"></div>
      <p class="cm-result" role="status"></p>
      <div class="cm-inline"><span class="cm-small">✓ 表示满足当前验收条件。</span><button type="button" class="cm-reset">恢复原始五次结果</button></div>`);
    const trials = view.all('[data-cm-trial]');
    function draw() {
      trials.forEach((button, i) => {
        button.setAttribute('aria-pressed', String(outcomes[i]));
        button.querySelector('span').textContent = outcomes[i] ? '通过' : '未过';
      });
      const sets = [];
      function visit(start, members) {
        if (members.length === k) {
          sets.push(members);
          return;
        }
        for (let i=start;i<=5-(k-members.length);i++) visit(i+1, members.concat(i));
      }
      visit(0,[]);
      const hits = sets.map(set => set.filter(i => outcomes[i]).length);
      const any = hits.filter(n => n > 0).length;
      const all = hits.filter(n => n === k).length;
      view.find('.cm-sets').innerHTML = sets.map((set,i) => {
        const qualifies = strict ? hits[i] === k : hits[i] > 0;
        const names = set.map(j => labels[j]).join('');
        return `<span role="listitem" class="${qualifies ? 'cm-success' : ''}" aria-label="${names}，通过 ${hits[i]} 次，${qualifies ? '满足' : '未满足'}条件">${names} ${qualifies ? '✓' : '×'}</span>`;
      }).join('');
      const score = count => `${count}/${sets.length}（${percent(count/sets.length)}）`;
      view.text('.cm-result', `五次中有 ${outcomes.filter(Boolean).length} 次通过。pass@${k} 至少一次通过的估计为 ${score(any)}，pass^${k} 全部通过为 ${score(all)}。` +
        (k === 1 ? '只抽一次，两条规则的结果相同。' : `按当前条件有 ${strict ? all : any} 组过关。`));
    }
    trials.forEach((button,i) => button.addEventListener('click', () => { outcomes[i] = !outcomes[i]; draw(); }));
    view.onChoice('size', index => { k = index+1; draw(); });
    view.onChoice('rule', index => { strict = index === 1; draw(); });
    view.find('.cm-reset').addEventListener('click', () => { outcomes = initial.slice(); draw(); });
    draw();
  }

  // 08. Confidence snapshots are printed on slides 105 and 107.
  // Never reuse them as probabilities of the hand-written corrections.
  function remask(host) {
    const words = ['The','teddy','bears','is','reading'];
    const snapshots = [[.60,.02,.99,.80,.75],[.95,.95,.02,.01,.40]];
    let version = 0;
    let selected = new Set();
    let custom = false;
    const view = panel(host, `
      <p>先按提交时的置信度遮掉最低的两个词，再用当前上下文重算。你也可以直接点词，把想改的位置留空。</p>
      ${choices('clock','依据哪一轮的置信度选择',['按提交时选','按重读后选'])}
      <div class="cm-confidence" role="group" aria-label="词元及两轮置信度">
        <div class="cm-column"><b>词元</b><span>提交时</span><span>重读后</span></div>
        ${words.map((word,i) => `<button type="button" class="cm-column" data-cm-revise="${i}">
          <b>${word}</b><span>${fixed(snapshots[0][i])}</span><span>${fixed(snapshots[1][i])}</span>
        </button>`).join('')}
      </div>
      <p class="cm-masked"></p>
      <div class="cm-inline"><span>尝试补成</span>
        <button type="button" data-cm-fill="1">一只熊</button>
        <button type="button" data-cm-fill="2">多只熊</button>
      </div>
      <p class="cm-result" role="status"></p>
      <p class="cm-small">每次都从原句开始，只替换空格。补词使用预设的单、复数示例，未运行真实模型。选择任一评分轮次可重新选出最低的两项。</p>`);
    const buttons = view.all('[data-cm-revise]');
    function draw() {
      view.find('.cm-confidence').classList.toggle('cm-recent', version === 1);
      buttons.forEach((button,i) => {
        button.setAttribute('aria-pressed', String(selected.has(i)));
        button.setAttribute('aria-label', `${words[i]}，提交时 ${fixed(snapshots[0][i])}，重读后 ${fixed(snapshots[1][i])}，切换遮罩`);
      });
      view.text('.cm-masked', words.map((word,i) => selected.has(i) ? '□' : word).join(' '));
      const hint = version ? '冲突的名词与动词现在都是低分。' : '按旧分数选中的两个词都不在冲突处。';
      view.text('.cm-result', custom ? `选中了 ${selected.size} 处。选择要表达的数量，检查重填后主谓是否一致。` : `${hint}试着重填，再看 bears 与 is 能否同时保留。`);
    }
    function choose(index) {
      version = index;
      custom = false;
      const scores = snapshots[index];
      selected = new Set(seq(words.length).sort((a,b) => scores[a]-scores[b]).slice(0,2));
      draw();
    }
    view.onChoice('clock', choose);
    buttons.forEach((button,i) => button.addEventListener('click', () => {
      if (selected.has(i)) selected.delete(i);
      else selected.add(i);
      custom = true;
      draw();
    }));
    view.all('[data-cm-fill]').forEach(button => button.addEventListener('click', () => {
      const one = button.dataset.cmFill === '1';
      const target = ['The','teddy',one ? 'bear' : 'bears',one ? 'is' : 'are','reading'];
      const filled = words.map((word,i) => selected.has(i) ? target[i] : word);
      const ok = filled[2] === target[2] && filled[3] === target[3];
      const hint = ok ? '主谓一致。要知道数量是否属实，还需额外的上下文。'
        : `bears 与 is 仍然冲突。试着把 ${one ? 'bears' : 'is'} 遮起来再填。`;
      view.text('.cm-result', `${filled.join(' ')}. ${hint}`);
    }));
    choose(0);
  }

  // 09. The vector illustration is sampled conceptually on a 48×48 RGB grid.
  // Both the full image and the zoomed patch share the same coordinates.
  const readingBear = `
    <rect width="240" height="240" fill="#ecddc2"/>
    <circle cx="123" cy="94" r="85" fill="#f5eede"/>
    <path d="M0 181 Q120 159 240 181 V240 H0Z" fill="#a2c6bb"/>
    <ellipse cx="121" cy="209" rx="98" ry="17" fill="#739d96"/>
    <g fill="#a76135" stroke="#573427" stroke-width="4">
      <ellipse cx="121" cy="157" rx="66" ry="57"/>
      <circle cx="65" cy="54" r="27"/><circle cx="175" cy="54" r="27"/>
    </g>
    <g fill="#eaba81"><circle cx="65" cy="54" r="15"/><circle cx="175" cy="54" r="15"/></g>
    <path d="M56 94C56 50 86 31 120 31S184 50 184 94Q184 146 120 147T56 94Z" fill="#b46f40" stroke="#573427" stroke-width="4"/>
    <ellipse cx="120" cy="110" rx="33" ry="26" fill="#efd0a0"/>
    <g fill="#35241d">
      <ellipse cx="91" cy="84" rx="5" ry="6"/><ellipse cx="149" cy="84" rx="5" ry="6"/>
      <path d="M110 100Q120 94 130 100Q132 105 120 111Q108 105 110 100"/>
    </g>
    <path d="M120 111V116Q113 125 106 116 M120 116Q127 125 134 116" stroke="#573427" fill="none" stroke-width="3" stroke-linecap="round"/>
    <path d="M33 140Q82 134 120 154Q158 134 207 140L202 207Q160 202 120 218Q80 202 38 207Z" fill="#206e6e" stroke="#16494a" stroke-width="4"/>
    <path d="M41 131Q85 128 120 147Q155 128 199 131L195 196Q156 194 120 210Q84 194 45 196Z" fill="#fff9e8" stroke="#624e39" stroke-width="3"/>
    <g fill="none" stroke="#bfa98b" stroke-width="3" stroke-linecap="round">
      <path d="M120 147V208 M61 150Q84 151 106 159 M62 163Q85 164 106 172 M63 176Q80 176 95 181"/>
      <path d="M179 150Q156 151 134 159 M178 163Q155 164 134 172 M177 176Q160 176 145 181"/>
    </g>
    <g fill="#bd7745" stroke="#573427" stroke-width="4">
      <ellipse cx="43" cy="169" rx="19" ry="24" transform="rotate(-25 43 169)"/>
      <ellipse cx="197" cy="169" rx="19" ry="24" transform="rotate(25 197 169)"/>
    </g>`;

  function patches(host) {
    const counts = [2,3,4,6,8];
    let n = 3;
    let selected = 4;
    const view = panel(host, `
      <p>点图片上的小格，看它在序列中的编号。每行从左到右读，第一位留给 [CLS]。把每边的块数从 3 调到 6，会多算多少个分数？</p>
      <div class="cm-inline"><span>每边几块？</span>${choices('count','每边的图块数',counts,1)}</div>
      <div class="cm-fabric">
        <div class="cm-picture">
          <svg viewBox="0 0 240 240" role="img" aria-label="一只棕色泰迪熊捧着一本打开的书">${readingBear}</svg>
          <div class="cm-grid" role="group" aria-label="选择图块，方向键可以移动"></div>
        </div>
        <div class="cm-projection">
          <div class="cm-tile-row"><svg class="cm-tile" role="img">${readingBear}</svg><strong></strong></div>
          <p class="cm-vector"></p>
          <div class="cm-encoded" aria-hidden="true"></div>
          <p class="cm-index"></p>
        </div>
      </div>
      <p class="cm-result" role="status"></p>
      <p class="cm-small">按 48 × 48 RGB 计算，图示展示图块和序列位置的对应关系。分类时由 [CLS] 的输出连接分类头。试着选第 1 块，再用方向键走到书页上。</p>`);
    const grid = view.find('.cm-grid');
    function inspect(index, focus = false) {
      selected = index;
      const size = 240/n;
      const side = 48/n;
      const row = Math.floor(index/n), col = index%n;
      const total = n*n+1;
      const name = `第 ${row+1} 行，第 ${col+1} 列`;
      for (const [i,cell] of Array.from(grid.children).entries()) {
        cell.tabIndex = i === index ? 0 : -1;
        cell.setAttribute('aria-pressed', String(i === index));
      }
      if (focus) grid.children[index].focus({preventScroll:true});
      const tile = view.find('.cm-tile');
      tile.setAttribute('viewBox', `${col*size} ${row*size} ${size} ${size}`);
      tile.setAttribute('aria-label', `${name}的放大图`);
      view.text('.cm-tile-row strong', `图块 ${index+1} · ${name}`);
      view.text('.cm-vector', `${side} × ${side} × 3 = ${side*side*3} 个数，投影为一个 D 维向量。`);
      view.find('.cm-encoded').innerHTML = `<b>[CLS]</b>${seq(n*n).map(i => `<i class="${i === index ? 'cm-current' : ''}"></i>`).join('')}`;
      view.text('.cm-index', `前面多了一个 [CLS]。紫色标记对应当前图块。`);
      view.text('.cm-result', `第 ${index+1} 块 → 第 ${index+2} 位。${n*n} 块加 [CLS]，一共 ${total} 个位置。每个注意力头算 ${total} × ${total} = ${total**2} 个分数。`);
    }
    function draw() {
      grid.style.setProperty('--cm-side', n);
      grid.innerHTML = seq(n*n).map(i => `<button type="button" data-cm-cell="${i}"
        aria-label="图块 ${i+1}，第 ${Math.floor(i/n)+1} 行第 ${i%n+1} 列"><span>${i+1}</span></button>`).join('');
      inspect(selected);
    }
    grid.addEventListener('click', event => {
      const cell = event.target.closest('[data-cm-cell]');
      if (cell) inspect(Number(cell.dataset.cmCell));
    });
    grid.addEventListener('keydown', event => {
      const delta = {ArrowUp:-n, ArrowDown:n, ArrowLeft:-1, ArrowRight:1};
      if (!Object.hasOwn(delta, event.key)) return;
      event.preventDefault();
      const next = selected + delta[event.key];
      if (next >= 0 && next < n*n) inspect(next, true);
    });
    view.onChoice('count', index => {
      // Preserve the center of the selected image area under re-partitioning.
      const x = (selected%n + .5)/n;
      const y = (Math.floor(selected/n) + .5)/n;
      n = counts[index];
      selected = Math.floor(y*n)*n + Math.floor(x*n);
      draw();
    });
    draw();
  }

  // The article owns the paper's Table 2 values. The chart and accessible
  // raw table read from the same cells, including the unblocked MDM row.
  function trainingBudget(table) {
    const rows = Array.from(table.querySelectorAll('tbody tr'), row =>
      Array.from(row.children, cell => cell.textContent.trim()));
    const host = document.createElement('div');
    host.className = 'cm-budget cm-inline-model';
    table.parentElement.querySelector('p').after(host);
    const blocks = [4, 8, 16, 32];
    let size = 8, metric = 0;
    const methods = [['arm','自回归'],['mdm','MDM'],['bd3lm','BD3LM'],['e2d2','E2D2']];
    const view = panel(host, `
      <div class="cm-inline"><span>评分方式</span>${choices('metric','选择评分方式',['DUEL','负 ELBO'])}</div>
      <div class="cm-inline"><span>每块词元数</span>${choices('block','选择扩散块长',blocks,1)}</div>
      <div class="cm-budget-plot" role="group" aria-label="达到同等损失所需的预训练算力，以自回归模型为 1">
        ${methods.map(([id,label]) => `<div class="cm-budget-line">
          <span>${label}</span>
          <div class="cm-meter" aria-hidden="true"><i></i></div>
          <strong data-result="${id}"></strong>
        </div>`).join('')}
      </div>
      <p class="cm-small">条越长，达到相同损失所需的训练算力越多。MDM 处理整句，调块长只影响下面两行。</p>
      <p class="cm-result" role="status" aria-atomic="true"></p>`);
    const detail = document.createElement('details');
    detail.className = 'cm-budget-details';
    detail.innerHTML = '<summary>核对论文中的九组数据</summary>';
    table.before(detail);
    detail.append(table);
    const bars = view.all('.cm-meter i');
    function update() {
      const values = methods.map(([id, name]) => {
        if (id === 'arm') return 1;
        const row = rows.find(([family, block]) => family === name && (block === '整句' || Number(block) === size));
        return parseFloat(row[metric + 2]);
      });
      values.forEach((v, i) => {
        bars[i].style.width = `${v / 18 * 100}%`;
        view.text(`[data-result="${methods[i][0]}"]`, fixed(v, 1) + '×');
      });
      const comparison = `块长 ${size} 时，BD3LM 约需 ${fixed(values[2], 1)} 倍，E2D2 约需 ${fixed(values[3], 1)} 倍。`;
      view.text('.cm-result', comparison + (metric === 0 ?
        '试试只换成负 ELBO。哪些条会变长？' : '现在按上界评分。换回 DUEL 只改变估计，训练过的模型保持原样。'));
    }
    view.onChoice('metric', value => { metric = value; update(); });
    view.onChoice('block', value => { size = blocks[value]; update(); });
    update();
  }

  // Lecture 9, pages 79–82 and 95. Both validation and test examples are
  // invented to isolate a reporting change from an accuracy change.
  function calibrate(table) {
    const host = document.createElement('div');
    host.className = 'cm-calibrate cm-inline-model';
    table.parentElement.querySelector('p').after(host);
    const total = 20;
    const hits = [15, 12];
    const delta = 3.7 - 1.2;
    const fit = Math.round(delta / Math.log(hits[0] / (total - hits[0])) * 100) / 100;
    let group = 0, temp = 1;
    const view = panel(host, `
      ${choices('split', '显示哪一组照片', ['校准组', '新照片'])}
      <div class="cm-prob-grid">
        <svg viewBox="0 0 256 193" role="img" aria-label="单组校准图">
          <g class="cm-prob-lines" fill="none" stroke="currentColor">
            <path d="M47 25 H235 V151 H47 Z M47 88 H235 M141 25 V151"/>
          </g>
          <g class="cm-prob-label" text-anchor="end">
            <text x="40" y="29">100%</text><text x="40" y="92">75%</text>
            <text x="40" y="155">50%</text><text x="47" y="13" text-anchor="start">实测命中率 ↑</text>
          </g>
          <g class="cm-prob-label" text-anchor="middle">
            <text x="47" y="168">50%</text><text x="141" y="168">75%</text>
            <text x="235" y="168">100%</text><text x="141" y="188">模型置信度 →</text>
          </g>
          <path class="cm-prob-target" d="M47 151 L235 25" stroke-width="2.5" stroke-dasharray="5 4"/>
          <path class="cm-prob-gap" stroke-width="3" stroke-linecap="round"/>
          <circle class="cm-prob-dot" r="5.5"/>
        </svg>
        <div class="cm-prob-values">
          <div><span>模型置信度</span><strong class="cm-confidence"></strong></div>
          <div><span>实测命中率</span><strong class="cm-hit"></strong></div>
          <div><span>平均负对数似然</span><strong class="cm-nll"></strong></div>
        </div>
      </div>
      ${range('temperature','温度 T',0.5,5,0.01,1)}
      <div class="cm-choices">
        <button type="button" data-cm-fit>按校准组拟合</button>
        <button type="button" data-cm-reset>恢复 T = 1</button>
      </div>
      <p role="status" aria-atomic="true" class="cm-result"></p>
      <p class="cm-small">虚线表示预报和实测相等。每组只画一个点，因为组内 20 次预测的分数都一样。用自然对数计算每张照片的平均损失。两组均为站内示例。</p>`);
    const svg = view.find('svg');
    view.find('[data-cm-out="temperature"]').setAttribute('aria-hidden', 'true');
    function update() {
      const p = 1 / (1 + Math.exp(-delta/temp));
      const rate = hits[group]/total;
      const loss = -(rate * Math.log(p) + (1-rate)*Math.log1p(-p));
      const x = 47 + 188 * (p - 0.5) * 2;
      const y = 151 - 126 * (rate - 0.5) * 2;
      const target = 151 - 126 * (p - 0.5) * 2;
      const dot = view.find('.cm-prob-dot');
      dot.setAttribute('cx', x);
      dot.setAttribute('cy', y);
      view.find('.cm-prob-gap').setAttribute('d', `M${x} ${y} V${target}`);
      view.text('.cm-confidence', percent(p));
      view.text('.cm-hit', `${hits[group]} / ${total}`);
      view.text('.cm-nll', fixed(loss, 3));
      view.setRange('temperature',temp,fixed(temp, 2));
      const diff = (p-rate)*100;
      const label = Math.abs(diff) < 0.05 ? '预报与实测基本重合。' :
        `模型报${diff>0?'高':'低'}了 ${fixed(Math.abs(diff),1)} 个百分点。`;
      const summary = `置信度 ${percent(p)}，预计答对 ${fixed(total*p,1)} 张。实际命中率 ${percent(rate)}。${label}`;
      svg.setAttribute('aria-label',`单组校准图。${summary}`);
      const hint = group ? '温度只用第一组拟合，换组后保留原值。' :
        temp === fit ? '保持温度不动，切到新照片。' : '移动温度，紫点能和虚线重合吗？';
      view.text('.cm-result', summary+hint);
    }
    view.onChoice('split', value => { group = value; update(); });
    view.onRange('temperature', value => { temp = value; update(); });
    view.find('[data-cm-fit]').addEventListener('click', () => { temp = fit; update(); });
    view.find('[data-cm-reset]').addEventListener('click', () => { temp = 1; update(); });
    update();
  }

  const lessons = {'01':attention, '02':beam, '03':loss, '04':clipping,
    '05':cache, '06':ranking, '07':pass, '08':remask, '09':patches};

  window.COURSE_STUDIO = {
    mount(host, lesson) {
      lessons[lesson.id](host);
      const article = host.closest('.lesson-content');
      if (!article) return;
      const budget = article.querySelector('[data-interactive-table="cm-budget"]');
      const calibration = article.querySelector('[data-interactive-table="cm-calibration"]');
      if (budget) trainingBudget(budget);
      if (calibration) calibrate(calibration);
    }
  };
})();
