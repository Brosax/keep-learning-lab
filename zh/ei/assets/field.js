/* Six classroom simulations. All inputs are local, all sample data are fictional. */
(() => {
  'use strict';
  const lesson = document.querySelector('[data-ei-case]');
  if (!lesson) return;
  const bench = lesson.querySelector('[data-workbench]');
  const $ = sel => bench.querySelector(sel);
  const show = (sel, text) => { $(sel).textContent = text; };
  const button = (sel, run) => $(sel).addEventListener('click', run);
  const dec = val => (Math.round(val * 10) / 10).toFixed(1);
  const int = n => n.toLocaleString('zh-CN');

  // M14 • A physical room and its virtual copy advance separately between sensor readings.
  function twin() {
    bench.innerHTML = `
      <div class="ei-twin">
        <div>
          <strong>教室 · 现场</strong>
          <span class="ei-temperature" id="physical"></span>
          <div class="ei-strip" aria-hidden="true"><i></i></div>
          <label><span>室外气温</span><output id="outside-now"></output>
            <input id="outside" type="range" min="0" max="36" step="1" value="12" aria-label="现场室外气温，摄氏度">
          </label>
        </div>
        <div>
          <strong>教室 · 模型</strong>
          <span class="ei-temperature" id="virtual"></span>
          <div class="ei-strip" aria-hidden="true"><i></i></div>
          <p>上次读到的室外气温</p><span id="last-read"></span>
        </div>
      </div>
      <p class="aside">温度条以 0 至 40 °C 为量程。拖动室外气温只改变现场，回读才会更新模型的输入。</p>
      <div class="ei-actions" role="group" aria-label="选择下一步开窗方案">
        <button type="button" id="shut">关窗 <span></span></button>
        <button type="button" id="open">开窗 <span></span></button>
      </div>
      <p class="aside">两项均为模型预测的 10 分钟后室温。简化热交换模型假设每步缩小室内外温差，关窗缩小 5%，开窗缩小 25%。</p>
      <div class="ei-actions">
        <button type="button" class="ei-primary" id="advance">执行并推进 10 分钟</button>
        <button type="button" id="readback">回读现场</button>
        <button type="button" id="restart">重置</button>
      </div>
      <p class="ei-feedback" role="status"></p>
      <div class="ei-log" hidden>
        <p class="aside">最近四步 · 回读前的对照记录</p>
        <table><thead><tr><th>时间</th><th>窗</th><th>模型</th><th>现场</th><th>绝对误差</th></tr></thead>
          <tbody></tbody></table>
      </div>`;
    const input = $('#outside');
    const original = { physical: 24, virtual: 24, outside: 12, minute: 0, open: true };
    const s = { ...original };
    const next = (inside, outside, open) => inside + (outside - inside) * (open ? .25 : .05);
    const temp = x => dec(x) + ' °C';
    function paint(msg) {
      show('#physical', temp(s.physical));
      show('#virtual', temp(s.virtual));
      show('#last-read', temp(s.outside));
      show('#outside-now', temp(Number(input.value)));
      $('#physical + .ei-strip i').style.width = s.physical * 2.5 + '%';
      $('#virtual + .ei-strip i').style.width = s.virtual * 2.5 + '%';
      for (const id of ['#shut', '#open']) {
        const open = id === '#open';
        show(id + ' span', '→ ' + temp(next(s.virtual, s.outside, open)));
        $(id).setAttribute('aria-pressed', String(s.open === open));
      }
      show('.ei-feedback', '第 ' + s.minute + ' 分钟。' + msg);
    }
    function reset() {
      Object.assign(s, original);
      input.value = s.outside;
      $('tbody').replaceChildren();
      $('.ei-log').hidden = true;
      paint('两边的初始读数一致。先试一次开窗，下一步再把室外气温调低。');
    }
    input.addEventListener('input', () => paint(Number(input.value) === s.outside ?
      '室外气温与模型输入一致。看一下两边的室温是否也相等。' :
      '室外气温已经改变，模型尚未取得新读数。先执行一步，把差异记进表里。'));
    for (const id of ['#shut', '#open']) {
      button(id, () => {
        s.open = id === '#open';
        paint('计划' + (s.open ? '开窗' : '关窗') + '。预测只用模型保存的室内外温度，尚未改变现场。');
      });
    }
    button('#advance', () => {
      s.minute += 10;
      s.physical = next(s.physical, Number(input.value), s.open);
      s.virtual = next(s.virtual, s.outside, s.open);
      const gap = Math.abs(s.physical - s.virtual);
      $('.ei-log').hidden = false;
      const row = $('tbody').insertRow(0);
      [s.minute + ' 分', s.open ? '开' : '关', temp(s.virtual), temp(s.physical), temp(gap)].forEach(value => {
        row.insertCell().textContent = value;
      });
      if ($('tbody').rows.length > 4) $('tbody').lastElementChild.remove();
      paint('预测 ' + temp(s.virtual) + '，实测 ' + temp(s.physical) + '。' +
        (gap < .05 ? '两者相差不到 0.05 °C。改变室外条件再试一次。' :
          '误差约 ' + temp(gap) + '。试试回读，再让相同模型预测下一步。'));
    });
    button('#readback', () => {
      s.virtual = s.physical;
      s.outside = Number(input.value);
      paint('模型已同步室内外两项读数。现场的温度没有变化，表里保留了之前的预测。');
    });
    button('#restart', reset);
    reset();
  }

  // M21 • All providers advertise the same service name. The registry returns them in A–B–C order.
  function registry() {
    const devices = [
      { id: 'A', place: '阅览室', unit: '°C', value: 24, online: true },
      { id: 'B', place: '阅览室', unit: '°F', value: 75.2, online: false },
      { id: 'C', place: '走廊', unit: '°C', value: 19, online: true }
    ];
    bench.innerHTML = `
      <p class="aside">三个提供者都登记为 Temperature。这里的注册表按 A、B、C 的顺序返回首个可用匹配。</p>
      <div class="ei-directory">${devices.map(d => `
        <div id="entry-${d.id}">
          <span><b>${d.id}</b> · ${d.place}</span>
          <strong>${d.value} ${d.unit}</strong>
          <button type="button"></button>
        </div>`).join('')}</div>
      <p class="aside">显示屏的查询条件</p>
      <div class="ei-actions" role="group" aria-label="温度服务筛选规则">
        <button type="button" data-query="name">只按名字</button>
        <button type="button" data-query="strict">阅览室 + 摄氏度</button>
        <button type="button" data-query="convert">阅览室 + 允许换算</button>
      </div>
      <div class="ei-device" role="status" aria-atomic="true">
        <div><small>阅览室显示屏</small><span class="ei-temperature"></span></div>
        <p></p>
      </div>`;
    let mode = 'name';
    function render() {
      const match = devices.find(d => d.online && (mode === 'name' ||
        (d.place === '阅览室' && (mode === 'convert' || d.unit === '°C'))));
      devices.forEach(d => {
        const entry = $('#entry-' + d.id);
        entry.classList.toggle('is-chosen', d === match);
        entry.classList.toggle('is-offline', !d.online);
        entry.querySelector('button').textContent = d.online ? '让 ' + d.id + ' 离线' : '接入 ' + d.id;
        entry.querySelector('strong').textContent = d.online ? d.value + ' ' + d.unit : '离线';
      });
      bench.querySelectorAll('[data-query]').forEach(b => {
        b.setAttribute('aria-pressed', String(b.dataset.query === mode));
      });
      let result = '缺测', explanation;
      if (!match) {
        explanation = devices.some(d => d.online && d.place === '阅览室') ?
          '地点合适的设备只提供华氏温度，被单位条件排除了。可以显式加入换算。' :
          '没有合适的在线提供者。显示缺测可以避免把过期读数当作实时读数。';
      } else {
        const convert = mode === 'convert' && match.unit === '°F';
        const value = convert ? (match.value - 32) * 5 / 9 : match.value;
        result = dec(value) + ' °C';
        if (match.id === 'C') explanation = '取到了 C。数值看起来很合理，测的却是走廊。能从服务名发现这个错误吗？';
        else if (convert) explanation = '取到了 B。适配器使用 (75.2 − 32) × 5 ÷ 9，把华氏值换成了原本需要的摄氏值。';
        else if (match.id === 'B') explanation = '取到了 B。只按名字时，屏幕把 75.2 °F 直接标成了摄氏度。试着要求正确的地点和单位。';
        else explanation = '取到了 A，地点和单位都符合预期。让 A 离线，看看下一项会是谁。';
      }
      show('.ei-device .ei-temperature', result);
      show('.ei-device p', explanation);
    }
    devices.forEach(d => button('#entry-' + d.id + ' button', () => { d.online = !d.online; render(); }));
    bench.querySelectorAll('[data-query]').forEach(b => b.addEventListener('click', () => {
      mode = b.dataset.query;
      render();
    }));
    render();
  }


  // M25 • Samples occur at 0, T, 2T, … before the gateway returns at 7,200 s.
  function bufferBudget() {
    bench.innerHTML = `
      <div class="ei-budget">
        <label><span>运行时预留</span><output id="reserve-value"></output>
          <input type="range" min="1" max="7" value="2" id="reserve" aria-label="预留空间，KiB">
        </label>
        <label><span>每条记录</span><output id="bytes-value"></output>
          <input type="range" min="8" max="128" step="8" value="32" id="bytes" aria-label="记录长度，字节">
        </label>
        <label><span>采样周期</span><output id="period-value"></output>
          <input type="range" min="5" max="120" step="5" value="30" id="period" aria-label="采样周期，秒">
        </label>
      </div>
      <div class="ei-memory">
        <div class="ei-memory-cap"><strong>SRAM</strong><span>8 KiB · 8,192 B</span></div>
        <div class="ei-memory-map" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="ei-memory-key"><span></span><span></span><span></span></div>
      </div>
      <p class="ei-feedback" role="status"></p>
      <p class="aside" id="capacity"></p>
      <p class="aside">规格表的 8 KB 按 8 × 1024 B 计算。断网瞬间记第一条，恰好在两小时整恢复通信，此刻的样本直接发送。只计缓存，未计补发时间。预留空间与记录大小均为示例。</p>`;
    function render() {
      const reserve = Number($('#reserve').value) * 1024;
      const bytes = Number($('#bytes').value);
      const period = Number($('#period').value);
      const count = Math.ceil(7200 / period);
      const capacity = Math.floor((8192 - reserve) / bytes);
      const used = Math.min(capacity, count) * bytes;
      const available = 8192 - used - reserve;
      show('#reserve-value', reserve / 1024 + ' KiB');
      show('#bytes-value', bytes + ' B');
      show('#period-value', period + ' s');
      [reserve, used, available].forEach((value, i) => {
        $('.ei-memory-map').children[i].style.width = value / 8192 * 100 + '%';
        $('.ei-memory-key').children[i].textContent = ['预留 ', '记录 ', '空闲 '][i] + int(value) + ' B';
      });
      const full = count > capacity;
      const seconds = capacity * period;
      const failure = Math.floor(seconds / 60) + ' 分 ' + seconds % 60 + ' 秒';
      const minimum = Math.ceil(7200 / capacity);
      $('.ei-feedback').classList.toggle('is-caution', full);
      const advice = full ?
        '到第 ' + failure + ' 就没有新位置了，最后有 ' + (count - capacity) + ' 条无处存放。' +
          (minimum > 120 ? '即使 120 秒才采一次也放不下。试着缩短记录。' :
            '保持记录长度不变，采样周期至少要 ' + minimum + ' 秒。') :
        '两小时都能留下。' + (count === capacity ? '恰好用完最后一个完整记录位。' :
          '还可以写入 ' + (capacity - count) + ' 条完整记录。');
      show('.ei-feedback', '预计采样 ' + int(count) + ' 次，缓冲区能容纳 ' + int(capacity) + ' 条。' + advice);
      show('#capacity', '容量取 (' + int(8192) + ' − ' + int(reserve) + ') ÷ ' + bytes +
        ' 的整数部分。样本数取 7,200 ÷ ' + period + ' 的向上整数。');
    }
    bench.addEventListener('input', render);
    render();
  }

  // M33 • A fictional day's upload. The decision to turn on a light is always local.
  function privacy() {
    const fields = [
      ['reader', '读者编号', 'R-218'], ['seat', '座位号', 'B07'],
      ['time', '精确时间', '10:14:32'], ['pressure', '入座时压力', '412 N']
    ];
    bench.innerHTML = `
      <div class="ei-privacy">
        <fieldset>
          <legend>逐次上传的字段</legend>
          ${fields.map(([id, name]) => `<label><input id="send-${id}" type="checkbox" checked>${name}</label>`).join('')}
          <label><input id="daily" type="checkbox">每日另送总次数</label>
        </fieldset>
        <div class="ei-preview">
          <small>管理端收到的内容</small>
          <div id="events"></div>
          <p id="aggregate"></p>
        </div>
      </div>
      <p class="aside">模拟一间阅览室一天 42 次入座。只要保留任一逐次字段，每次入座就发送一条记录，假设都能送达。全关时仅在本地检测入座。日报使用本地计数器。</p>
      <div class="ei-results" role="status">
        <p>现场照明 <b>入座即亮</b></p>
        <p>管理端日统计 <b id="report"></b></p>
        <p class="ei-feedback"></p>
      </div>`;
    function render() {
      const selected = fields.filter(([id]) => $('#send-' + id).checked);
      const daily = $('#daily').checked;
      const events = selected.length > 0;
      const personal = $('#send-reader').checked;
      show('#events', events ? '逐次记录共 42 条，例\n' + selected.map(([, k, v]) => k + '  ' + v).join('\n') :
        '没有逐次记录');
      show('#aggregate', daily ? '当日汇总 · 42 次入座' : '未发送日报');
      show('#report', daily ? '读日报得 42 次' : events ? '按记录数得 42 次' : '未知');
      let msg;
      if (daily && !events) msg = '两个目标都能实现。管理端每天只收到一个总数。它可以比较使用次数，无法据此区分一天有多少位不同的读者。';
      else if (!events) msg = '没有上传，照明仍可工作。但管理端连一天的总次数也看不到。试试只发送日报。';
      else if (personal) msg = '照明用到的是当下有没有人，计数也用不到读者编号。先去掉能直接关联个人的字段。';
      else if (daily) msg = '管理端已经有了日报。再去掉逐次字段，测试两个目标是否依然达成。';
      else msg = '即使去掉编号，逐次上报的时刻仍可能泄露活动节奏。能让本地先数完再发吗？';
      show('.ei-feedback', msg);
    }
    bench.addEventListener('change', render);
    render();
  }

  // M34 • This miniature classroom standard only deals with basic switching and optional dimming.
  function conformity() {
    bench.innerHTML = `
      <div class="ei-pair">
        <label>发送端
          <select id="panel" aria-label="选择控制器">
            <option value="basic">控制器 A</option><option value="full" selected>控制器 B</option>
          </select>
        </label>
        <div class="ei-standard"><b>照明练习规范 1.0</b><span>双方均声明支持</span></div>
        <label>接收端
          <select id="lamp" aria-label="选择灯具">
            <option value="basic">灯具甲</option><option value="full">灯具乙</option>
          </select>
        </label>
      </div>
      <details class="ei-declaration">
        <summary>查看两端的功能声明</summary>
        <table>
          <thead><tr><th>功能</th><th>控制器</th><th>灯具</th></tr></thead>
          <tbody><tr><th>开关 · 必选</th><td>支持</td><td>支持</td></tr>
          <tr><th>调光 · 可选</th><td id="tx"></td><td id="rx"></td></tr></tbody>
        </table>
      </details>
      <div class="ei-bench-light">
        <svg viewBox="0 0 124 118" aria-hidden="true" focusable="false">
          <path d="M62 0v30" fill="none" stroke="currentColor" stroke-width="2"/>
          <path id="cone" fill="#ecb34e" d="M30 56l-25 55h114L94 56z"/>
          <circle id="bulb" cx="62" cy="58" r="13"/>
          <path d="M30 58l16-30h32l16 30z" fill="var(--accent)"/>
          <path d="M6 111h112" fill="none" stroke="currentColor" stroke-width="2"/>
        </svg>
        <div>
          <div class="ei-actions" role="group" aria-label="选择验收行为">
            <button type="button" id="on">开灯</button>
            <button type="button" id="dim">调至 30%</button>
            <button type="button" id="off">关灯</button>
          </div>
          <p class="ei-feedback" role="status"></p>
        </div>
      </div>
      <p class="aside">这是课堂约定的简化规范，仅在两端都支持某项功能时模拟执行成功。每次更换设备从关灯开始。实际验收还要观察设备能否按声明工作。</p>`;
    let level;
    const full = id => $(id).value === 'full';
    function paint(msg) {
      $('#cone').setAttribute('fill-opacity', String(level / 115));
      $('#bulb').setAttribute('fill', level ? '#eeb849' : 'var(--muted)');
      show('.ei-feedback', '当前亮度 ' + level + '%。' + msg);
    }
    function pair() {
      level = 0;
      show('#tx', full('#panel') ? '支持' : '未实现');
      show('#rx', full('#lamp') ? '支持' : '未实现');
      paint('已配对。先试开关，再试调光。');
    }
    function test(request) {
      if (request === 30 && !full('#panel')) {
        paint('未通过。控制器只能发开关命令，调光消息没有发出。' + (full('#lamp') ? '' : '这盏灯也没有调光能力。'));
      } else if (request === 30 && !full('#lamp')) {
        paint('未通过。控制器发出了调光消息，灯具却只能处理开关，亮度保持原值。');
      } else {
        level = request;
        paint(request === 30 ? '调光通过。双方都实现了这一可选功能。' : '开关通过。这是两端共同支持的必选功能。');
      }
    }
    bench.addEventListener('change', pair);
    button('#on', () => test(100));
    button('#dim', () => test(30));
    button('#off', () => test(0));
    pair();
  }


  // M36 • One weather station and four soil nodes. Each starts at minute 0.
  function vineyard() {
    const intervals = [2, 5, 10, 15, 20, 30, 60];
    function options(initial) {
      return intervals.map(t => `<option value="${t}"${initial === t ? ' selected' : ''}>${t} 分钟</option>`).join('');
    }
    bench.innerHTML = `
      <div class="ei-timings">
        <label>气象站每隔<select id="weather" aria-label="气象站采样周期">${options(30)}</select></label>
        <label>土壤节点每隔<select id="soil" aria-label="土壤节点采样周期">${options(15)}</select></label>
      </div>
      <label><span>移动十分钟的雨带</span><output id="rain-time"></output>
        <input id="rain" type="range" min="0" max="50" value="17" step="1" aria-label="降雨开始时刻，分钟">
      </label>
      <div class="ei-timeline" aria-hidden="true">
        <div class="ei-time-labels"><span>0</span><span>15</span><span>30</span><span>45</span><span>60 分</span></div>
        <div class="ei-line rain"><i></i></div>
        <p>气象站 · 瞬时降雨</p><div class="ei-line weather"></div>
        <p>四个土壤节点 · 每个节点的采样时刻</p><div class="ei-line soil"></div>
      </div>
      <p class="aside">横轴是一小时。条带标出降雨时段，圆点代表采样。降雨期间的气象采样用菱形表示。每个周期从 0 分开始，取起点、舍终点。</p>
      <div role="status" class="ei-results">
        <p class="ei-feedback"></p>
        <p id="packets"></p><p id="duty"></p>
      </div>
      <p class="aside">假设每次唤醒持续 2 秒，采一次、发一包。只计五个节点的原始上报，未计中继、重发和网关。试着让气象站捕捉短雨，同时放慢土壤节点的节奏。</p>`;
    function render() {
      const start = Number($('#rain').value);
      const weather = Number($('#weather').value);
      const soil = Number($('#soil').value);
      show('#rain-time', start + '–' + (start + 10) + ' 分');
      $('.rain i').style.left = start / 60 * 100 + '%';
      const hits = [];
      for (const [id, interval] of [['weather', weather], ['soil', soil]]) {
        const track = $('.ei-line.' + id);
        track.replaceChildren();
        for (let minute = 0; minute < 60; minute += interval) {
          const dot = document.createElement('i');
          dot.style.left = minute / 60 * 100 + '%';
          if (id === 'weather' && minute >= start && minute < start + 10) {
            hits.push(minute);
            dot.className = 'is-wet';
          }
          track.appendChild(dot);
        }
      }
      show('.ei-feedback', hits.length ?
        '气象站在第 ' + hits.join('、') + ' 分钟采到了雨，共 ' + hits.length + ' 个点。' +
          (weather > 10 ? '若降雨换个时段就可能错过。' : '在这个理想模型里，周期不超过 10 分钟就能保证至少采到一次。') :
        '气象站错过了整场雨。即使土壤节点在这十分钟醒来，也没有直接测量降雨。试试缩短气象站的周期。');
      const packets = 1440 / weather + 4 * (1440 / soil);
      show('#packets', '每天发送 ' + int(packets) + ' 包，气象站 ' + 1440 / weather +
        ' 包，加上 4 个土壤节点各 ' + 1440 / soil + ' 包。');
      const duty = t => (100 * 2 / (t * 60)).toFixed(3) + '%';
      show('#duty', '气象站占空比 ' + duty(weather) + '，每个土壤节点 ' + duty(soil) + '。');
    }
    bench.addEventListener('input', render);
    render();
  }

  const exercises = { 14: twin, 21: registry, 25: bufferBudget, 33: privacy, 34: conformity, 36: vineyard };
  const init = exercises[lesson.dataset.eiCase];
  if (init) init();
})();
