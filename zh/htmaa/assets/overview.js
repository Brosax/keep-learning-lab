(() => {
  // A single oblique projection keeps the apertures, standoffs and board registered.
  const posts = [[18,18], [192,18], [18,110], [192,110]];
  const holes = (r, fill) => posts.map(([x, y]) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');
  const annotations = [
    ['装好后，手一遮会发生什么？', '遮住圆形采光孔，看看长条灯窗。再把外壳分层，追踪光线、传感器和指示灯之间的关系。', '08', '光照读数怎样变成稳定状态'],
    ['盖板 · 两处开口各有用途', '左边的圆孔让光落在传感器上，右边的长窗让人看到灯光。点“合上”，再遮住采光孔试试。若改变盒宽，哪些尺寸应跟着移动？', '01', '用约束找回孔位'],
    ['电路板 · 顺着信号读', '沿着铜色走线找一圈。左侧传感器读光照，中间的控制器判断状态，右侧的指示灯给人反馈。把盖板放回去，检查两处开口。', '05', '把功能关系画成电路'],
    ['底座 · 四个支点', '四个支点托住电路板，让背面的焊点离开底面。即使俯视图完全对齐，板底的元件也可能先碰到壳体。侧面还该留出多少空间？', '13', '检查装配余量和供电']
  ];
  const layer = (i, y, body) => `<g class="part-${i}"><g transform="matrix(1 .34 -.8 .5 175 ${y})">${body}</g></g>`;
  // A vertical edge in projected space is an offset (0.8d, d) on this plane.
  const sides = (depth, left, right) => `<path d="M0 128H210l${.8*depth} ${depth}H${.8*depth}Z" fill="${left}"/>
    <path d="M210 0V128l${.8*depth} ${depth}V${depth}Z" fill="${right}"/>`;
  function mount(host) {
    host.innerHTML = `<section class="bench" aria-labelledby="box-title">
      <figure>
        <svg viewBox="0 0 456 419" role="img" aria-labelledby="box-desc">
          <title id="box-desc">桌面光照提示器，可展开为带采光孔的盖板、控制板和四点支撑底座。</title>
          <defs>
            <pattern id="box-grid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M0 18V0H18" stroke="#799691" fill="none" stroke-opacity=".22"/></pattern>
          </defs>
          <rect width="456" height="419" fill="url(#box-grid)"/>
          <g class="box-layers" stroke="#2b4546" stroke-width="1.7" stroke-linejoin="round">
            ${layer(3,241,`${sides(23,'#c18346','#a86934')}
              <path d="M0 0H210V128H0Z" fill="#e2b675"/>
              <path d="M6 6H204V122H6Z" fill="#f3d9aa"/>
              ${holes(10, '#ba792f')}${holes(5, '#684627')}`)}
            <g class="box-guides" fill="none" stroke-dasharray="4 5" stroke-width="1.4" stroke="#80512f">
            ${posts.map(([x,y])=>`<path d="M${175+x-.8*y} ${27+.34*x+.5*y}v214"/>`).join('')}</g>
            ${layer(2,133,`${sides(7,'#28695d','#114b41')}
              <rect width="210" height="128" rx="6" fill="#478971"/>
              ${holes(7, '#caa263')}${holes(3,'#27393a')}
              <g fill="none" stroke="#f8d476" stroke-width="3">
                <path d="M46 64H89M40 69V88H88M120 59H162M121 71H166M55 59V32H99V42"/>
                <path d="M117 84V106H160V91H170M111 41V19H151"/>
              </g>
              <rect x="83" y="39" width="44" height="48" rx="3" fill="#1e3536"/>
              ${Array.from({length:6}, (_, i) => `<path d="M79 ${45+i*7}h8M123 ${45+i*7}h8" stroke="#e8e4d6" stroke-width="4"/>`).join('')}
              <circle cx="92" cy="48" r="3" fill="#afbec1"/>
              <circle cx="44" cy="64" r="16" fill="#f4dcaa"/>
              <path d="M36 58h13l-12 6h13l-12 6h13" fill="none" stroke="#995129" stroke-width="3"/>
              <rect x="151" y="55" width="26" height="18" rx="3" fill="#ffe38d"/>
              <rect x="151" y="57" width="5" height="14" fill="#e7e8d1"/>
              <rect x="172" y="57" width="5" height="14" fill="#e7e8d1"/>`)}
            ${layer(1,27,`${sides(18,'#c49a60','#a97644')}
              <path d="M0 0H210V128H0Z" fill="#ffebc5"/>
              ${holes(5, '#9e8059')}
              <path d="M12 38H198M12 91H198" stroke="#d7bb8b" stroke-width="1.2" stroke-dasharray="4 4"/>
              <circle cx="44" cy="64" r="16" fill="#624f3c"/>
              <circle class="aperture" cx="44" cy="64" r="11" fill="#eed397"/>
              <rect x="142" y="55" width="44" height="18" rx="9" fill="#826442"/>
              <rect x="145" y="58" width="38" height="12" rx="6" fill="#cbc0aa" class="window-light"/>
              <g stroke="#c89d60" stroke-width="4">${Array.from({length:4}, (_, i) => `<path d="M${90+i*9} 57v14"/>`).join('')}</g>`)}
          </g>
          <g class="bench-labels" fill="#203d3d" text-anchor="end">
            ${['盖板','电路板','底座'].map((name,i)=>`<g transform="translate(0 ${i*107})"><path d="M330 95l31 -35h70" stroke="#436361" fill="none"/><text x="429" y="52">${name}</text></g>`).join('')}
          </g>
        </svg>
        <figcaption>桌面光照提示器 · 结构示意</figcaption>
      </figure>
      <div class="bench-card">
        <h2 id="box-title">拆开一台桌面提示器</h2>
        <div class="bench-tabs" role="group" aria-label="查看装配层">
          ${['合上','盖板','电路板','底座'].map((text,i) => `<button type="button" data-layer="${i}">${text}</button>`).join('')}
        </div>
        <div class="bench-explain" role="status"></div>
        <button type="button" class="bench-cover" aria-pressed="false">遮住采光孔</button>
        <p class="origin">站内设计示例，按 MIT 的 CAD、电子设计和系统集成专题拆解。图中省略电源和部分连接。</p>
      </div>
    </section>`;
    const box = host.querySelector('.bench');
    const buttons = [...host.querySelectorAll('[data-layer]')];
    const cover = host.querySelector('.bench-cover');
    const note = host.querySelector('.bench-explain');
    let layerIndex = 1, dark = false;
    function inspect() {
      const [heading, text, next, action] = annotations[layerIndex];
      buttons.forEach((button, i) => button.setAttribute('aria-pressed',String(i===layerIndex)));
      box.dataset.view = layerIndex;
      box.classList.toggle('covered', dark);
      cover.hidden = layerIndex !== 0;
      cover.textContent = dark ? '移开遮挡' : '遮住采光孔';
      cover.setAttribute('aria-pressed', String(dark));
      note.innerHTML = `<h3>${heading}</h3><p>${text}</p>
        ${!layerIndex ? `<p class="bench-state">${dark ? '光照偏暗，提示灯亮起。' : '光照充足，提示灯熄灭。'}</p>` : ''}
        <a class="open-lesson" href="#lesson-${next}">第 ${next} 讲 · ${action} ↗</a>`;
    }
    buttons.forEach((button, i) => button.addEventListener('click', () => { layerIndex = i; dark = false; inspect(); }));
    cover.addEventListener('click', () => { dark = !dark; inspect(); });
    inspect();
  }

  window.COURSE_OVERVIEW = {mount};
})();
