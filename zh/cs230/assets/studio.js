/* CS230 · small, inspectable experiments tied to the worked examples.
   All controls stay mounted while their diagrams change, including during keyboard input. */
(() => {
  'use strict';

  const sum = xs => xs.reduce((a, b) => a + b, 0);
  const mean = xs => sum(xs) / xs.length;
  const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const htmlFor = (n, fn) => times(n, fn).join('');
  const signed = n => (n > 0 ? '+' : '') + Number(n.toFixed(2));
  const compact = (n, p = 2) => Number(n.toFixed(p));
  const has = (mask, i) => Boolean(mask & (1 << i));
  const status = '<div class="d230-report" role="status" aria-atomic="true" data-view="report"></div>';
  const diagram = (height, label, content, width = 410) =>
    `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">${content}</svg>`;
  const line = (x1, y1, x2, y2, color = 'grid', extra = '') =>
    `<line class="d230-${color}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`;
  const text = (x, y, label, anchor = 'middle', color = '') =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" class="d230-${color}">${label}</text>`;
  const dot = (x, y, color, r = 4) =>
    `<circle cx="${x}" cy="${y}" r="${r}" class="d230-${color}"/>`;
  const path = (points, color) =>
    `<polyline points="${points.map(p => p.join(',')).join(' ')}" class="d230-${color}"/>`;
  const action = (name, label) =>
    `<button type="button" data-do="${name}">${label}</button>`;
  const pick = (key, value, label, attrs = '') =>
    `<button type="button" data-pick="${key}" data-val="${value}" ${attrs}>${label}</button>`;
  const options = (key, items, label) =>
    `<div class="d230-options" role="group" aria-label="${label}">${items.map((item, i) => pick(key, i, item)).join('')}</div>`;
  const flip = (key, i, label, attrs = '') =>
    `<button type="button" data-flip="${key}" data-val="${i}" ${attrs}>${label}</button>`;
  const slider = (key, label, min, max, step) =>
    `<label class="d230-range"><span>${label}</span><b data-view="${key}"></b>
      <input type="range" min="${min}" max="${max}" step="${step}" data-slider="${key}"></label>`;
  const note = msg => `<p class="d230-note">${msg}</p>`;

  // 01 · Plot the four tabulated houses. A positive slope forces order to be preserved.
  function houses() {
    const data = [[1600, 330], [2104, 400], [2400, 369], [3000, 540]];
    const X = x => 36 + x / 3200 * 354;
    const Y = y => 199 - y / 800 * 172;
    return {
      state: { slope: .2, hinge: 400, house: 1 },
      html: `<p>试着贴近面积 2104 的点，再看右边那套 2400 的房子。竖线标出每次估价差了多少。</p>
        <div class="d230-plot" data-view="chart"></div>
        <div class="d230-pair">
          ${slider('slope', '斜率 w', .1, .25, .005)}
          ${slider('hinge', '拐点 t', 0, 1200, 20)}
        </div>
        ${options('house', data.map(d => '面积 ' + d[0]), '查看房源')}
        <div class="d230-equation" data-view="estimate"></div>${status}`,
      update({ draw, say }, { slope, hinge, house }) {
        const yhat = x => Math.max(0, slope * (x - hinge));
        const residuals = data.map(([x, y]) => yhat(x) - y);
        const [x, y] = data[house];
        const diff = residuals[house];
        const mae = mean(residuals.map(Math.abs));
        say('slope', slope.toFixed(3));
        say('hinge', hinge);
        draw('chart', diagram(228, `面积与价格散点图。四套房的预测减真实价格依次为 ${residuals.map(signed).join('、')} 千美元。`,
          text(4, 14, '价格 / 千美元', 'start') + text(393, 14, '实心点为成交价', 'end') +
          [0, 200, 400, 600, 800].map(y => line(X(0), Y(y), X(3200), Y(y)) + text(30, Y(y) + 4, y, 'end')).join('') +
          [0, 800, 1600, 2400, 3200].map(x => text(X(x), 218, x)).join('') +
          path([[X(0), Y(0)], [X(hinge), Y(0)], [X(3200), Y(yhat(3200))]], 'blue') +
          data.map(([x, y], i) =>
            line(X(x), Y(y), X(x), Y(yhat(x)), 'orange', 'stroke-dasharray="3 2"') +
            dot(X(x), Y(yhat(x)), 'ring', 3.2) + dot(X(x), Y(y), 'spot', 4.5) +
            (i === house ? dot(X(x), Y(y), 'halo', 9.5) + text(X(x), Y(y) - 15, y, 'middle', 'strong') : '')
          ).join('') + text(78, 218, '面积')
        ));
        say('estimate', `ŷ = max(0, ${slope} × (${x} − ${hinge})) = ${compact(yhat(x))}`);
        say('report', `成交 ${y} 千美元，${Math.abs(diff) < 1e-8 ? '这一次正好猜中' : (diff > 0 ? '估高了 ' : '估低了 ') + compact(Math.abs(diff)) + ' 千美元'}。四套平均绝对误差为 ${mae.toFixed(2)} 千美元。${residuals[1] < 0 && residuals[2] > 0 ? '抬高整段斜线可以帮到 2104，却会让 2400 更偏。' : '折线随面积只增不减，成交价却从 400 降到了 369。试想还有什么线索能区分这两套房。'}`);
      }
    };
  }

  // 02 · Broadcasting the same 3 × 4 input along two different axes.
  function broadcast() {
    const food = ['苹果', '牛肉', '鸡蛋', '土豆'];
    const type = ['碳水', '蛋白质', '脂肪'];
    const a = [[56, 0, 4.4, 68], [1.2, 104, 52, 8], [1.8, 135, 99, .9]];
    const rows = a.map(sum), cols = food.map((_, j) => sum(a.map(row => row[j])));
    return {
      state: { axis: 0, cell: 0 },
      html: `<p>点表中任意一格，沿高亮的方向找分母。每种食物都取 100 克，表中数字是各项贡献的热量。</p>
        ${options('axis', ['每种食物里 · 按列', '每类营养里 · 按行'], '比较两种分母')}
        <div class="d230-food">
          <span>千卡</span>${food.map(f => `<b>${f}</b>`).join('')}
          ${a.map((row, i) => `<b>${type[i]}</b>` + row.map((v, j) =>
            pick('cell', i * 4 + j, v, `aria-label="${food[j]}，${type[i]} ${v} 千卡"`)).join('')).join('')}
        </div>
        <div data-view="portion" class="d230-stack"></div>
        <div data-view="share" class="d230-equation"></div>${status}`,
      update({ host, say, draw }, { axis, cell }) {
        const i = Math.floor(cell / 4), j = cell % 4;
        const values = axis ? a[i] : a.map(row => row[j]);
        const total = axis ? rows[i] : cols[j], index = axis ? j : i;
        host.querySelectorAll('[data-pick="cell"]').forEach((el, k) =>
          el.classList.toggle('d230-join', axis ? Math.floor(k / 4) === i : k % 4 === j));
        draw('portion', values.map((v, k) => `<span class="${k === index ? 'd230-show' : ''}" style="width:${100 * v / total}%"></span>`).join(''));
        say('share', `${a[i][j]} ÷ (${values.join(' + ')}) = ${(a[i][j] * 100 / total).toFixed(1)}%`);
        say('report', `${axis ? '四份食物共提供 ' + compact(total) + ' 千卡' + type[i] + '热量，上面是' + food[j] + '的份额。' : food[j] + '一共提供 ' + compact(total) + ' 千卡，上面是其中' + type[i] + '的份额。'}A.sum(axis=${axis}, keepdims=True) 得到 ${axis ? '3 × 1 的一列，在四列间复用。' : '1 × 4 的一行，在三行间复用。'}`);
      }
    };
  }

  // 03 · Exact changes here because the expression is affine in any one input.
  function gradient() {
    const pos = [[38, 35], [38, 100], [38, 165], [149, 132], [260, 68], [370, 68]];
    const labels = ['a', 'b', 'c', 'u', 'v', 'J'];
    const paths = [[0, 4, 5], [1, 3, 4, 5], [2, 3, 4, 5]];
    const edges = [[0, 4], [1, 3], [2, 3], [3, 4], [4, 5]];
    return {
      state: { source: 1, step: 0 },
      html: `<p>选一个输入，把它增加 0.001。沿路径先读各节点的新值，再从右端 J 反推每步传回的导数。</p>
        ${options('source', ['改 a', '改 b', '改 c'], '选择输入')}
        <div data-view="chart" class="d230-plot"></div>
        ${options('step', ['原值', '送入改动 →', '← 反传导数'], '计算方向')}
        ${status}`,
      update({ draw, say }, { source, step }) {
        const route = paths[source], partial = [3, 6, 9, 3, 3, 1];
        const values = [5, 3, 2, 6, 11, 33];
        const change = [1, 1, 1, source === 1 ? 2 : 3, [1, 2, 3][source], partial[source]];
        const names = ['a', 'b', 'c', 'u = bc', 'v = a + u', 'J = 3v'];
        const result = values.map((n, k) => step === 1 && route.includes(k) ? (n + .001 * change[k]).toFixed(3) :
          step === 2 && route.includes(k) ? 'd' + labels[k] + ' = ' + partial[k] : n);
        draw('chart', diagram(193, route.map(k => names[k] + '，' + result[k]).join('，'),
          edges.map(([a, b]) => {
            const active = route.includes(a);
            const [x1, y1] = pos[a], [x2, y2] = pos[b];
            const factor = step === 2 ? .4 : .6;
            const x = x1 + (x2 - x1) * factor, y = y1 + (y2 - y1) * factor;
            return line(x1, y1, x2, y2, active ? 'blue' : 'grid') +
              (active ? `<path d="M-5,-4 L3,0 L-5,4 Z" class="d230-arrow" transform="translate(${x} ${y}) rotate(${Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI + (step === 2 ? 180 : 0)})"/>` : '');
          }).join('') +
          pos.map(([x, y], k) => `<rect x="${x - 34}" y="${y - 23}" width="68" height="46" rx="8" class="d230-${route.includes(k) ? 'node' : 'off'}"/>` +
            text(x, y - 5, names[k]) + text(x, y + 13, result[k], 'middle', 'strong')).join('')
        ));
        const n = labels[source];
        say('report', [
          '前向先算 u = 3 × 2 = 6，再加 5 得 11，最后乘 3 得 33。试猜 ' + n + ' 增加 0.001 后，J 会多出多少？',
          `J 从 33 变成 ${result[5]}。把变化量 0.00${partial[source]} 除以 0.001，得到倍率 ${partial[source]}。如何只用原值算出这个倍率？`,
          `dJ/dJ = 1，传回 v 时乘 3，穿过加法时乘 1。${source === 0 ? '已经到达 a。' : '从 u 回到 ' + n + '，还要乘另一个因子 ' + (source === 1 ? 'c = 2' : 'b = 3') + '。'}于是 dJ/d${n} = ${partial[source]}。`
        ][step]);
      }
    };
  }

  // 04 · Couple both draws by reusing the same uniform quantiles.
  function search() {
    const labels = ['0.0001 – 0.001', '0.001 – 0.01', '0.01 – 0.1', '0.1 – 1'];
    function sample(seed) {
      let x = 23761 + seed * 301;
      return times(12, () => {
        x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
        return x / 4294967296;
      });
    }
    function bins(a) {
      const counts = [0, 0, 0, 0];
      a.forEach(x => counts[Math.min(3, Math.floor(Math.log10(x) + 4))]++);
      return counts;
    }
    return {
      state: { seed: 0 },
      html: `<p>每个点是一场训练。沿两种刻度抽学习率，在较小的两个区间里数数，各留下几次试验？</p>
        <div class="d230-hist">
          <b>学习率 α</b><b>线性抽样</b><b>对数抽样</b>
          ${labels.map((label, i) => `<span>${label}</span><div data-view="binA${i}"></div><div data-view="binB${i}"></div>`).join('')}
        </div>
        <div class="d230-options">${action('resample', '再抽 12 对')}${action('reset', '回放第一批')}</div>
        ${status}${note('两列共用同一串随机分位数。只比较抽样覆盖，图中没有模型准确率。')}`,
      act(name, s) { s.seed = name === 'reset' ? 0 : s.seed + 1; },
      update({ draw, say }, { seed }) {
        const u = sample(seed);
        const linear = bins(u.map(r => .0001 + .9999 * r));
        const log = bins(u.map(r => 10 ** (-4 + 4 * r)));
        [linear, log].forEach((counts, j) => counts.forEach((v, i) =>
          draw('bin' + (j ? 'B' : 'A') + i, `<span class="d230-dots" aria-hidden="true">${'<i></i>'.repeat(v)}</span><b>${v}</b>`)));
        say('report', `第 ${seed + 1} 批，α 小于 0.01 的点分别有 ${linear[0] + linear[1]} 个和 ${log[0] + log[1]} 个。线性抽样落在这里的概率只有 (0.01 − 0.0001) ÷ (1 − 0.0001) ≈ 0.99%。对数抽样覆盖四个数量级中的两个，概率是 50%。单批计数会有波动。`);
      }
    };
  }

  // 05 · Enumerate all sixteen equally probable masks; no sampling noise.
  function dropout() {
    const activations = [1, 2, 3, 4];
    const total = mask => sum(activations.map((v, i) => has(mask, i) ? v : 0));
    return {
      state: { units: 9, scaled: 1 },
      html: `<p>点亮或熄灭一颗神经元。每颗训练时独立地以 1/2 概率保留，亮起的值加起来就是下一层的线性输入。</p>
        <div class="d230-switches">
          ${activations.map((v, i) => flip('units', i, `<span>原值 ${v}</span><b data-view="unit${i}"></b>`, `aria-label="保留原值 ${v} 的单元"`)).join('')}
        </div>
        ${options('scaled', ['保留原值', '保留后除以 0.5'], '缩放方式')}
        <div class="d230-equation" data-view="total"></div>
        <div class="d230-caption">所有掩码 · 高亮格是你的选择</div>
        <div data-view="cases" class="d230-cases"></div>${status}`,
      update({ say, draw }, { units, scaled }) {
        const factor = scaled + 1;
        const values = activations.map((v, i) => has(units, i) ? v * factor : 0);
        const cases = times(16, m => total(m) * factor);
        values.forEach((v, i) => say('unit' + i, v || '灭'));
        say('total', values.join(' + ') + ' = ' + sum(values));
        draw('cases', cases.map((v, i) => `<div class="${units === i ? 'd230-focus' : ''}">
          <span aria-hidden="true">${htmlFor(4, j => `<i class="${has(i, j) ? 'd230-on' : ''}"></i>`)}</span>
          <b aria-label="保留${activations.filter((_, j) => has(i, j)).join('、') || '零个单元'}，和为 ${v}">${v}</b></div>`).join(''));
        say('report', `这一次收到 ${sum(values)}。把 16 格全加起来除以 16 得 ${mean(cases)}，测试时四个原值之和是 10。${scaled ? '缩放使平均值回到 10。试试只留 2 和 3，再试全亮。' : '每个原值在一半的格子里缺席，平均贡献也少了一半。'}`);
      }
    };
  }

  // 06 · Choose a model before seeing test results.
  function checkpoint() {
    const logs = [
      { train: [28, 17, 10, 6, 4, 3, 2, 1], dev: [29, 19, 13, 9, 7, 8, 9, 11] },
      { train: [29, 24, 21, 19, 17, 16, 15.5, 15], dev: [30, 25, 22, 20, 19, 18, 17, 16] }
    ];
    const x = i => 47 + i * 48, y = rate => 189 - rate * 5.2;
    return {
      state: { log: 0, epoch: 8 },
      html: `<p>规则只有一条，交付验证误差最低的参数文件。移动竖线挑一轮，再切换记录。你会改变主意吗？</p>
        ${options('log', ['记录 A', '记录 B'], '训练记录')}
        <div data-view="chart" class="d230-plot"></div>
        ${slider('epoch', '准备交付的轮次', 1, 8, 1)}
        <div data-view="rates" class="d230-equation"></div>${status}
        ${note('这里只看训练集和验证集。模型选定以后，才用预留的测试集估计泛化误差。')}`,
      update({ draw, say }, { log, epoch }) {
        const { train, dev } = logs[log], k = epoch - 1;
        const best = Math.min(...dev);
        const delta = compact(dev[k] - best);
        draw('chart', diagram(216, `训练误差依次为 ${train.join('、')}%，验证误差依次为 ${dev.join('、')}%。`,
          text(4, 16, '误差 %', 'start') + text(393, 16, '圆点为训练，方块为验证', 'end') +
          [0, 10, 20, 30].map(v => line(x(0), y(v), x(7), y(v)) + text(32, y(v) + 4, v, 'end')).join('') +
          line(x(k), 26, x(k), 191, 'guide') +
          path(train.map((e, i) => [x(i), y(e)]), 'blue') + path(dev.map((e, i) => [x(i), y(e)]), 'orange') +
          train.map((e, i) =>
            dot(x(i), y(e), 'arrow', 3.8) + `<rect class="d230-spot" x="${x(i) - 3.3}" y="${y(dev[i]) - 3.3}" width="6.6" height="6.6"/>` +
            text(x(i), 207, i + 1, 'middle', i === k ? 'strong' : '')).join('') +
          dot(x(k), y(dev[k]), 'halo', 8.5)
        ));
        say('epoch', '第 ' + epoch + ' 轮');
        say('rates', `训练 ${train[k]}%　验证 ${dev[k]}%　相差 ${compact(dev[k] - train[k])} 个百分点`);
        say('report', delta ? `验证误差比最低点高 ${delta} 个百分点。${k < dev.indexOf(best) ? '再往后看，方块还在往下降。' : '曲线在你选的这一轮之前已经转头向上。把竖线向左移。'}` :
          `这份文件符合规则。${log ? '两条曲线靠得很近，训练误差仍有 15%。若人几乎不会认错，可以先检查模型能否拟合训练集。' : '之后训练误差继续下降，验证误差却从 7% 回升到 11%。用这一轮的权重可以少错 4 个百分点。'}`);
      }
    };
  }


  // 07 · Reproduce evaluate.py's unweighted mean of per-batch accuracies.
  function batches() {
    const labels = times(65, i => [Number(i !== 31 && i !== 64), Number(i % 5 || i > 30 ? 1 : 0)]);
    const sizes = [64, 32, 5];
    const percent = v => (100 * v).toFixed(2) + '%';
    return {
      state: { size: 0, order: 0 },
      html: `<p>65 张验证图片，每张有 A、B 两个模型的预测。先让最后一张排到队首，再试每批只装 5 张。</p>
        ${options('order', ['原顺序', '最后一张移到最前'], '样本顺序')}
        ${options('size', sizes.map(s => '每批 ' + s + ' 张'), '批大小')}
        <div class="d230-caption">各批答对张数 / 批大小</div>
        <div data-view="groups" class="d230-groups"></div>
        <div data-view="rank" class="d230-rank"></div>${status}
        ${note('存档脚本的汇总方式为 np.mean([x[metric] for x in summ])。这里的每张图都保留自己的预测结果。')}`,
      update({ draw, say }, { size, order }) {
        const data = labels.slice();
        if (order) data.unshift(data.pop());
        const n = sizes[size];
        const blocks = times(Math.ceil(data.length / n), i => data.slice(i * n, (i + 1) * n));
        const count = (items, model) => sum(items.map(row => row[model]));
        const weighted = [0, 1].map(m => count(data, m) / data.length);
        const flat = [0, 1].map(m => mean(blocks.map(batch => count(batch, m) / batch.length)));
        const winner = a => Math.abs(a[0] - a[1]) < 1e-10 ? '并列' : a[0] > a[1] ? 'A' : 'B';
        draw('groups', ['A', 'B'].map((m, j) => `<div><b>${m}</b>${blocks.map(batch =>
          `<span class="${batch.length < n ? 'd230-alert' : ''}">${count(batch, j)}/${batch.length}</span>`).join('')}</div>`).join(''));
        draw('rank', `<b>汇总规则</b><b>模型 A</b><b>模型 B</b>` +
          [flat, weighted].map((rates, i) => `<span>${i ? '每图等权' : '每批等权'}</span>` +
            rates.map((v, j) => `<strong class="${v === Math.max(...rates) ? 'd230-win' : ''}">${percent(v)}</strong>`).join('')).join(''));
        const last = blocks[blocks.length - 1].length;
        say('report', `脚本选 ${winner(flat)}，逐张计票选 ${winner(weighted)}。${last === n ?
          '每批一样大，两种平均一致。此时再换顺序，两列总分都不变。' :
          '最后一批只有 1 张，却占脚本总分的 1/' + blocks.length + '。它的投票权是满批中单张图片的 ' + n + ' 倍。'}`);
      }
    };
  }

  // 08 · With fixed marginals the intersection ranges from 4 to 43.
  function overlap() {
    return {
      state: { both: 21, fix: 3 },
      html: `<p>1,000 张图中有 100 张判错。每格代表一张错图，点选你想修复的类别，改变同时符合两项的张数。</p>
        <div class="d230-options" role="group" aria-label="要修复的错误">
          ${flip('fix', 0, '大型猫科 · 43 张')}${flip('fix', 1, '模糊 · 61 张')}
        </div>
        <div class="d230-mosaic">
          <div class="d230-cells" data-view="grid" aria-hidden="true"></div>
          <div data-view="legend"></div>
        </div>
        ${slider('both', '两类重叠', 4, 43, 1)}
        <div class="d230-equation" data-view="ceiling"></div>${status}`,
      update({ draw, say }, { both, fix }) {
        const counts = [both - 4, 43 - both, 61 - both, both];
        const names = ['两者都不属', '只属大型猫科', '只有模糊', '两项都有'];
        const order = [1, 3, 2, 0];
        const covered = sum(counts.map((v, j) => fix & j ? v : 0));
        const marker = i => `<i class="d230-type${i} ${i & fix ? '' : 'd230-faint'}"></i>`;
        draw('grid', order.map(i => marker(i).repeat(counts[i])).join(''));
        draw('legend', order.map(i => `<div>${marker(i)}${names[i]} <b>${counts[i]}</b></div>`).join(''));
        say('both', both + ' 张');
        say('ceiling', `${fix === 3 ? '43 + 61 − ' + both + ' = ' : ''}${covered} 张可覆盖，剩余 ${100 - covered} 张`);
        say('report', `假如所有选中的错误都修好，又没引入新错，验证误差就从 10% 降到 ${((100 - covered) / 10).toFixed(1)}%。${fix === 3 ? '额外修复大型猫科的收益上限只有 ' + (43 - both) + ' 张，重叠越多，新增收益越小。' : '一张图只计一次，覆盖量是理想上限，实际改进仍需验证。'}`);
      }
    };
  }

  // 09 · Filter first, then rank. The comparison can deliberately have no winner.
  function budget() {
    const models = [['A', 80, 90], ['B', 95, 92], ['C', 1500, 95]];
    const times = [70, 80, 90, 95, 100, 1500];
    const accuracy = [90, 92, 95, 96];
    return {
      state: { rule: 0, speed: 4, quality: 1 },
      html: `<p>产品要先守住哪条底线？分数不达标的方案先出局，留下的方案再按另一个指标排名。</p>
        ${options('rule', ['限时，尽量准', '限准确率，尽量快'], '决策规则')}
        <div data-view="speed"><div class="d230-caption">每张图片最多等待</div>
          ${options('speed', times.map(t => t + ' ms'), '时延上限')}</div>
        <div data-view="quality"><div class="d230-caption">至少达到的准确率</div>
          ${options('quality', accuracy.map(t => t + '%'), '准确率下限')}</div>
        <div data-view="standings" class="d230-standings"></div>${status}`,
      update({ show, draw, say }, { rule, speed, quality }) {
        show('speed', !rule);
        show('quality', !!rule);
        const eligible = ([, ms, acc]) => rule ? acc >= accuracy[quality] : ms <= times[speed];
        const ranking = models.filter(eligible).sort((a, b) => rule ? a[1] - b[1] : b[2] - a[2]);
        const best = ranking[0];
        draw('standings', models.map(m => {
          const [name, ms, acc] = m;
          const state = m === best ? '选中' : eligible(m) ? '入围' : rule ? '未达标' : '超时';
          return `<div class="${m === best ? 'd230-best' : ''}"><b>${name}</b>
            <span>${ms} ms</span><strong>${acc}%</strong><span>${state}</span></div>`;
        }).join(''));
        const limit = rule ? '准确率至少 ' + accuracy[quality] + '%' : '用时不超过 ' + times[speed] + ' 毫秒';
        say('report', best ? `${ranking.length} 个方案满足“${limit}”。选 ${best[0]}，${rule ? '用时 ' + best[1] + ' 毫秒，在入围者中最快。超过准确率门槛的部分不额外加分。' : '准确率 ' + best[2] + '%，在入围者中最高。时延达标后，再快也不额外加分。'}` :
          `没有方案能做到“${limit}”。可以重新讨论门槛或寻找新候选，现有三项无法按规则交付。`);
      }
    };
  }

  // 10 · Cross-correlation (no kernel flip) just as in the companion editable code.
  function convolution() {
    const original = [[3, 0, 1, 2, 7, 4], [1, 5, 8, 9, 3, 1], [2, 7, 2, 5, 1, 3],
      [0, 1, 3, 1, 7, 8], [4, 2, 1, 6, 2, 8], [2, 4, 5, 2, 3, 9]];
    const images = [original, times(6, () => [10, 10, 10, 0, 0, 0]), times(6, () => [0, 0, 0, 10, 10, 10])];
    return {
      state: { image: 0, direction: 0, pixel: 15 },
      html: `<p>点输出格移动窗口。蓝色三格相加，减去橙色三格的和。窗口中另三格的权重都为 0。</p>
        ${options('image', ['讲义原图', '左亮右暗', '左暗右亮'], '输入图像')}
        ${options('direction', ['竖直边缘 · 左减右', '水平边缘 · 上减下'], '检测方向')}
        <div class="d230-convolution">
          <div><div class="d230-caption">6 × 6 输入</div><div class="d230-pixels" data-view="imageGrid"></div></div>
          <div><div class="d230-caption">4 × 4 输出 · 点选任一格</div>
            <div class="d230-responses">${htmlFor(16, i => pick('pixel', i, ''))}</div>
          </div>
        </div>
        <div data-view="sum" class="d230-equation"></div>${status}`,
      update({ host, draw, say }, { image, direction, pixel }) {
        const source = images[image], r = Math.floor(pixel / 4), c = pixel % 4;
        const strip = (i, j, offset) => times(3, k => direction ? source[i + offset][j + k] : source[i + k][j + offset]);
        const response = (i, j) => sum(strip(i, j, 0)) - sum(strip(i, j, 2));
        draw('imageGrid', source.map((row, i) => row.map((v, j) => {
          const inside = i >= r && i < r + 3 && j >= c && j < c + 3;
          const style = inside ? 'd230-coef' + (direction ? i - r : j - c) : '';
          return `<span class="${style}" style="--level:${v * 5}%">${v}</span>`;
        }).join('')).join(''));
        host.querySelectorAll('[data-pick="pixel"]').forEach((el, k) => {
          const i = Math.floor(k / 4), j = k % 4, n = response(i, j);
          el.textContent = n;
          el.setAttribute('aria-label', `第 ${i + 1} 行第 ${j + 1} 列，输出 ${n}`);
        });
        const a = strip(r, c, 0), b = strip(r, c, 2), v = response(r, c);
        say('sum', `(${a.join(' + ')}) − (${b.join(' + ')}) = ${v}`);
        const relation = v === 0 ? '两侧和相同，响应为零。' :
          (direction ? (v > 0 ? '上排' : '下排') : (v > 0 ? '左列' : '右列')) + '的亮度总和更大。';
        say('report', `窗口覆盖输入第 ${r + 1}–${r + 3} 行、第 ${c + 1}–${c + 3} 列。${relation}${image ?
          (direction ? '这张图每一行都一样，所以横向边缘检测器处处返回零。' : '切换左右明暗，观察穿越边界的两列如何变号。') :
          '换到左亮右暗，看看一个竖直边界为什么能点亮两列。'}`);
      }
    };
  }

  // 11 · Isolate the direct cell-state path; no trained language model is implied.
  function memory() {
    const words = ['which', 'already', 'ate', 'the', 'fish'];
    return {
      state: { noun: 0, keep: 0 },
      html: `<p>把主语的单复数记成 +1 或 −1。途中不写新值，每个词只乘一次遗忘门 f。点一个英文词，把这一步的 f 从 0.8 切到 1，或切回来。</p>
        ${options('noun', ['The cat · +1', 'The cats · −1'], '改变主语')}
        <div class="d230-words">${words.map((word, i) =>
          flip('keep', i, `<b lang="en">${word}</b><span data-view="gate${i}"></span><strong data-view="c${i}"></strong>`, `aria-label="${word} 完全保留旧记忆"`)).join('')}</div>
        <div class="d230-options">${action('open', '五步全部保留')}${action('reset', '恢复每步 0.8')}</div>
        <div class="d230-sentence" lang="en" data-view="sentence"></div>${status}
        ${note('只演示 LSTM 的旧记忆项。f = 1 为理想极限，正负号和填词规则是人为约定。')}`,
      act(name, s) { s.keep = name === 'open' ? 31 : 0; },
      update({ draw, say }, { noun, keep }) {
        let c = noun ? -1 : 1;
        const gates = words.map((_, i) => has(keep, i) ? 1 : .8);
        gates.forEach((v, i) => {
          c *= v;
          say('gate' + i, 'f = ' + v);
          say('c' + i, signed(c));
        });
        draw('sentence', `The ${noun ? 'cats' : 'cat'}, which already ate the fish, <strong>${c < 0 ? 'were' : 'was'}</strong> full.`);
        say('report', `剩余强度为 ${gates.join(' × ')} = ${compact(Math.abs(c) * 100, 3)}%。${Math.abs(c) < .5 ? '五步以后只剩不到一半。试着让其中两步完全保留。' : '已经保住至少一半。'}当前符号仍能区分单复数，幅度减弱会使它更容易被其他信息盖过。`);
      }
    };
  }

  // 12 · Show pruned alternatives for inspection, but do not let them win the search.
  function beam() {
    const next = [[['is', .45], ['visits', .4], ['left', .15]], [['September', .8], ['July', .2]]];
    const words = ['Jane', 'In'];
    return {
      state: { width: 0, jane: 55 },
      html: `<p>只看译文的前两个词。在第一步保留一个或两个开头，再把条件概率乘进去。虚线表示已经被剪去的路。</p>
        ${options('width', ['贪心 · B = 1', '保留两条 · B = 2'], '束宽')}
        <div data-view="tree" class="d230-tree"></div>
        ${slider('jane', '第一步写 Jane 的概率', 35, 85, 5)}
        ${status}${note('为便于核对，虚线分支仍显示第二步的假想分数。实际搜索不会再展开它。')}`,
      update({ draw, say }, { width, jane }) {
        const probs = [jane / 100, 1 - jane / 100];
        const allowed = i => width || i === (jane >= 50 ? 0 : 1);
        const paths = next.flatMap((items, i) => items.map(([w, p]) =>
          ({ i, w, p, score: probs[i] * p, label: words[i] + ' ' + w })));
        const sorted = paths.slice().sort((a, b) => b.score - a.score);
        const selected = sorted.filter(item => allowed(item.i)).slice(0, width + 1);
        const best = selected[0], exact = sorted[0];
        draw('tree', words.map((word, i) => `<div class="${allowed(i) ? '' : 'd230-cut'}">
          <b>${word}<span>${probs[i].toFixed(2)}</span><small>${allowed(i) ? '展开' : '剪去'}</small></b>
          <div>${paths.filter(item => item.i === i).map(item =>
            `<div class="${selected.includes(item) ? 'd230-path' : ''}"><span>${item.w}</span>
            <span>× ${item.p.toFixed(2)}</span><b>${item.score.toFixed(4)}${selected.includes(item) ? ' ✓' : ''}</b></div>`).join('')}</div>
          </div>`).join(''));
        say('jane', jane + '%');
        say('report', `${jane === 50 && !width ? '第一步同分，按顺序先保留 Jane。' : ''}搜索最高分是 ${best.label}，联合概率 ${best.score.toFixed(4)}。${best !== exact ?
          '若不剪枝，' + exact.label + ' 能得 ' + exact.score.toFixed(4) + '。把 B 调到 2 试试。' :
          '本次找到了全部五条路径中的最高分。' + (width ? '试着把第一步调到 55%，再只留一条。' : '两步内碰巧选对，不能保证下一次也对。')}`);
      }
    };
  }


  // 13 · The masked task contributes neither loss nor a direct gradient.
  function missing() {
    const names = ['行人', '汽车', '停车标志', '红绿灯'];
    return {
      state: { truth: 0, prob: 60 },
      html: `<p>标注员没有检查停车标志。试着把这一栏记作未知、没有或有，观察总损失和这一项对 logit 的导数。</p>
        ${options('truth', ['? 未核对', '0 没有', '1 有'], '停车标志标签')}
        <div class="d230-tasks" data-view="tasks"></div>
        ${slider('prob', '模型估计有停车标志的概率', 5, 95, 5)}
        <div class="d230-equation" data-view="loss"></div>${status}`,
      update({ draw, say }, { truth, prob }) {
        const labels = [1, 0, [null, 0, 1][truth], 1];
        const preds = [.9, .2, prob / 100, .7];
        const losses = labels.map((y, i) => y == null ? 0 : -Math.log(y ? preds[i] : 1 - preds[i]));
        const gradient = truth ? preds[2] - labels[2] : 0;
        draw('tasks', `<b>任务</b><b>标签</b><b>预测</b><b>损失</b>` + names.map((name, i) =>
          [name, labels[i] ?? '?', preds[i].toFixed(2), labels[i] == null ? '跳过' : losses[i].toFixed(3)].map(v =>
            `<span class="${i === 2 ? 'd230-lit' : ''}">${v}</span>`).join('')).join(''));
        say('prob', prob + '%');
        say('loss', `损失之和 ${sum(losses).toFixed(3)}　∂L/∂z₃ = ${signed(gradient)}`);
        say('report', truth === 0 ?
          '第三项缺失。移动滑块时，另外三项和总损失都不动。共享网络仍从其他任务得到学习信号。' :
          `这张图多出 ${losses[2].toFixed(3)} 的损失。按负梯度更新这个 logit 会${gradient > 0 ? '压低' : '抬高'}第三项的预测。假如标签未经核实，这个方向也没有依据。`);
      }
    };
  }

  // 14 · Two-mode GAN with equal priors. Each of the two sources supplies 100 draws.
  function gan() {
    const real = [80, 20];
    return {
      state: { amount: 20 },
      html: `<p>真样本和生成样本各有 100 张。判别器只看得到 A、B 类别。调节生成的 A 类张数，试着让两类的真假都无法区分。</p>
        <div class="d230-legend"><span>真实数据</span><span>生成数据</span></div>
        <div data-view="mix" class="d230-mixture"></div>
        ${slider('amount', '生成的 A 类张数', 0, 100, 5)}
        <div class="d230-options">${action('collapse', '只生成 A')}${action('match', '匹配真实比例')}${action('reset', '恢复原例')}</div>
        ${status}`,
      act(name, s) { s.amount = { collapse: 100, match: 80, reset: 20 }[name]; },
      update({ draw, say }, { amount }) {
        const fake = [amount, 100 - amount], pred = real.map((r, i) => r / (r + fake[i]));
        draw('mix', real.map((r, i) => `<div>
          <div class="d230-sides"><b>${i ? 'B' : 'A'} 类</b><span>${r} 张真 · ${fake[i]} 张生成</span></div>
          <div class="d230-fraction"><i style="width:${100 * pred[i]}%"></i></div>
          <div>D* = ${r} ÷ (${r} + ${fake[i]}) = ${pred[i].toFixed(3)}</div>
          </div>`).join(''));
        say('amount', amount + ' / 100');
        const decision = amount === 80 ? '两个类别内都正好一半来自真实数据。仅凭类别，最优判别器也只能给出 0.5。' :
          amount === 100 || amount === 0 ? `生成器完全忽略了 ${amount ? 'B' : 'A'} 类。见到这一类，判别器就能断定它来自真实数据。` :
          `${amount < 80 ? 'A' : 'B'} 类更可能来自真实数据。把生成的 A 类张数${amount < 80 ? '增大' : '减小'}，看两条比例线如何靠近一半。`;
        say('report', decision + ' 每条色带按该类内部的真假比例绘制。');
      }
    };
  }

  // 15 · Two linear models with identical full-image scores and different cues.
  function occlusion() {
    const names = ['船帆', '船身', '海面'];
    const weights = [[6, 3, 1], [1, 3, 6]];
    const regions = [
      '<rect x="124" y="16" width="160" height="100"/>',
      '<rect x="99" y="116" width="212" height="35"/>',
      '<rect x="0" y="151" width="410" height="51"/>'
    ];
    const scene = `<rect width="410" height="202" fill="#c6e8ed"/>
      <circle cx="337" cy="42" r="20" fill="#fff3ba"/>
      <path d="M206 22V130" stroke="#174258" stroke-width="4"/>
      <path d="M201 25L133 111H201Z" fill="#fcfaf1"/><path d="M211 38L276 111H211Z" fill="#e66f3d"/>
      <path d="M103 120H308L282 151H132Z" fill="#184b65"/>
      <path d="M117 129H297L291 136H124Z" fill="#fcfaf1"/>
      <rect x="0" y="151" width="410" height="51" fill="#146889"/>
      ${htmlFor(3, j => `<path d="M -32 ${156 + 18 * j} ${'q 18 10 36 0 t 36 0 '.repeat(7)}" fill="none" stroke="#7abec7" stroke-width="3"/>`)}`;
    return {
      state: { hidden: 0 },
      html: `<p>下面两套评分规则都认出一条帆船，满分 10。遮住一个或多个区域，比较各自掉了几分。</p>
        <div class="d230-scene" data-view="scene"></div>
        <div class="d230-options" role="group" aria-label="遮住区域">
          ${names.map((name, i) => flip('hidden', i, '遮住' + name)).join('')}${action('clear', '看完整图')}
        </div>
        <div class="d230-scores" data-view="scores"></div>${status}
        <details><summary>展开核对两套评分规则</summary>
          <div>每个区域可见记作 1，遮住记作 0。甲 = 6 × 船帆 + 3 × 船身 + 海面。乙 = 船帆 + 3 × 船身 + 6 × 海面。这里没有运行训练过的图像模型。</div>
        </details>`,
      act(_, s) { s.hidden = 0; },
      update({ draw, say }, { hidden }) {
        const occluded = names.filter((_, i) => has(hidden, i));
        const values = weights.map(row => sum(row.map((v, i) => has(hidden, i) ? 0 : v)));
        draw('scene', diagram(202, `海面上的帆船，${occluded.length ? '遮住了' + occluded.join('、') : '所有区域可见'}。`,
          scene + `<g fill="#889198" stroke="#636971">${regions.filter((_, i) => has(hidden, i)).join('')}</g>`));
        draw('scores', values.map((v, i) => `<div><b>模型${i ? '乙' : '甲'}</b>
          <div class="d230-meter"><i style="width:${v * 10}%"></i></div><b>${v} 分</b></div>`).join(''));
        say('report', hidden ? `遮住${occluded.join('、')}，甲下降 ${10 - values[0]} 分，乙下降 ${10 - values[1]} 分。${values[0] === values[1] ?
          '两者同分。试试单独盖住船帆或海面。' : '这能说明这次遮挡影响了分数。还可用一张只有海浪的图，检查背景是否足以触发较高分数。'}` :
          '完整图上都是 10 分。先猜哪一个更依赖海面，再试着遮住它。');
      }
    };
  }

  // 16 · Each bit assigns one synthetic record to the held-out set.
  function patients() {
    const groups = ['甲院', '甲院', '甲院', '乙院', '乙院', '乙院'];
    const ids = ['01', '02', '03', '04', '05', '06'];
    const scenarios = { byImage: 0b101010101010, byPatient: 0b000011000011, bySite: 0b111111000000 };
    return {
      state: { test: scenarios.byImage },
      html: `<p>同一行是同一个人的两张图。点单张卡片切换训练和测试归属，或换一种整组划分。目标是评估对新患者的表现。</p>
        <div class="d230-options">
          ${action('byImage', '逐图分')}${action('byPatient', '按患者分')}${action('bySite', '留出乙院')}
        </div>
        <div class="d230-records">
          <b>患者</b><b>图一</b><b>图二</b><b>跨集</b>
          ${ids.map((id, i) => `<span>${groups[i]} ${id}</span>` +
            htmlFor(2, j => flip('test', i * 2 + j, '', `aria-label="${groups[i]}患者 ${id} 第 ${j + 1} 张作测试"`)) +
            `<strong data-view="cross${i}"></strong>`).join('')}
        </div>
        <div class="d230-equation" data-view="counts"></div>${status}
        ${note('训练与测试以外，真实项目通常还需独立验证集。这个小练习只展示两边是否共享患者。')}`,
      act(name, s) { s.test = scenarios[name]; },
      update({ host, say }, { test }) {
        const counts = ids.map((_, i) => Number(has(test, i * 2)) + Number(has(test, i * 2 + 1)));
        host.querySelectorAll('[data-flip="test"]').forEach((el, i) => { el.textContent = has(test, i) ? '测试' : '训练'; });
        counts.forEach((v, i) => say('cross' + i, v === 1 ? '是' : '—'));
        const n = sum(counts), shared = counts.filter(v => v === 1).length;
        say('counts', `训练 ${12 - n} 张　测试 ${n} 张　跨集 ${shared} 人`);
        say('report', n === 0 || n === 12 ? '只剩一个分区，无法做独立测试。请把至少一位患者的两张图一起移到另一边。' :
          shared > 0 ? `${shared} 张测试图的主人在训练时已经出现过。检查标“是”的行，把该行两张图放在同一边。` :
          test === scenarios.bySite || test === 4095 - scenarios.bySite ?
            '训练、测试既不共享患者，也不共享医院。现在能问模型在另一家医院如何，但结果仍会受到人群构成影响。' :
            '测试患者均未参与训练。这检查了患者编号的重叠。再按医院留出一组，试着问一个更难的外部验证问题。');
      }
    };
  }

  // 17 · Exact two-point distribution of the score-function estimator.
  function baseline() {
    const x = n => 56 + (n + .75) * 132;
    return {
      state: { mode: 0, base: 0 },
      html: `<p>策略各以一半概率选择 A、B，分别获得 3 分和 1 分。两条线上的点表示抽到该动作后得到的梯度估计。让它们靠近，并留意期望。</p>
        ${options('mode', ['事先定同一基线', '事后各扣各的奖励'], '基线选择')}
        <div class="d230-plot" data-view="chart"></div>
        <div data-view="control">${slider('base', '两者共用的 b', 0, 4, .25)}</div>
        <div class="d230-equation" data-view="sample"></div>${status}`,
      update({ draw, say, show }, { mode, base }) {
        const b = mode ? [3, 1] : [base, base];
        const estimates = [(3 - b[0]) * .5, (1 - b[1]) * -.5];
        const expected = mean(estimates);
        const variance = mean(estimates.map(n => (n - expected) ** 2));
        show('control', !mode);
        say('base', base);
        draw('chart', diagram(148, `抽到 A 估计为 ${estimates[0]}，抽到 B 估计为 ${estimates[1]}，真实梯度 0.5。`,
          text(x(.5), 14, '真实梯度 0.5', 'middle', 'strong') +
          line(x(.5), 21, x(.5), 115, 'guide', 'stroke-dasharray="4 3"') +
          [-.5, 0, .5, 1, 1.5].map(t => text(x(t), 137, t)).join('') +
          estimates.map((v, i) => {
            const y = 44 + i * 52;
            return text(14, y + 4, i ? 'B' : 'A') + line(x(-.75), y, x(1.75), y) +
              line(x(0), y, x(v), y, i ? 'orange' : 'blue') + dot(x(v), y, i ? 'spot' : 'arrow', 6) +
              text(x(v), y - 11, v, 'middle', 'strong');
          }).join('')
        ));
        say('sample', `A = (3 − ${b[0]}) × 0.5　 B = (1 − ${b[1]}) × (−0.5)`);
        say('report', `期望 ${expected}，方差 ${compact(variance, 5)}。${mode ?
          '方差消失了，期望也从 0.5 掉到 0。这种按抽到的动作选基线的做法，把需要学习的信号一并扣掉了。' :
          base === 2 ? '两条路径都给出真实梯度。这是这个小例子恰好能做到的结果。' :
          '共用基线时，两项的改变量大小相等、方向相反。平均值始终不动，试着让两次估计靠到同一条虚线上。'}`);
      }
    };
  }


  // 18 · A draft stays in this tab. The download contains plain text only.
  function proposal() {
    const fields = [
      ['问题与意义', '在没见过的街区，加入卧室数能否改善房价预测？这会改变谁的决定？'],
      ['最难的一步', '若某些街区几乎只有大户型，如何辨认新特征的作用？'],
      ['数据与划分', '从哪里获得获准使用的房源？有多少条？如何让同一街区不跨分区？'],
      ['基线与改动', '只用面积的 ReLU 是起点。第二组只加哪个输入？哪些训练条件保持相同？'],
      ['文献与依据', '哪项研究给出了可复现的基线？你预计在哪个条件下看到不同结果？'],
      ['定量与定性证据', '对比各街区平均绝对误差。画哪张图，能看出改动在哪类房子上失效？']
    ];
    const key = 'kll.cs230.proposal.1';
    const answers = fields.map(() => '');
    let saved = false;
    try {
      const previous = JSON.parse(window.sessionStorage.getItem(key));
      if (Array.isArray(previous) && previous.length === fields.length && previous.every(v => typeof v === 'string')) {
        previous.forEach((v, i) => { answers[i] = v.slice(0, 4000); });
      }
      saved = true;
    } catch { /* The draft remains usable with storage blocked. */ }
    return {
      state: { part: 0 },
      html: `<p>从最有把握的一段写起。灰字接续第一讲的房价例子，也可以换成你自己的题目。每一格只检查是否填写。</p>
        <div class="d230-outline">${fields.map(([title], i) => pick('part', i,
          `<b data-view="mark${i}">${i + 1}</b> ${title}`)).join('')}</div>
        <label class="d230-draft"><strong data-view="topic"></strong>
          <textarea data-write="proposal" rows="5" maxlength="4000"></textarea>
        </label>
        <div class="d230-options">${action('next', '转到下一段')}
          ${action('export', '下载草稿 .txt')}</div>
        ${status}<div class="d230-note" data-view="save"></div>`,
      act(name, s) {
        if (name === 'next') { s.part = (s.part + 1) % fields.length; return; }
        if (name !== 'export') return;
        const plain = fields.map(([title], i) => `${i + 1}. ${title}\n${answers[i].trim()}`).join('\n\n');
        const address = URL.createObjectURL(new Blob([plain], {type:'text/plain;charset=utf-8'}));
        const link = document.createElement('a');
        link.href = address;
        link.download = 'CS230-proposal.txt';
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(address), 1500);
      },
      write(s, value) {
        answers[s.part] = value;
        try {
          if (answers.some(v => v.trim())) window.sessionStorage.setItem(key, JSON.stringify(answers));
          else window.sessionStorage.removeItem(key);
          saved = true;
        } catch { saved = false; }
      },
      update({ host, say }, { part }) {
        const input = host.querySelector('textarea');
        if (input.value !== answers[part]) input.value = answers[part];
        input.placeholder = fields[part][1];
        say('topic', (part + 1) + ' / 6　' + fields[part][0]);
        fields.forEach((_, i) => say('mark' + i, answers[i].trim() ? '✓' : i + 1));
        const count = answers.filter(v => v.trim()).length;
        say('report', `已写 ${count} / 6 段。${count === 6 ?
          '逐段读一遍，找出对照组、唯一改动和足以推翻假设的结果。' :
          '待补充的第一段是“' + fields[answers.findIndex(v => !v.trim())][0] + '”。'}`);
        say('save', saved ?
          '草稿保存在当前标签页的会话中。关闭前请下载，未填写的段落只保留标题。' :
          '浏览器无法暂存，请在离开本讲前下载草稿。');
      }
    };
  }

  const activities = { houses, broadcast, gradient, search, dropout, checkpoint, batches, overlap, budget,
    convolution, memory, beam, missing, gan, occlusion, patients, baseline, proposal };

  // These examples use values defined in the first paragraph. Keep the original
  // tables for printing and as a fallback if a control cannot be rendered.
  const tableExplorers = {
    'batch-stats'(root) {
      root.innerHTML = `
        <div class="d230-options" role="group" aria-label="同批的另一条输入">
          <span>1 和谁同批？</span>
          <button type="button" value="3" aria-pressed="true">3</button>
          <button type="button" value="-1" aria-pressed="false">−1</button>
          <button type="button" value="7" aria-pressed="false">7</button>
        </div>
        <label><input type="checkbox"> 推理时固定均值 2 和方差 1</label>
        <div data-numberline class="d230-stats"></div>
        <div role="status" aria-atomic="true"></div>`;
      let peer = 3;
      function update() {
        const frozen = root.querySelector('input').checked;
        const center = frozen ? 2 : (peer+1)/2;
        const sigma = frozen ? 1 : Math.abs(peer-1)/2;
        const z = (1-center)/sigma;
        const px = v=> 6 + (v+1)*11;
        for (const button of root.querySelectorAll('button')) {
          button.setAttribute('aria-pressed',String(Number(button.getAttribute('value'))===peer));
        }
        root.querySelector('[data-numberline]').innerHTML = `
          <span class="d230-bn-input" style="left:${px(1)}%">输入 1</span>
          <span class="d230-bn-peer" style="left:${px(peer)}%">同批 ${peer}</span>
          <span class="d230-bn-center" style="left:${px(center)}%">均值 ${center}</span>`;
        root.querySelector('[role=status]').textContent =
          `用${frozen ? '固定' : '本批'}统计量，(1 − ${center}) ÷ ${sigma} = ${signed(z)}。`+
          `乘 2 再减 1，得到 ${signed(2*z-1)}。`+
          (frozen?' 现在换同伴，第一条的输出会变吗？':peer===7?' 距离变成了 3 倍，标准差也变成了 3 倍。':'');
      }
      root.addEventListener('click',event=>{
        if(event.target.matches('button')) {
          peer = Number(event.target.value);
          update();
        }
      });
      root.querySelector('input').addEventListener('change', update);
      update();
    },
    cost(root) {
      root.innerHTML = `<label class="d230-range">一次高代价错误抵几次普通错误？<b></b>
        <input aria-label="高代价错误权重" type="range" min="1" max="10" value="1" step="0.5"></label>
        <div class="d230-options">
          <button type="button" value="1">原始误差</button>
          <button type="button" value="3.5">找交点</button>
          <button type="button" value="10">讲义的权重</button>
        </div>
        <div data-cost></div>
        <div role="status" aria-atomic="true"></div>`;
      const slider = root.querySelector('input');
      function update() {
        const weight = Number(slider.value);
        const denom = 980 + 20*weight, a = 22+8*weight, b = 50;
        root.querySelector('b').textContent = 'w = '+weight;
        root.querySelector('[data-cost]').innerHTML = [a,b].map((n,i)=>{
          const percentage = 100*n/denom;
          return `<div class="d230-cost-label"><strong>模型 ${i?'B':'A'}</strong>
            <span>${n} / ${denom} = ${percentage.toFixed(2)}%</span></div>
            <div class="d230-cost-bar"><i style="width:${percentage*10}%"></i></div>`;
        }).join('');
        root.querySelector('[role=status]').textContent = a===b ?
          '两边都是 50 分。分母相同，误差也相同。' :
          `模型 ${a<b?'A':'B'} 的加权误差更低。A 的 8 次高代价错误共计 ${8*weight} 分，B 一次也没有。`;
      }
      slider.addEventListener('input', update);
      root.addEventListener('click', event=>{
        if(event.target.matches('button')) {
          slider.value = event.target.value;
          update();
        }
      });
      update();
    },
    'case-mix'(root) {
      root.innerHTML = `
        <div class="d230-mix-key"><span>年轻组　95%</span><span>老年组　60%</span></div>
        <div class="d230-mix">
          ${['开发医院','外院'].map((name,i)=>`<div>
          <label class="d230-range">${name} · 年轻组占比<b></b>
            <input type="range" aria-label="${name}年轻组占比" min="0" max="100" step="10" value="${i?20:80}"></label>
          <div class="d230-mixture" aria-hidden="true"><i></i></div>
          <div data-rate></div></div>`).join('')}
        </div>
        <div class="d230-options">
          <button type="button" value="50">两组各占一半</button>
          <button type="button" value="80">恢复两院原始构成</button>
        </div>
        <div role="status" aria-atomic="true"></div>`;
      const sliders = [...root.querySelectorAll('input')];
      function update() {
        const rates = sliders.map(slider=>{
          const young = Number(slider.value)*2;
          const old = 200-young;
          const a = Math.round(young*.95), b = Math.round(old*.60);
          const rate = (a+b)/2;
          const panel = slider.parentElement.parentElement;
          panel.querySelector('b').textContent = slider.value+'%';
          panel.querySelector('i').style.width = slider.value+'%';
          panel.querySelector('[data-rate]').textContent = `(${a} + ${b}) / 200 = ${rate}%`;
          return rate;
        });
        const gap = Math.abs(rates[0]-rates[1]);
        root.querySelector('[role=status]').textContent = !gap ?
          `两院都得到 ${rates[0]}%。组内灵敏度相同，统一构成后，总体差异也消失了。` :
          `${rates[0]>rates[1]?'开发医院':'外院'}高出 ${gap} 个百分点。试着让两家医院的年轻组占比相同。`;
      }
      root.addEventListener('input',update);
      root.addEventListener('click',event=>{
        if(event.target.matches('button')) {
          sliders[0].value = event.target.value;
          sliders[1].value = String(100 - Number(event.target.value));
          update();
        }
      });
      update();
    }
  };

  function enhanceTables(content) {
    for(const table of content.querySelectorAll('[data-interactive-table]')) {
      const explore = tableExplorers[table.dataset.interactiveTable];
      if (!explore) continue;
      const intro = table.parentElement.querySelector('p');
      if(!intro) continue;
      const model = document.createElement('div');
      model.className = 'dl230 d230-inline';
      explore(model);
      intro.after(model);
      table.classList.add('d230-print-table');
    }
  }

  // The Fall 2026 course schedule and the 18 self-study chapters have different
  // numbering. Keep normal tables in the text, including when printing.
  function autumnCalendar(root, table) {
    const destinations = {
      '10/27 · 6': {'15': '/part-8'},
      '11/17 · 8': {'12': '/part-14'},
      '12/1 · 9': {'18': '/part-6'}
    };
    root.classList.add('d230-autumn');
    const heading = document.createElement('strong');
    heading.textContent = '月日 · 课次　/　面授与线上模块　/　站内讲次';
    root.append(heading);
    for (const [date, topic, modules, chapters] of table.rows) {
      const row = document.createElement('div');
      row.className = 'd230-school-day';
      const when = document.createElement('b');
      const what = document.createElement('span');
      const online = document.createElement('small');
      when.textContent = date;
      what.textContent = topic;
      online.textContent = modules === '无' ? '无课前模块' : modules;
      what.append(online);
      const routes = document.createElement('div');
      for (const id of chapters.split('、')) {
        const link = document.createElement('a');
        link.href = '#lesson-' + id + (destinations[date]?.[id] || '');
        link.textContent = id;
        link.setAttribute('aria-label', topic + '，本站第 ' + id + ' 讲');
        routes.append(link);
      }
      row.append(when, what, routes);
      root.append(row);
    }
  }

  function lossGrid(root, table) {
    const columns = table.columns.slice(1);
    const decay = table.rows.map(row => row[0]);
    const values = table.rows.map(row => row.slice(1).map(Number));
    const losses = values.flat();
    const low = Math.min(...losses), high = Math.max(...losses);
    root.innerHTML = `<div class="d230-chart-title"><strong>学习率 →</strong><span>底色越浓，验证损失越小</span></div>
      <div class="d230-search-grid" role="group" aria-label="按衰减行、学习率列查看验证损失"><b>衰减↓</b></div>
      <div class="d230-report" role="status" aria-atomic="true"></div>`;
    const grid = root.querySelector('.d230-search-grid');
    const buttons = [];
    function label(value) {
      const cell = document.createElement('b');
      cell.textContent = value;
      grid.append(cell);
    }
    function choose(i, j) {
      const selected = values[i][j];
      buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i * columns.length + j)));
      const info = `学习率 ${columns[j]}，权重衰减 ${decay[i]}。验证损失 ${selected.toFixed(2)}。`;
      const dx = (delta) => delta > 0 ? `增加 ${delta.toFixed(2)}` : `降低 ${Math.abs(delta).toFixed(2)}`;
      const changes = [];
      if (j) changes.push('学习率除以 10，损失' + dx(values[i][j - 1] - selected));
      if (i + 1 < values.length) changes.push('衰减除以 10，损失' + dx(values[i + 1][j] - selected));
      if (!changes.length) changes.push('两个量都已最小。试着把学习率放大十倍');
      if (selected === low) changes.unshift('这是表中最低值');
      root.querySelector('[role=status]').textContent = info + changes.join('。') + '。';
    }
    columns.forEach(label);
    values.forEach((row, i) => {
      label(decay[i]);
      row.forEach((loss, j) => {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.textContent = loss.toFixed(2);
        cell.setAttribute('aria-label', `学习率 ${columns[j]}，衰减 ${decay[i]}，损失 ${cell.textContent}`);
        cell.style.setProperty('--strength', (4 + 30 * Math.log(high / loss) / Math.log(high / low)) + '%');
        cell.addEventListener('click', () => choose(i, j));
        buttons.push(cell);
        grid.append(cell);
      });
    });
    choose(1, 2);
  }

  function selectionChance(root) {
    // At least 49 correct on 50 independent examples. Plot two limiting cases
    // of dependence *between* models, with identical marginal accuracy.
    const one = 0.85 ** 50 + 50 * 0.15 * 0.85 ** 49;
    const chance = k => -Math.expm1(k * Math.log1p(-one));
    const percent = p => (p * 100).toFixed(2) + '%';
    const X = k => 44 + 292 * (k - 1) / 499;
    const Y = p => 166 - 150 * p;
    const points = times(500, i => [+X(i + 1).toFixed(2), +Y(chance(i + 1)).toFixed(2)]);
    root.innerHTML = `<div class="d230-chart-title"><strong>至少一次达到 98% 的概率</strong><b data-chance></b></div>
      <div class="d230-chance-plot">${diagram(196, '横轴为候选模型数，纵轴为验证至少答对 49 张的概率。',
        [0, .25, .5, .75, 1].map(p => line(X(1), Y(p), X(500), Y(p)) + text(37, Y(p) + 4, p * 100 + '%', 'end')).join('') +
        [1,100,200,300,400,500].map(k => text(X(k), 187, k)).join('') +
        path(points,'blue') + line(X(1),Y(one),X(500),Y(one),'orange') +
        '<line class="d230-guide" stroke-dasharray="3 3" y2="166"/><circle class="d230-spot" r="5"/>', 354)}</div>
      <label class="d230-range">候选模型数 <b data-count></b>
        <input aria-label="候选模型数" type="range" min="1" max="500" step="1" value="100">
      </label>
      <div class="d230-options" role="group" aria-label="不同模型的预测之间的关系">
        <button type="button" value="independent">各模型独立</button>
        <button type="button" value="same">重复同一份预测</button>
      </div>
      <div role="status" class="d230-report" aria-atomic="true"></div>`;
    const input = root.querySelector('input');
    const cursor = root.querySelector('.d230-guide');
    const point = root.querySelector('circle');
    const controls = root.querySelectorAll('button');
    let identical = false;
    function draw() {
      const k = Number(input.value);
      const probability = identical ? one : chance(k);
      const x = X(k), y = Y(probability);
      root.querySelector('[data-count]').textContent = k;
      root.querySelector('[data-chance]').textContent = percent(probability);
      input.setAttribute('aria-valuetext', `${k} 个候选，过线概率 ${percent(probability)}`);
      controls.forEach(button => button.setAttribute('aria-pressed', String(identical === (button.value === 'same'))));
      root.querySelector('.d230-blue').style.opacity = identical ? '.18' : '1';
      root.querySelector('.d230-orange').style.opacity = identical ? '1' : '.18';
      cursor.setAttribute('x1',x); cursor.setAttribute('x2',x); cursor.setAttribute('y1',y);
      point.setAttribute('cx',x); point.setAttribute('cy',y);
      const why = k === 1 ? '只有一次机会，两种设置给出同一结果。' :
        identical ? '每张图上的对错都一样，候选再多也只相当于试了一次。' :
        '独立的候选越多，越容易至少挑出一个验证高分。每个模型的真实准确率仍设为 85%。';
      root.querySelector('[role=status]').textContent = `试 ${k} 个候选，至少一次答对 49 张或更多的概率为 ${percent(probability)}。` + why;
    }
    input.addEventListener('input',draw);
    controls.forEach(button => button.addEventListener('click', () => { identical = button.value === 'same'; draw(); }));
    draw();
  }

  function eventEvidence(root) {
    const sources = [
      ['助教课第 11 页', '12:15–15:15'],
      ['官网项目页', '08:30–11:30'],
      ['官网课表', '08:30–11:30']
    ];
    const responses = [
      '只有一页幻灯片。可以引述这页的时段，还不足以断言最终安排。去找公布活动要求的项目页。',
      '两份材料的日期相同，时间却相差数小时。它们都用加州当地时间，换时区解释不了。需要再查当季课表。',
      '项目页和课表相符。按两页公布的安排回答上午 8:30 至 11:30，并保留第 11 页存在冲突的说明。'
    ];
    root.innerHTML = `<div class="d230-chart-title"><strong>2026 年 12 月 9 日 · 加州时间</strong></div>
      <div class="d230-options" role="group" aria-label="加入下一份材料">
        <button type="button">只读幻灯片</button><button type="button">加读项目页</button><button type="button">再查课表</button>
      </div>
      <div class="d230-sources">${sources.map(([name,time]) => `<div><span>${name}</span><b>${time}</b></div>`).join('')}</div>
      <div class="d230-report" role="status" aria-atomic="true"></div>`;
    const rows = root.querySelectorAll('.d230-sources div');
    const tabs = root.querySelectorAll('button');
    function select(index) {
      rows.forEach((row, i) => { row.hidden = i > index; });
      tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(index === i)));
      root.querySelector('[role=status]').textContent = responses[index];
    }
    tabs.forEach((tab,i) => tab.addEventListener('click', () => select(i)));
    select(0);
  }

  function autumnStudies(content, lesson) {
    const models = {calendar:autumnCalendar, tuning:lossGrid, selection:selectionChance, evidence:eventEvidence};
    lesson.sections.forEach(({study230, table}, i) => {
      if (!Object.hasOwn(models, study230)) return;
      const section = content.querySelector(`[data-part="part-${i + 1}"] .lesson-section`);
      const intro = section?.querySelector('p');
      if (!intro) return;
      const block = document.createElement('div');
      block.className = 'dl230 d230-inline';
      block.dataset.study230 = study230;
      models[study230](block, table);
      if (table) {
        const source = section.querySelector('.section-table');
        source.classList.add('d230-print-table');
        if (study230 === 'calendar') { source.before(block); return; }
      }
      intro.after(block);
    });
  }

  function mount(host, lesson) {
    autumnStudies(host.closest('.lesson-content'), lesson);
    enhanceTables(host.closest('.lesson-content'));
    const create = activities[lesson.activity.kind];
    if (!create) return;
    const lab = create(), s = lab.state;
    host.innerHTML = `<div class="dl230">${lab.html}</div>`;
    const view = name => host.querySelector(`[data-view="${name}"]`);
    const helpers = {
      host, view,
      // Diagram markup comes only from fixed labels and numeric model values.
      draw(name, html) { view(name).innerHTML = html; },
      say(name, message) {
        const el = view(name);
        if (el.textContent !== String(message)) el.textContent = String(message);
      },
      show(name, visible) { view(name).hidden = !visible; }
    };
    function refresh() {
      host.querySelectorAll('[data-pick], [data-flip]').forEach(el => {
        const { pick, flip, val } = el.dataset;
        const pressed = pick ? s[pick] === Number(val) : has(s[flip], Number(val));
        el.setAttribute('aria-pressed', String(pressed));
      });
      host.querySelectorAll('[data-slider]').forEach(el => {
        el.value = String(s[el.dataset.slider]);
      });
      lab.update(helpers, s);
    }
    function click(event) {
      const el = event.target.closest('button');
      if (!el || !host.contains(el)) return;
      const { pick, flip, val, do: name } = el.dataset;
      if (pick) s[pick] = Number(val);
      else if (flip) s[flip] ^= 1 << Number(val);
      else if (name) lab.act(name, s);
      else return;
      refresh();
    }
    function input(event) {
      const el = event.target;
      if (el.dataset.slider) s[el.dataset.slider] = Number(el.value);
      else if (el.dataset.write) lab.write(s, el.value);
      else return;
      refresh();
    }
    host.addEventListener('click', click);
    host.addEventListener('input', input);
    refresh();
    return () => {
      host.removeEventListener('click', click);
      host.removeEventListener('input', input);
    };
  }

  window.COURSE_STUDIO = { mount };
})();
