(() => {
  // lecture_02.py / motivating_questions(). Peak dense BF16 throughput per H100.
  const work = 6 * 70e9 * 15e12;
  const peak = 1979e12 / 2;
  const target = 90;
  const secondsPerDay = 86400;
  const referenceDays = work / (1024 * peak * 0.5 * secondsPerDay);

  function mount(host) {
    host.innerHTML = `<section class="cluster" aria-labelledby="cluster-title">
      <div class="cluster-head">
        <h2 id="cluster-title">90 天能训练完 70B 模型吗？</h2>
        <span>70B 参数 × 15T 词元</span>
      </div>
      <div class="cluster-body">
        <div class="cluster-console">
          <div class="cluster-gpus">
            <label for="gpus">H100 数量</label>
            <div><button type="button" aria-label="减少 128 张卡">−</button>
              <output for="gpus" id="gpu-value"></output>
              <button type="button" aria-label="增加 128 张卡">+</button></div>
          </div>
          <div class="gpu-shelves" aria-hidden="true">${'<i></i>'.repeat(32)}</div>
          <input type="range" min="128" max="4096" step="128" id="gpus" value="1024" aria-describedby="gpu-step">
          <small id="gpu-step">每一格代表 128 张卡。</small>
          <label for="mfu">模型算力利用率 MFU <output for="mfu" id="mfu-value"></output></label>
          <input type="range" min="20" max="70" step="1" value="50" id="mfu">
          <button type="button" class="cluster-fit">按 90 天配卡</button>
          <button type="button" class="cluster-reset">还原讲稿配置</button>
        </div>
        <div class="cluster-result" aria-live="polite">
          <div class="days-panel"><strong data-days></strong> 天 <span data-verdict></span></div>
          <div class="horizon" aria-hidden="true">
            <span>训练时长</span><i></i><span>90 天期限</span><i></i>
          </div>
          <p data-estimate></p>
          <details><summary>展开计算过程</summary>
            <p>稠密模型训练量约为 6ND，代入本题得到 6.3 × 10²⁴ FLOPs。每张卡的稠密 BF16 峰值是 989.5 TFLOP/s。</p>
            <p class="cluster-equation"></p>
          </details>
          <a class="open-lesson" href="#lesson-02">第 2 讲 · 瓶颈在计算还是数据搬运？ ↗</a>
        </div>
      </div>
      <p class="origin">讲稿 lecture_02.py 中的资源估算。90 天是站内设定的目标。假设每张卡保持相同 MFU、全程连续训练，实际扩容可能增加通信和等待开销。</p>
    </section>`;
    const gpu = host.querySelector('#gpus');
    const mfu = host.querySelector('#mfu');
    const [minus, plus] = host.querySelectorAll('.cluster-gpus button');
    const shelves = [...host.querySelectorAll('.gpu-shelves i')];
    const [training, deadline] = host.querySelectorAll('.horizon i');
    const fit = host.querySelector('.cluster-fit');
    function minGPUs() {
      return 128 * Math.ceil(work / (peak * Number(mfu.value)/100 * secondsPerDay * target * 128));
    }
    function render() {
      const n = Number(gpu.value);
      const efficiency = Number(mfu.value)/100;
      const days = work / (n * peak * efficiency * secondsPerDay);
      const max = Math.max(days, target);
      host.querySelector('#gpu-value').textContent = n;
      host.querySelector('#mfu-value').textContent = `${mfu.value}%`;
      minus.disabled = n === 128;
      plus.disabled = n === 4096;
      shelves.forEach((shelf, i) => shelf.classList.toggle('used', i < n/128));
      training.style.width = `${100 * days/max}%`;
      deadline.style.width = `${100 * target/max}%`;
      host.querySelector('[data-days]').textContent = days.toFixed(1);
      const verdict = host.querySelector('[data-verdict]');
      const delta = Math.abs(target - days);
      const margin = delta < 1 ? `约 ${(delta*24).toFixed(1)} 小时` : `${delta.toFixed(1)} 天`;
      verdict.textContent = `${days <= target ? '提前' : '超出'} ${margin}`;
      verdict.classList.toggle('within', days <= target);
      const minimum = minGPUs();
      const ratio = days / referenceDays;
      const cue = days > target ? `保持利用率不变，你能把工期压到 90 天内吗？试着找到刚好够用的卡数。` :
        n > minimum ? `还有余量。试着减掉一组 128 张卡，看看能不能按时完成。` : '按 128 张分组，这已经是能按时完成的最小配置。';
      host.querySelector('[data-estimate]').textContent =
        `相当于讲稿原工期的 ${(ratio*100).toFixed(1)}%。${cue}`;
      host.querySelector('.cluster-equation').textContent =
        `6.3 × 10²⁴ ÷ (${n} × 989.5 × 10¹² × ${efficiency.toFixed(2)}) ÷ 86,400 ≈ ${days.toFixed(1)} 天`;
    }
    function set(n, percent) {
      gpu.value = String(n);
      mfu.value = String(percent);
      render();
    }
    minus.addEventListener('click', () => set(Number(gpu.value)-128, mfu.value));
    plus.addEventListener('click', () => set(Number(gpu.value)+128, mfu.value));
    fit.addEventListener('click', () => set(minGPUs(), mfu.value));
    host.querySelector('.cluster-reset').addEventListener('click', () => set(1024, 50));
    gpu.addEventListener('input', render);
    mfu.addEventListener('input', render);
    set(1024, 50);
  }
  window.COURSE_OVERVIEW = {mount};
})();
