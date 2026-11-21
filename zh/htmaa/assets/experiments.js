/* HTMAA companion experiments. All values are for teaching examples. */
(() => {
  'use strict';

  const visuals = window.COURSE_VISUALS ||= {};
  const code = window.COURSE_CODE ||= {};
  const text = (x, y, value, style = 'v-small') =>
    `<text x="${x}" y="${y}" class="${style}">${value}</text>`;
  const line = (x1, y1, x2, y2, style = 'v-axis') =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${style}"/>`;
  const rect = (x, y, width, height, style) =>
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" class="${style}" rx="2"/>`;
  const circle = (x, y, radius) =>
    `<circle cx="${x}" cy="${y}" r="${radius}" class="v-dot"/>`;

  visuals['htmaa-01'] = {
    title: '拉宽面板，四角孔如何跟着移动？',
    param: '面板宽度 W（mm）',
    min: 48, max: 112, step: 4, value: 80,
    steps: ['确定长方形轮廓', '用同一个边距约束四个孔', '推导加工图上的孔中心距'],
    render(step, width) {
      const height = 44, margin = 6, scale = 4.5;
      const left = 45, top = 62;
      const w = width * scale, h = height * scale, m = margin * scale;
      const right = left + w, bottom = top + h;
      let svg = text(45, 34, '面板俯视图', 'v-title') +
        rect(left, top, w, h, 'v-node') +
        text(left, 296, `面板 ${width} × ${height} mm`);
      if (step >= 1) {
        for (const x of [left + m, right - m]) {
          for (const y of [top + m, bottom - m]) svg += circle(x, y, 6);
        }
        svg += text(590, 112, `边到孔中心 ${margin} mm`);
      }
      if (step === 2) {
        svg += line(left + m, top + m, right - m, top + m, 'v-yellow') +
          line(right - m, top + m, right - m, bottom - m, 'v-yellow') +
          text(590, 155, `横向孔距 ${width - 2 * margin} mm`) +
          text(590, 184, `纵向孔距 ${height - 2 * margin} mm`);
      }
      return {
        svg,
        formula: ['H = 44 mm', 'e = 6 mm', '横向孔距 = W − 2e，纵向孔距 = H − 2e'][step],
        body: [
          '先改变外轮廓的宽度。固定高度 44 mm，便于看出哪些尺寸跟随宽度。',
          '四个孔中心各距相邻两条边 6 mm。往右拉宽时，左列的位置不动，右列随右边移动。',
          '先猜一猜：面板加宽 12 mm，横向孔距会增加多少？拖动滑块后，比较两次读数。'
        ][step],
        result: step < 2 ? `宽 ${width} mm · 高 ${height} mm` :
          `横向孔距 ${width - 2 * margin} mm · 纵向孔距 ${height - 2 * margin} mm`,
        metrics: {columnPitch: width - 2 * margin, rowPitch: height - 2 * margin},
        note: '图中圆点表示孔中心。实际加工还需独立标注孔径和公差。'
      };
    }
  };

  visuals['htmaa-02'] = {
    title: '同一条刀路，为什么槽变宽、凸榫变窄？',
    param: '实测切缝 k（mm）',
    min: 0, max: 0.4, step: 0.02, value: 0.2,
    steps: ['读 CAD 上的名义尺寸', '沿刀路中心移除材料', '比较切后间隙'],
    render(step, kerf) {
      const slot = 3, tab = 3.3, scale = 96, center = 467;
      const actualSlot = slot + kerf, actualTab = tab - kerf;
      const clearance = Number((actualSlot - actualTab).toFixed(2));
      const drawSlot = (step ? actualSlot : slot) * scale;
      const drawTab = (step ? actualTab : tab) * scale;
      let svg = text(44, 34, '截面示意 · 刀路尺寸采用同一个比例尺', 'v-title') +
        text(44, 104, '槽') + text(44, 206, '凸榫') +
        rect(center - drawSlot / 2 - 105, 82, 105, 52, 'v-node') +
        rect(center + drawSlot / 2, 82, 105, 52, 'v-node') +
        rect(center - drawTab / 2, 184, drawTab, 52, 'v-fill-teal');
      for (const offset of [-1, 1]) {
        svg += line(center + offset * slot * scale / 2, 60, center + offset * slot * scale / 2, 149, 'v-yellow');
        svg += line(center + offset * tab * scale / 2, 165, center + offset * tab * scale / 2, 252, 'v-yellow');
      }
      if (step) {
        svg += text(44, 126, `${actualSlot.toFixed(2)} mm`) +
          text(44, 228, `${actualTab.toFixed(2)} mm`);
      }
      if (step === 2) svg += text(44, 298, `槽宽 − 榫宽 = ${clearance.toFixed(2)} mm`, 'v-title');
      return {
        svg,
        formula: ['w = 3.00 mm，t = 3.30 mm', '切后槽宽 = w + k，切后榫宽 = t − k', '间隙 = (w − t) + 2k'][step],
        body: [
          '黄色线标出 CAD 上的两条刀路中心。初始设计中凹槽比凸榫窄 0.30 mm。',
          '每侧刀路在材料内侧吃掉一半切缝。槽两侧向外退，凸榫两侧向内缩。',
          '找出间隙首次变成正数的滑块值。正值表示理想几何有间隙，负值表示干涉，零只是模型的分界。'
        ][step],
        result: step === 2 ? `间隙 ${clearance.toFixed(2)} mm · ${clearance > 0 ? '有间隙' : clearance < 0 ? '有干涉' : '理论齐平'}` : `切缝 k = ${kerf.toFixed(2)} mm`,
        metrics: {actualSlot, actualTab, clearance},
        note: '假设无刀路补偿，且内外轮廓切缝相同。实际配合用同一批材料的试片量测，纸板压缩、热影响和厚度波动都会改变手感。'
      };
    }
  };

  visuals['htmaa-09'] = {
    title: '同样的高电平，不同的亮灯时间',
    param: 'PWM 占空比（%）',
    min: 0, max: 100, step: 5, value: 35,
    steps: ['看一个周期内的高低电平', '把开灯时间折成平均电流', '比较两个连续周期'],
    render(step, duty) {
      const peak = 8, period = 260, x = 118, low = 224, high = 84;
      const on = period * duty / 100;
      const average = peak * duty / 100;
      const count = step === 2 ? 2 : 1;
      let svg = text(30, 34, '恒流模型 · 低压 LED', 'v-title') +
        text(30, high + 4, '8 mA') + text(30, low + 4, '0 mA') +
        line(x, high, x, low) + line(x, low, 682, low);
      for (let i = 0; i < count; i++) {
        const start = x + i * period;
        if (on) {
          svg += rect(start, high, on, low - high, 'v-node') +
            `<path d="M${start} ${low} V${high} H${start + on} V${low}" class="v-trail"/>`;
        }
        svg += line(start + on, low, start + period, low, 'v-trail') +
          text(start + period, low + 28, `${(i + 1) * 10} ms`);
      }
      if (step) {
        const y = low - duty / 100 * (low - high);
        svg += line(x, y, x + count * period, y, 'v-yellow') +
          text(30, 303, `理想平均电流 ${average.toFixed(1)} mA`, 'v-title');
      }
      return {
        svg,
        formula: step ? 'Iavg = Ipeak × D' : 'D = 每周期导通时间 ÷ 周期',
        body: [
          `每 10 ms 为一个周期。当前亮 ${(duty / 10).toFixed(1)} ms，其余时间关断。`,
          '黄色线表示同一周期内的平均电流。增大占空比可以增加每周期的导通面积，高电平高度保持 8 mA。',
          '两个相同周期有相同平均值。尝试 0%、50% 和 100%，把图和计算互相核对。'
        ][step],
        result: `占空比 ${duty}% · 理想平均电流 ${average.toFixed(1)} mA`,
        metrics: {onMs: on / period * 10, average},
        note: '用恒定导通电流的理想开关模拟。肉眼亮度受 LED、驱动和视觉响应影响。限流和引脚额定值还要查数据手册。'
      };
    }
  };

  visuals['htmaa-13'] = {
    title: '把每路负载的电流放到同一张预算图上',
    param: '输出模块峰值（mA）',
    min: 10, max: 140, step: 5, value: 75,
    steps: ['分别核算典型工作值', '叠加可能同时出现的峰值', '比较预算和余量'],
    render(step, outputPeak) {
      const budget = 160;
      const modules = [
        {label: '控制板', typical: 35, peak: 50},
        {label: '传感器', typical: 10, peak: 20},
        {label: '输出模块', typical: 10, peak: outputPeak}
      ];
      const mode = step ? 'peak' : 'typical';
      const total = modules.reduce((sum, module) => sum + module[mode], 0);
      const margin = budget - total;
      const x = 170, scale = 2.35;
      let svg = text(33, 35, step ? '可能同时出现的峰值' : '典型工作值', 'v-title');
      for (const [index, module] of modules.entries()) {
        const y = 69 + 50 * index;
        const width = module[mode] * scale;
        svg += text(32, y + 19, module.label) +
          rect(x, y, width, 27, 'v-fill-teal') +
          text(x + width + 9, y + 19, `${module[mode]} mA`);
      }
      const totalWidth = total * scale;
      svg += text(32, 271, '合计') + rect(x, 249, totalWidth, 32, 'v-node') +
        text(x + 11, 271, `${total} mA`, 'v-title');
      if (step === 2) {
        const limit = x + budget * scale;
        svg += line(limit, 231, limit, 293, 'v-yellow') +
          text(limit, 314, '预算 160 mA', 'v-center v-small');
      }
      return {
        svg,
        formula: step === 2 ? '剩余电流预算 = 可用预算 − 同时峰值之和' : '总电流 = 控制板 + 传感器 + 输出模块',
        body: [
          '先读正常工作下的三路数据。它们都挂在同一低压电源轨，因此可直接相加。',
          '考虑最保守的场景，三路峰值同时发生。拖动滑块观察输出模块对总峰值的影响。',
          '尝试把输出峰值设为 90 mA。此时余量为零。再增加 5 mA，找出超过预算的位置。'
        ][step],
        result: step === 2 ? `峰值 ${total} mA · ${margin < 0 ? '超预算 ' + Math.abs(margin) : '余量 ' + margin} mA` : `合计 ${total} mA`,
        metrics: {total, margin},
        note: '所有电流和 160 mA 上限均为自设例值。实物还需检查浪涌、稳压器温升、供电压降和数据手册。'
      };
    }
  };

  code['htmaa-03'] = {
    name: '按钮消抖：原始边沿与稳定边沿',
    instructions: [
      '运行默认代码。同一个按键按下在原始数据中出现三次下降沿，稳定计数只记录一次。',
      '把 stableSamples 改为 1，比较两种输出。再增加窗口，观察短脉冲何时被完全忽略。',
      '用两个被稳定释放分开的按压替换 samples，验证第一个按压的抖动不会吞掉后一个事件。'
    ],
    expected: '默认每 1 ms 采样，三次原始下降沿在 2、4、6 ms，消抖后只在 8 ms 确认按下。',
    code: `const samples = [1, 1, 0, 1, 0, 1, 0, 0, 0, 0, 1, 1, 1]; // 上拉输入，0 为按下
const stableSamples = 3;
const rawPresses = [];
const confirmedPresses = [];
let stableLevel = 1;
let candidate = 1;
let consecutive = 0;

samples.forEach((level, timeMs) => {
  if (samples[timeMs - 1] === 1 && level === 0) rawPresses.push(timeMs);
  if (level !== candidate) {
    candidate = level;
    consecutive = 0;
  }
  consecutive++;
  if (consecutive >= stableSamples && stableLevel !== candidate) {
    stableLevel = candidate;
    if (stableLevel === 0) confirmedPresses.push(timeMs);
  }
});
console.log({ rawPresses, confirmedPresses });`
  };

  code['htmaa-08'] = {
    name: '传感器阈值：让亮灯状态少抖一点',
    instructions: [
      '运行默认的 ADC 计数列表。比较单阈值切换次数和滞回切换次数。',
      '让上、下阈值都等于 500，看看切换次数恢复到多少。',
      '插入一些位于两个阈值之间的采样，比较它们在灯亮和灯灭时的影响。'
    ],
    expected: '默认单阈值切换 6 次，滞回只切换 2 次。在开与关之间保留了上一状态。',
    code: `const counts = [480, 501, 497, 503, 499, 508, 512, 504, 499, 492, 488];
const threshold = 500;
const onAt = 506;
const offBelow = 494;
let light = false;
const simple = counts.map(count => count >= threshold);
const hysteresis = counts.map(count => {
  if (count >= onAt) light = true;
  if (count < offBelow) light = false;
  return light;
});
function changes(states) {
  return states.filter((current, i) => current !== (states[i - 1] ?? false)).length;
}
console.log({ simple, hysteresis, simpleChanges: changes(simple), hysteresisChanges: changes(hysteresis) });`
  };

  code['htmaa-12'] = {
    name: '过期读数与乱序：仪表板应该显示什么？',
    instructions: [
      '运行后核对 700 ms 才到达的旧序号是否覆盖当前读数，再看 1500 ms 的状态。',
      '把 maxAgeMs 改成 1200。比较接受逻辑和新鲜度逻辑中哪些输出有变化。',
      '再加一条序号为 3 的消息，放在最后一次检查之前。验证界面能从过期恢复为新鲜。'
    ],
    expected: '序号 1 比序号 2 晚到时被忽略，最后检查的读数已过期。',
    code: `// 事件只是浏览器里的自设数据。所有接收时间来自同一个模拟时钟。
const events = [
  { at: 100, reading: { seq: 2, temperature: 24.2 } },
  { at: 700, reading: { seq: 1, temperature: 23.7 } },
  { at: 1500 }
];
const maxAgeMs = 1000;
let sample = null;
const states = events.map(({at, reading}) => {
  const accepted = Boolean(reading && (!sample || reading.seq > sample.seq));
  if (accepted) sample = { ...reading, receivedAt: at };
  const ageMs = sample ? at - sample.receivedAt : null;
  return {
    at, accepted, seq: sample?.seq, temperature: sample?.temperature, ageMs,
    state: !sample ? '无数据' : ageMs > maxAgeMs ? '已过期' : '新鲜'
  };
});
console.log({ events: states });`
  };
})();
