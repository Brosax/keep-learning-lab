(() => {
  // C2M1 p.8, four columns from the bias/variance cat classification exercise.
  const runs = [
    {train: 1, dev: 11, diagnosis: '高方差', cue: '训练图认得准，换一批就多错 10 个百分点。可以先增加同分布的样本，或给模型加上正则化。', next: '05', action: '看正则化如何改变网络'},
    {train: 15, dev: 16, diagnosis: '高偏差', cue: '训练图已经错了 15%，换到验证集只多错 1 个百分点。先检查模型能否拟合训练集。', next: '06', action: '从训练误差出发排查'},
    {train: 15, dev: 30, diagnosis: '偏差和方差都高', cue: '在训练集上离参考水平还远，换到验证集又多错 15 个百分点。先改善拟合，再处理泛化。', next: '08', action: '找出更值得修复的错误'},
    {train: 0.5, dev: 1, diagnosis: '两项差距都小', cue: '每百张验证图约错一张。还值得追求总错误率下降吗？先看看漏检和误报各有什么代价。', next: '09', action: '为项目选出评价指标'}
  ];
  function mount(host) {
    host.innerHTML = `<section class="triage" aria-labelledby="triage-title">
      <div class="triage-top">
        <h2 id="triage-title">四次训练，下一步该改什么？</h2>
        <p>给猫狗分类器做一次诊断。先猜哪一组最可能过拟合，再选一组核对两段差距。</p>
      </div>
      <div class="triage-runs" role="group" aria-label="比较四组实验的错误率">
        ${runs.map(({train,dev}, i) => `<button type="button" aria-pressed="false" data-run="${i}">
          <span class="run-id">实验 ${'ABCD'[i]}</span>
          <span>训练 <b>${train}%</b></span><i style="--w:${train/30*100}%"></i>
          <span>验证 <b>${dev}%</b></span><i style="--w:${dev/30*100}%"></i>
        </button>`).join('')}
      </div>
      <div class="triage-report">
        <div class="triage-controls">
          <label><input type="checkbox"> 假设照片模糊，人会错 15%</label>
          <span>假设人的误差约为 <b data-human>0%</b></span>
          <small>固定四份记录，只改变比较基准。</small>
        </div>
        <div role="status" class="triage-readout"></div>
      </div>
      <p class="origin">CS230 · C2M1 第 8 页。假定两组数据同分布。人的误差在这里用来估计任务难度。</p>
    </section>`;
    const buttons = [...host.querySelectorAll('button')];
    const blur = host.querySelector('input');
    const readout = host.querySelector('[role=status]');
    let current = 1;
    function inspect() {
      const row = runs[current];
      const baseline = blur.checked ? 15 : 0;
      const gap = row.dev-row.train;
      let {diagnosis, cue, next, action} = row;
      if (baseline && row.train < baseline) {
        diagnosis = '先检查比较基准';
        cue = '模型可能记住了训练图片。想知道它能否超过人，先让双方看同一批未参与训练的图片。这里的负差值不能当作“负偏差”。';
        next = '08'; action = '拆开可避免偏差与数据差异';
      } else if (baseline && gap === 1) {
        diagnosis = '同样的 15%，结论变了';
        cue = '人也会错 15%，模型已经接近这个参考水平。验证只多错 1 个百分点，盲目增大模型的理由变弱了。';
        next = '08'; action = '判断哪些错误可以避免';
      } else if (baseline) {
        diagnosis = '主要线索是泛化差距';
        cue = '训练误差与人的误差相当，但验证集多错 15 个百分点。优先试试同分布新样本或正则化。';
        next = '05'; action = '比较正则化方法';
      }
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(current === i)));
      host.querySelector('[data-human]').textContent = `${baseline}%`;
      readout.innerHTML = `<h3>${diagnosis}</h3>
        <div>训练 − 人的参考　${row.train}% − ${baseline}% = ${row.train-baseline} 个百分点</div>
        <div>验证 − 训练　　　${row.dev}% − ${row.train}% = ${gap} 个百分点</div>
        <p>${cue}</p><a class="open-lesson" href="#lesson-${next}">第 ${next} 讲 · ${action} ↗</a>`;
    }
    buttons.forEach((button, i) => button.addEventListener('click', () => { current = i; inspect(); }));
    blur.addEventListener('change', inspect);
    inspect();
  }
  window.COURSE_OVERVIEW = {mount};
})();
