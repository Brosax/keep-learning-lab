(() => {
  // Lecture 3, p.10 gives historical queues. This week's cancellation is a
  // counterfactual so that a correct retrieval can still yield a bad answer.
  function mount(host) {
    host.innerHTML = `<section class="office-hours" aria-labelledby="queue-title">
      <div class="queue-request">
        <h2 id="queue-title">“本周答疑，哪场排队最短？”</h2>
        <p>你周二、周四都有空。只给历史记录时，智能体会选哪天？再给它看本周公告。</p>
      </div>
      <div class="queue-case">
        <div class="queue-evidence">
          <button type="button" aria-pressed="false" data-proof="history">
            <span>排队记录</span><small>过去三周 · 平均等候人数</small>
            <span class="queue-row">周二 16:00 <i>${'<b></b>'.repeat(14)}</i>14</span>
            <span class="queue-row">周四 09:00 <i>${'<b></b>'.repeat(3)}</i>3</span>
          </button>
          <button type="button" aria-pressed="false" data-proof="calendar">
            <span>本周公告</span><small>站内假设 · 昨天更新</small>
            <span>周四上午场暂停，周二场照常。</span>
          </button>
          <small>点选材料交给智能体，再点一次可撤回。</small>
        </div>
        <div class="queue-analysis">
          <div class="queue-trace" aria-hidden="true"><span>提问</span>→<span data-reads></span>→<span>答复</span></div>
          <div role="status"></div>
          <button type="button" class="queue-undo">撤销上次操作</button>
        </div>
      </div>
      <p class="origin">讲义第 3 讲第 10 页提供两场的历史均值。本周停场是为检验时效性增加的假设。演示按规则在本地运行。</p>
    </section>`;
    const states = [
      ['“周中往往比较空，试试周三下午？”', '这句话很顺，却凭空多了一场。先选一份材料，检查回答依据。', '03', '检索能补回哪些事实'],
      ['“过去三周，周四上午平均等 3 人，少于周二的 14 人。我会选周四。”', '历史均值支持这个比较。可周四本周还开吗？把本周公告也交给它。', '07', '哪些记忆可能过期'],
      ['“这周只有周二下午 4 点能去。公告里没有等候人数。”', '可参加的场次已经确定。若想估计排队时长，还需要知道排队人数和处理速度。', '04', '如何决定还要查什么'],
      ['“选周二下午 4 点。周四暂停。周二过去三周平均等 14 人，本周人数还不确定。”', '先查场次是否有效，再比较历史队列。去掉公告再读一遍，找出哪一步会让人白跑。', '13', '给答复设计一条评分规则']
    ];
    const controls = [...host.querySelectorAll('[data-proof]')];
    const undo = host.querySelector('.queue-undo');
    const history = [];
    let mask = 0;
    function render() {
      const [answer, insight, next, label] = states[mask];
      controls.forEach((button, i) => button.setAttribute('aria-pressed', String(Boolean(mask & (1 << i)))));
      host.querySelector('[data-reads]').textContent = ['没查资料','看队列','看公告','合并两份材料'][mask];
      host.querySelector('[role=status]').innerHTML =
        `<blockquote>${answer}</blockquote><p>${insight}</p><a class="open-lesson" href="#lesson-${next}">第 ${next} 讲 · ${label} ↗</a>`;
      undo.disabled = !history.length;
    }
    controls.forEach((button, i) => button.addEventListener('click', () => {
      history.push(mask);
      if (history.length > 50) history.shift();
      mask ^= 1 << i;
      render();
    }));
    undo.addEventListener('click', () => { if (history.length) mask = history.pop(); render(); });
    render();
  }

  window.COURSE_OVERVIEW = {mount};
})();
