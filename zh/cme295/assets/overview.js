(() => {
  // The Fall 2026 midterm, II.5. Temperature adjustment precedes nucleus sampling.
  const tokens = ['soft', 'brown', 'small', 'worn'];
  const base = [0.60, 0.25, 0.10, 0.05];
  const pct = value => `${(value * 100).toFixed(1)}%`;
  const normalize = values => {
    const total = values.reduce((x, y) => x + y, 0);
    return values.map(value => value / total);
  };

  function mount(host) {
    host.innerHTML = `<section class="next-token" aria-labelledby="token-title">
      <h2 id="token-title">这只泰迪熊，还能怎样形容？</h2>
      <div class="next-prompt">
        <p lang="en">The teddy bear is <span data-completion>…</span></p>
        <button type="button" class="sample-token">抽一个词 ↗</button>
      </div>
      <div class="sampling-settings">
        <div role="group" aria-label="温度">
          <span>温度 T</span>${[0.5, 1, 2].map(t=>`<button type="button" data-temp="${t}" aria-pressed="${t === 1}">${t}</button>`).join('')}
        </div>
        <label for="nucleus">top-p <output for="nucleus">0.80</output><input type="range" id="nucleus" min="0.05" max="1" step="0.05" value="0.8"></label>
      </div>
      <div class="token-flow">
        <div class="prefix-bar" aria-hidden="true">${tokens.map((_,i) => `<i data-slice="${i}"></i>`).join('')}<b></b></div>
        <div class="token-slices">${tokens.map((word, i) => `<div data-slice="${i}"><strong lang="en">${word}</strong><span></span></div>`).join('')}</div>
      </div>
      <div class="sampling-explanation">
        <div role="status" data-distribution></div>
        <div class="sampling-trials"><span>抽样记录</span><div aria-live="polite" data-trials></div></div>
      </div>
      <a class="open-lesson" href="#lesson-02/part-15">第 2 讲 · 试着算出这些概率 ↗</a>
      <p class="origin">CME295 2026 期中试卷 II.5 提供原始概率。这里按温度调整分布，再取累计概率达到 top-p 的最短前缀，在保留的词中随机抽样。</p>
    </section>`;
    let temperature = 1, allowed;
    const counts = [0,0,0,0];
    const slider = host.querySelector('input');
    const buttons = [...host.querySelectorAll('[data-temp]')];
    const complete = host.querySelector('[data-completion]');
    const trials = host.querySelector('[data-trials]');
    function render() {
      const threshold = Number(slider.value);
      const probabilities = normalize(base.map(p => p ** (1 / temperature)));
      let keep = 0, mass = 0;
      while (keep < probabilities.length && mass + 1e-12 < threshold) mass += probabilities[keep++];
      allowed = normalize(probabilities.slice(0, keep));
      counts.fill(0);
      complete.textContent = '…';
      trials.textContent = threshold === 0.8 && temperature === 1 ?
        '固定 top-p 为 0.80，先猜一下，温度降到 0.5 时 brown 还有机会吗？' :
        threshold === 0.8 && temperature === 0.5 ? '再把温度调到 2。哪个新词也进入了候选集？' : '点“抽一个词”，重复几次，看抽样结果怎样变化。';
      buttons.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.temp) === temperature)));
      host.querySelector('output').textContent = threshold.toFixed(2);
      host.querySelector('.prefix-bar b').style.left = `${100 * threshold}%`;
      probabilities.forEach((p, index) => {
        const sample = host.querySelector(`.prefix-bar [data-slice="${index}"]`);
        sample.style.width = `${100 * p}%`;
        sample.classList.toggle('dropped', index >= keep);
        const row = host.querySelector(`.token-slices [data-slice="${index}"]`);
        row.querySelector('span').textContent = `${pct(p)} → ${index >= keep ? '移除' : pct(allowed[index])}`;
        row.classList.toggle('dropped', index >= keep);
      });
      const tip = keep === 1 ? '只有 soft 能被抽到。' : keep === 4 ? '四个词都能参加抽样。' :
        `连同 ${tokens[keep-1]} 才跨过或达到阈值。`;
      host.querySelector('[data-distribution]').innerHTML =
        `<strong>保留 ${keep} 个词，累计 ${pct(mass)}</strong><p>${tip}把它们的概率各除以 ${pct(mass)}，得到箭头右侧的抽样概率。</p>`;
    }
    host.querySelector('.sample-token').addEventListener('click', () => {
      let r = Math.random(), index = 0;
      while (index < allowed.length - 1 && r >= allowed[index]) r -= allowed[index++];
      complete.textContent = tokens[index];
      counts[index]++;
      trials.textContent = `本次抽到 ${tokens[index]}。` + allowed.map((_, i) => `${tokens[i]} × ${counts[i]}`).join(' · ');
    });
    slider.addEventListener('input', render);
    buttons.forEach(button => button.addEventListener('click', () => {
      if (Number(button.dataset.temp) !== temperature) {
        temperature = Number(button.dataset.temp);
        render();
      }
    }));
    render();
  }

  window.COURSE_OVERVIEW = {mount};
})();
