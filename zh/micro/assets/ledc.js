(() => {
  'use strict';
  const root = document.querySelector('#ledc');
  if (!root) return;
  const get = s => root.querySelector(s);
  const bits = get('#pwm-bits');
  const best = get('[data-pwm-best]');
  let clock = 80, hz = 5000;
  // The ESP32-S3 has 14 timer bits, with 8 fractional bits in its divider.
  function setting(r) {
    const beats = clock * 1e6 / hz;
    const steps = 2 ** r;
    const divider = Math.round(beats * 256 / steps);
    return {beats, steps, divider, ok: divider >= 256 && divider <= 0x3ffff};
  }
  function show() {
    const r = Number(bits.value);
    const {beats,steps,divider,ok} = setting(r);
    let limit = 14;
    while (limit > 0 && !setting(limit).ok) limit--;
    best.disabled = limit === r && ok;
    best.textContent = limit ? (limit === r ? `已是最高 ${limit} 位` : `改用最高 ${limit} 位`) : '换到 80 MHz';
    best.dataset.limit = limit;
    root.dataset.valid = String(ok);
    get('[data-pwm-r]').textContent = `${r} 位`;
    bits.setAttribute('aria-valuetext',`${r} 位`);
    get('[data-beats]').textContent = beats;
    get('[data-slots]').textContent = steps;
    get('.pwm-bars i').style.width = 100 * beats / Math.max(beats,steps) + '%';
    get('.pwm-bars div:last-child i').style.width = 100 * steps / Math.max(beats,steps) + '%';
    const wave = get('[data-wave]');
    let note, caption;
    if (ok) {
      // Ignore constant levels. Pick the nearest nontrivial high time at 37.5%.
      const ticks = Math.max(1, Math.min(steps - 1, Math.round(steps * 3 / 8)));
      const ratio = ticks / steps;
      const width = 150 * ratio;
      wave.setAttribute('d', `M2 62V16h${width}V62H152V16h${width}V62H302`);
      caption = `高电平 ${ticks} / ${steps} = ${ratio * 100}%`;
      const quantum = Number((100 / steps).toFixed(5));
      note = `分频系数 ${divider / 256}，每格占 ${quantum}%。` +
        (r === 1 ? '只有一格高、一格低这一种脉冲。' :
        r === 2 ? '目标在 25% 与 50% 正中间，本例取 50%。' : '可以精确表示 37.5%。');
    } else {
      wave.setAttribute('d','');
      caption = '此设置不可用';
      note = divider < 256 ? `这一周期只有 ${beats} 拍，至少还差 ${steps-beats} 拍。` +
        (limit ? '试着降低位数。' : '哪怕只分高、低两格也要 2 拍。换用更快的时钟。') :
        `所需分频系数 ${divider / 256} 超过硬件上限。增加位数，让计数器多走几步。`;
    }
    get('[data-level]').textContent = caption;
    get('svg').setAttribute('aria-label',caption);
    get('[role=status]').textContent = note;
    for (const [group,selected] of [['clock',clock],['freq',hz]]) {
      get(`[data-pwm-${group}]`).querySelectorAll('button').forEach(button=>{
        button.setAttribute('aria-pressed',String(Number(button.value) === selected));
      });
    }
  }
  get('[data-pwm-clock]').addEventListener('click',e=>{
    if (e.target.tagName === 'BUTTON') {clock = Number(e.target.value);show();}
  });
  get('[data-pwm-freq]').addEventListener('click',e=>{
    if (e.target.tagName === 'BUTTON') {hz = Number(e.target.value);show();}
  });
  bits.addEventListener('input',show);
  best.addEventListener('click',()=>{
    if (best.dataset.limit === '0') {clock = 80;bits.value = '1';}
    else bits.value = best.dataset.limit;
    show();
    bits.focus({preventScroll:true});
  });
  show();
})();
