/* CS229 notes 1, p.1. Only the five listed examples, with y in $1,000. */
(() => {
  const data = [[2104, 400], [1600, 330], [2400, 369], [1416, 232], [3000, 540]];
  const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
  const xBar = mean(data.map(row => row[0]));
  const yBar = mean(data.map(row => row[1]));
  const optimum = 1000 * mean(data.map(([x, y]) => (x - xBar) * (y - yBar))) /
    mean(data.map(([x]) => (x - xBar) ** 2));

  function mount(host) {
    host.innerHTML = `<section class="fit-intro" aria-labelledby="fit-title">
      <figure><svg viewBox="0 0 462 286" role="img" aria-labelledby="fit-description">
        <title id="fit-description">波特兰五套房的面积和售价，白点为两项的均值</title>
        <defs><clipPath id="fit-area"><rect x="52" y="21" width="388" height="218"/></clipPath></defs>
        <g class="fit-grid">${[100,200,300,400,500,600,700].map(y => `<path d="M52 ${py(y)}h388"/><text x="43" y="${py(y)+5}" text-anchor="end">${y}</text>`).join('')}
        ${[1500,2000,2500,3000].map(x => `<path d="M${px(x)} 21v218"/><text x="${px(x)}" y="257" text-anchor="middle">${x}</text>`).join('')}</g>
        <text x="53" y="15">售价 / 千美元</text><text x="440" y="281" text-anchor="end">面积 / 平方英尺</text>
        <g clip-path="url(#fit-area)"><path class="fit-line"/><g class="fit-residuals"></g></g>
        ${data.map(([x,y])=>`<circle class="fit-sample" cx="${px(x)}" cy="${py(y)}" r="6"><title>${x} 平方英尺，${y} 千美元</title></circle>`).join('')}
        <circle class="fit-pivot" cx="${px(xBar)}" cy="${py(yBar)}" r="4.5"/>
      </svg><figcaption><span>实际售价</span><span>预测直线</span><span>预测误差</span></figcaption></figure>
      <div class="fit-controls">
        <h2 id="fit-title">哪条线最贴近这五套房？</h2>
        <p>把直线钉在面积和售价的均值上，转动它。黄色竖线越长，这套房的估价就越离谱。</p>
        <label for="fit-slope">每多一平方英尺 <strong><output for="fit-slope"></output> 美元</strong></label>
        <input id="fit-slope" type="range" min="0" max="280" step="0.1" value="65">
        <div class="fit-actions"><button type="button" data-fit="best">求最小二乘解</button><button type="button" data-fit="flat">试试水平线</button></div>
        <p class="fit-feedback" role="status"></p>
        <a class="open-lesson" href="#lesson-02/part-6">第 2 讲 · 为什么直线要过均值点？ ↗</a>
        <p class="origin">讲义 1 第 1 页列出的前五套房。这里单独拟合五点，原课使用全部 47 套房。</p>
      </div>
    </section>`;
    function px(x) { return 52 + (x-1200) * 388/2000; }
    function py(y) { return 239 - (y-50) * 218/650; }
    const slider = host.querySelector('input');
    const plot = host.querySelector('svg');
    function update(slope) {
      const predict = x => yBar + (x-xBar) * slope/1000;
      const errors = data.map(([x,y]) => predict(x)-y);
      const worst = errors.reduce((best,e,i) => Math.abs(e) > Math.abs(errors[best]) ? i : best, 0);
      const rmse = Math.sqrt(mean(errors.map(e => e*e)));
      const solved = Math.abs(slope - optimum) < 0.051;
      host.querySelector('.fit-line').setAttribute('d', `M52 ${py(predict(1200))}L440 ${py(predict(3200))}`);
      host.querySelector('.fit-residuals').innerHTML = data.map(([x,y]) => `<path d="M${px(x)} ${py(y)}V${py(predict(x))}"/>`).join('');
      host.querySelector('output').textContent = slope.toFixed(1);
      host.querySelector('.fit-feedback').innerHTML = `均方根误差 <strong>${rmse.toFixed(1)} 千美元</strong>。${solved ?
        '五个残差的平方和最小。为什么无论怎样转，那套 2104 平方英尺的房子总会被低估 25.8 千美元？' :
        `${data[worst][0]} 平方英尺这套${errors[worst] > 0 ? '高估' : '低估'}了 ${Math.abs(errors[worst]).toFixed(1)} 千美元。${slope < optimum ? '再陡一点试试。' : '把斜率调小试试。'}`}`;
      slider.setAttribute('aria-valuetext', `每平方英尺 ${slope.toFixed(1)} 美元`);
    }
    function set(slope) {
      slider.value = Math.max(0, Math.min(280, slope)).toFixed(1);
      update(Number(slider.value));
    }
    // A second, direct manipulation surface. The range is always available to the keyboard.
    function aim(event) {
      if (!plot.getScreenCTM) return;
      const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(plot.getScreenCTM().inverse());
      const dx = (p.x - px(xBar)) * 2000 / 388;
      if (Math.abs(dx) > 85) set(1000 * (py(yBar) - p.y) * 650 / 218 / dx);
    }
    plot.addEventListener('pointerdown', event => { plot.setPointerCapture(event.pointerId); aim(event); });
    plot.addEventListener('pointermove', event => { if (plot.hasPointerCapture(event.pointerId)) aim(event); });
    slider.addEventListener('input', () => update(Number(slider.value)));
    host.querySelector('[data-fit=best]').addEventListener('click', () => set(optimum));
    host.querySelector('[data-fit=flat]').addEventListener('click', () => set(0));
    set(65);
  }
  window.COURSE_OVERVIEW = {mount};
})();
