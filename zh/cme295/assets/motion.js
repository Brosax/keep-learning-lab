/* CME295 · L2, §9. Left: a fixed frame. Right: the same pair seen in q's frame.
   The two unit vectors are chosen for this illustration, not model weights. */
(() => {
  'use strict';
  const step = 15;
  const radius = 105;
  const degree = Math.PI / 180;
  const point = (angle, r) => [r * Math.cos(angle * degree), -r * Math.sin(angle * degree)];
  const arc = (r, a, b) => `M${point(a,r)} A${r} ${r} 0 ${b-a>180 ? 1 : 0} 0 ${point(b,r)}`;
  const score = x => Math.abs(x) < .0005 ? '0.000' : x.toFixed(3).replace('-', '−');

  // Content directions before the position rotations are 0° and 30°.
  // Compute the dot product from the rotated components, independently of
  // the angle and projection construction. Angles are counter-clockwise.
  function geometry(shift, gap) {
    const m = 2 + shift;
    const n = m + gap;
    const q = step * m;
    const delta = 30 + step * gap;
    const k = q + delta;
    const u = point(q,1), v = point(k,1);
    const dot = u[0]*v[0] + u[1]*v[1];
    return {m,n,q,k,delta,dot};
  }

  const ticks = Array.from({length:24}, (_,i) =>
    `M${point(i*step, i%3 ? 101 : 97)} L${point(i*step,108)}`).join(' ');
  const arrow = '<path d="M0 -2.25H88L85 -7.5L105 0L85 7.5L88 2.25H0Z"/>';
  const fan = '<path class="cmr-fan"></path><path class="cmr-arc"></path>';
  const origin = '<circle class="cmr-origin" r="4.3"/>';
  const artwork = `
    <figure class="cm-rope" aria-label="RoPE 的两个视角">
      <div class="cmr-tokens">
        <span class="cmr-q"><i>q</i> teddy bear <b>m = <span data-rope-m></span></b></span>
        <span class="cmr-k"><i>k</i> is <b>n = <span data-rope-n></span></b></span>
      </div>
      <div class="cmr-ruler" aria-hidden="true">
        ${Array.from({length:22}, () => '<i></i>').join('')}
        <span class="cmr-q"></span><span class="cmr-k"></span>
      </div>
      <div class="cmr-views">
        <div class="cmr-fixed">
          <div class="cmr-view-name">固定视角</div>
          <svg aria-hidden="true" focusable="false" viewBox="-145 -145 290 290">
            <circle class="cmr-ring" r="105"/>
            <path class="cmr-axes" d="M-112 0H112M0 -112V112"/>
            <path class="cmr-ticks" d="${ticks}"/>
            <path class="cmr-trail cmr-q"></path>
            <path class="cmr-trail cmr-k"></path>
            <g data-rope-world>
              ${fan}
              <g class="cmr-q">${arrow}</g>
              <g class="cmr-k" data-rope-relative>${arrow}</g>
            </g>
            ${origin}
            <text class="cmr-q" data-rope-label="q">q</text>
            <text class="cmr-k" data-rope-label="k">k</text>
          </svg>
          <div class="cmr-directions"><span class="cmr-q">q <b data-rope-q></b></span>
            <span class="cmr-k">k <b data-rope-k></b></span></div>
        </div>
        <div class="cmr-aligned">
          <div class="cmr-view-name">让 q 始终朝右</div>
          <svg aria-hidden="true" focusable="false" viewBox="-145 -145 290 185">
            <path class="cmr-ring" d="M-105 0A105 105 0 0 1 105 0"/>
            <path class="cmr-axes" d="M0 -110V0M-109 0H109M-105 -6V7M-52.5 -4V5M52.5 -4V5M105 -6V7M0 0V7"/>
            ${fan}
            <g class="cmr-q">${arrow}</g>
            <path class="cmr-plumb"></path>
            <path class="cmr-square"></path>
            <g class="cmr-k" data-rope-relative>${arrow}</g>
            <line class="cmr-shadow" x1="0" x2="0" y1="0" y2="0"/>
            ${origin}
            <circle class="cmr-foot" r="5.5"/>
            <text class="cmr-q" x="125" y="6">q</text>
            <text class="cmr-k" data-rope-label="projection">k</text>
            <g class="cmr-marks">
              <text x="-105" y="28">−1</text>
              <text x="0" y="28">0</text>
              <text x="105" y="28">1</text>
            </g>
          </svg>
          <div class="cmr-score">点积 <span>cos <b data-rope-angle></b></span>
            <span><span data-rope-equals></span> <strong data-rope-dot></strong></span></div>
        </div>
      </div>
      <div class="cmr-actions">
        <button type="button" data-rope-action="shift">一起右移 10 格</button>
        <button type="button" data-rope-action="key">只把 is 右移 1 格</button>
        <button type="button" data-rope-action="reset">复位</button>
      </div>
      <div class="cmr-sliders">
        <label class="cmr-gap">共同右移
          <input aria-label="两个词共同右移的格数" type="range" min="0" max="10" value="0" step="1" data-rope-shift>
          <b data-rope-offset></b>
        </label>
        <label class="cmr-gap">间距 n − m
          <input aria-label="间距 n 减 m，单位为格" type="range" min="1" max="9" value="1" step="1" data-rope-gap>
          <b data-rope-distance></b>
        </label>
      </div>
      <p class="cmr-note" role="status" aria-atomic="true"></p>
      <figcaption>沿用讲义第 66 页的词序，从 0 编号。图中只看一个二维块。为方便观察，取单位向量 q 和 k，初始方向分别为 0° 和 30°，每格转 15°。这里只算缩放和掩码前的点积。</figcaption>
    </figure>`;

  function mount(host) {
    if (host.dataset.motion !== 'rope') return;
    host.innerHTML = artwork;
    const get = selector => host.querySelector(selector);
    const all = selector => Array.from(host.querySelectorAll(selector));
    const text = (node,value) => { node.textContent = value; };
    const slider = get('[data-rope-gap]');
    const offset = get('[data-rope-shift]');
    const shiftButton = get('[data-rope-action="shift"]');
    const keyButton = get('[data-rope-action="key"]');
    const resetButton = get('[data-rope-action="reset"]');
    const msg = get('.cmr-note');
    const world = get('[data-rope-world]');
    const relative = all('[data-rope-relative]');
    const labels = all('[data-rope-label]');
    const fans = all('.cmr-fan');
    const arcs = all('.cmr-arc');
    const shadow = get('.cmr-shadow');
    const foot = get('.cmr-foot');
    const plumb = get('.cmr-plumb');
    const square = get('.cmr-square');
    const trails = all('.cmr-trail');
    const pins = all('.cmr-ruler span');
    const numbers = ['m','n','q','k','angle','equals','dot','offset','distance'].map(k => get(`[data-rope-${k}]`));
    let frame = null;
    let disposed = false;
    let shift = 0, gap = 1;
    let targetShift = 0, targetGap = 1;

    function paint() {
      const g = geometry(shift,gap);
      const delta = g.delta;
      world.setAttribute('transform', `rotate(${-g.q})`);
      relative.forEach(k => k.setAttribute('transform',`rotate(${-delta})`));
      // Leave both labels upright as their vectors rotate.
      [g.q, g.k, delta].forEach((a,i) => {
        const [x,y] = point(a,127);
        labels[i].setAttribute('x',x);
        labels[i].setAttribute('y',y+6);
      });
      // Two equal sweeps, measured from the zero-shift state at this gap.
      trails[0].setAttribute('d', shift ? arc(111,30,g.q) : '');
      trails[1].setAttribute('d', shift ? arc(116,30+delta,g.k) : '');
      const sweep = arc(39,0,delta);
      arcs.forEach(el => el.setAttribute('d',sweep));
      fans.forEach(el => el.setAttribute('d',sweep + ' L0 0Z'));

      // The x coordinate in q's frame equals the signed projection onto q.
      const [x,y] = point(delta,radius);
      shadow.setAttribute('x2',x);
      foot.setAttribute('cx',x);
      plumb.setAttribute('d', `M${x} ${y}V0`);
      square.setAttribute('d', `M${x} -10h${x>0 ? -10 : 10}v10`);
      pins[0].style.left = (100*g.m/21) + '%';
      pins[1].style.left = (100*g.n/21) + '%';
      const deg = a => Math.round(a) + '°';
      const equals = Math.abs(g.dot*1000 - Math.round(g.dot*1000)) < 1e-8 ? '=' : '≈';
      offset.value = String(Math.round(shift));
      slider.value = String(Math.round(gap));
      offset.setAttribute('aria-valuetext', offset.value + ' 格');
      slider.setAttribute('aria-valuetext', slider.value + ' 格');
      [Math.round(g.m), Math.round(g.n), deg(g.q), deg(g.k), deg(delta), equals, score(g.dot),
        offset.value+' 格', slider.value+' 格']
        .forEach((s,i) => text(numbers[i],s));
    }

    function explain(action, before) {
      const g = geometry(shift,gap);
      const difference = `${g.k}° − ${g.q}° = ${g.delta}°`;
      let copy;
      if (action === 'shift') {
        copy = `两个箭头都转了 ${Math.abs(g.q-before.q)}°。${difference}，夹角没变，金色投影仍是 ${score(g.dot)}。试着改变间距。`;
      } else if (action === 'offset') {
        copy = `间距 n − m = ${g.n} − ${g.m} = ${gap}。共同的转角相互抵消，夹角保持 ${g.delta}°，点积仍是 ${score(g.dot)}。`;
      } else if (action === 'key') {
        const lengths = `${score(before.dot)} → ${score(g.dot)}`;
        copy = `只有 k 多转了 15°。夹角从 ${before.delta}° 变为 ${g.delta}°，点积 ${lengths}。`;
      } else if (action === 'gap') {
        const sign = gap===4 ? '两支箭头垂直，投影缩成了一个点。再拉一格会怎样？'
          : gap>4 ? '投影落在 q 的反方向，点积为负。一起挪动两词试试。'
          : '投影落在 q 的正方向。把间距拉到 4 格，看看投影会落在哪里。';
        copy = `夹角 30° + ${gap} × 15° = ${g.delta}°。${sign}`;
      } else {
        copy = '把 q 转到水平，让 k 跟着转。金色线段是 k 在 q 轴上的投影。一起右移后，它会变短吗？';
      }
      text(msg,copy);
    }

    function controls() {
      text(shiftButton, targetShift === 10 ? '一起左移 10 格' : `一起右移 ${10-targetShift} 格`);
      keyButton.setAttribute('aria-disabled', String(targetGap === 9));
    }
    function stop() {
      if (frame !== null) window.cancelAnimationFrame(frame);
      frame = null;
    }
    function move(action) {
      if (disposed || (action === 'key' && targetGap === 9)) return;
      stop();
      // Interrupting one control must never animate both variables together.
      if (action === 'key') shift = targetShift;
      if (action === 'shift') gap = targetGap;
      const before = geometry(targetShift, targetGap);
      const fromShift = shift, fromGap = gap;
      if (action === 'shift') targetShift = targetShift === 10 ? 0 : 10;
      if (action === 'key') targetGap++;
      if (action === 'gap' || action === 'offset') {
        targetShift = Math.max(0,Math.min(10,Math.round(Number(offset.value)) || 0));
        targetGap = Math.max(1,Math.min(9,Math.round(Number(slider.value)) || 1));
      }
      if (action === 'reset') { targetGap=1; targetShift=0; }
      controls();
      const finish = () => {
        frame = null;
        shift = targetShift;
        gap = targetGap;
        paint();
        explain(action,before);
      };
      if (action === 'gap' || action === 'offset' || action === 'reset' || !window.requestAnimationFrame ||
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        finish();
        return;
      }
      const duration = action === 'shift' ? 480 + 137*Math.abs(targetShift-fromShift) : 490;
      let start;
      function tick(now) {
        if (disposed) return;
        if (start === undefined) start = now;
        const t = Math.min(1,Math.max(0,(now-start)/duration));
        if (t===1) { finish(); return; }
        const u = t*t*(3-2*t);
        shift = fromShift + u*(targetShift-fromShift);
        gap = fromGap + u*(targetGap-fromGap);
        paint();
        frame = window.requestAnimationFrame(tick);
      }
      frame = window.requestAnimationFrame(tick);
    }

    const onShift = () => move('shift');
    const onKey = () => move('key');
    const onGap = () => move('gap');
    const onOffset = () => move('offset');
    const onReset = () => move('reset');
    shiftButton.addEventListener('click',onShift);
    keyButton.addEventListener('click',onKey);
    resetButton.addEventListener('click',onReset);
    slider.addEventListener('input',onGap);
    offset.addEventListener('input',onOffset);
    controls();
    paint();
    explain('start');
    return () => {
      disposed = true;
      stop();
      shiftButton.removeEventListener('click',onShift);
      keyButton.removeEventListener('click',onKey);
      resetButton.removeEventListener('click',onReset);
      slider.removeEventListener('input',onGap);
      offset.removeEventListener('input',onOffset);
    };
  }
  window.COURSE_MOTION = {mount};
})();
