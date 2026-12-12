// Orthographic slicing model for the same channel, open down or open up.
// No physics are inferred from the assumed dimensions of this illustration.
(() => {
  'use strict';
  const layers = 10;
  const walls = [[-8,-4],[4,8]], solid = [[-8,8]];
  const depth = 4;
  const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
  const pct = n => Number(n.toFixed(2));
  function mount(host) {
    host.innerHTML = `<div class="slice-kit">
      <div class="slice-menu" role="group" aria-label="底座在台面上的朝向">
        <button type="button" data-side="down" aria-pressed="true">开口朝下</button>
        <button type="button" data-side="up" aria-pressed="false">开口朝上</button>
        <span class="slice-count"></span>
      </div>
      <div class="slice-plate">
        <svg viewBox="0 0 500 345" tabindex="0" role="slider" aria-label="水平拖动或按左右键旋转观察" aria-valuemin="-55" aria-valuemax="55">
          <g class="slice-grid"></g><g class="slice-outline"></g><g class="slice-built"></g>
        </svg>
        <div class="slice-hint" aria-hidden="true">↔ 左右拖动可旋转</div>
      </div>
      <div class="slice-controls">
        <button type="button" class="slice-play" aria-pressed="false">逐层播放</button>
        <input aria-label="查看底座的打印层" type="range" min="1" max="10" value="7">
        <button type="button" class="slice-target">跳到第 7 层</button>
      </div>
      <div class="slice-readout" role="status" aria-atomic="true"></div>
      <div class="slice-legend"><span>已有承托</span><span>跨越空隙</span></div>
      <small>底座简化成 10 层，顶面的线条表示铺料方向。桥接能跨多远、下垂多少，需要用试片测定。</small>
    </div>`;
    const find = sel => host.querySelector(sel);
    const svg = find('svg'), drawing = find('.slice-built'), slider = find('input');
    const play = find('.slice-play'), count = find('.slice-count'), info = find('.slice-readout');
    const quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
    let angle = 29, layer = 7, up = false, fraction = 1, frame, paused = false;
    let cos, sin, lastLayer, pressed;
    // 1 unit across the footprint, 0.9 per layer. Camera faces the +y side.
    const transform = (x,y,z) => [
      pct(250+18*(cos*x-sin*y)),
      pct(248+18*((sin*x+cos*y)*.42-z*.9*Math.sqrt(1-.42*.42)))
    ];
    const points = list => list.map(p=>transform(...p).join(',')).join(' ');
    const face = (color,...pts) => `<polygon class="slice-${color}" points="${points(pts)}"/>`;
    const edge = (color,...pts) => `<polyline class="slice-${color}" points="${points(pts)}"/>`;

    function project() {
      cos=Math.cos(Math.PI*angle/180);
      sin=Math.sin(Math.PI*angle/180);
      svg.setAttribute('aria-valuenow',String(angle));
      svg.setAttribute('aria-valuetext',angle === 0?'正面':(angle>0?'右侧 ':'左侧 ')+Math.abs(angle)+' 度');
      let grid = face('platform',[-10,-6,0],[10,-6,0],[10,6,0],[-10,6,0]);
      for(let x=-10;x<=10;x+=2) grid+=edge('rule',[x,-6,0],[x,6,0]);
      for(let y=-6;y<=6;y+=2) grid+=edge('rule',[-10,y,0],[10,y,0]);
      find('.slice-grid').innerHTML=grid;
      const profile = [[-8,0],[-4,0],[-4,6],[4,6],[4,0],[8,0],[8,10],[-8,10],[-8,0]];
      const ring = y=>profile.map(([x,z])=>[x,y,up?layers-z:z]);
      const near=ring(depth), far=ring(-depth);
      find('.slice-outline').innerHTML=edge('ghost',...near)+edge('ghost',...far)
        +near.slice(0,-1).map((p,i)=>edge('ghost',p,far[i])).join('');
    }

    // Scan from front to back so a partial layer always has a supported
    // floor on each side in the same XY coordinates as the layer below it.
    function deposit(start,end,k,f,bridge,top) {
      const back = depth-2*depth*f;
      const side = sin>0?end:start;
      let body = face('front',[start,depth,k-1],[end,depth,k-1],[end,depth,k],[start,depth,k]);
      body += face('side',[side,depth,k-1],[side,back,k-1],[side,back,k],[side,depth,k]);
      if(bridge) body += face('air-front',[-4,depth,k-1],[4,depth,k-1],[4,depth,k],[-4,depth,k]);
      body += face('top',[start,back,k],[end,back,k],[end,depth,k],[start,depth,k]);
      if (bridge) body+=face('air-top',[-4,back,k],[4,back,k],[4,depth,k],[-4,depth,k]);
      if(top) {
        for(let y=depth-.24;y>back;y-=.55) {
          body+=edge('bead',[start,y,k],[end,y,k]);
          if(bridge) body+=edge('span',[-4,y,k],[4,y,k]);
        }
      }
      return body;
    }

    function draw() {
      let built = '';
      for (let k=1;k<=layer;k++) {
        const filled=up ? k<=4 : k>6;
        const limits = filled ? solid : walls;
        for(const [a,b] of sin>=0?limits:[...limits].reverse()) {
          built += deposit(a,b,k,k===layer?fraction:1,!up && k===7,k===layer);
        }
      }
      drawing.innerHTML=built;
      if (lastLayer === layer) return;
      lastLayer=layer;
      slider.value=String(layer);
      count.textContent='第 '+layer+' / '+layers+' 层';
      let label;
      if(up) {
        label = layer===1?'从一整片底面开始，第一层直接铺在平台上。':
          layer<=4?'底部连续。新铺的每一条线下方都有上一层。':
          '两边在实心底板上继续长高，槽口保持开放。中间没有需要跨越空隙的料道。';
      } else {
        label = layer<=6?'两侧各长一面墙。试着把滑块推到第 7 层，留意第一条连起两面墙的线。':
          layer===7?'第 7 层第一次封住槽顶。橙色料道只有两端有墙托住，翻过底座再看同一层。':
          '第 7 层已经搭好桥，后面的料道能落在上一层。橙色细线标出第一次跨越的位置。';
      }
      info.textContent = label;
      slider.setAttribute('aria-valuetext',count.textContent+(up?'，开口朝上':'，开口朝下'));
    }

    function pause(hold=false) {
      if(frame!=null) window.cancelAnimationFrame(frame);
      frame=null;
      paused=hold;
      play.setAttribute('aria-pressed','false');
      play.textContent=quiet.matches?(layer===layers?'回到首层':'下一层'):hold?'继续播放':layer===layers?'重新播放':'逐层播放';
    }
    function seek(k) {
      layer=k;
      fraction=1;
      pause();
      draw();
    }
    function start() {
      if(frame!=null) { pause(true); return; }
      if(quiet.matches) { seek(layer%layers+1); return; }
      // Start on the bed when first opened on the bridge. Resume in place
      // after a pause so the top span can be inspected half way through.
      let lastTime;
      if(!paused) {
        layer=layer===layers || layer===7 ? 1 : layer+1;
        fraction=.01;
      }
      paused=false;
      play.setAttribute('aria-pressed','true');
      play.textContent='暂停';
      function tick(time) {
        if(!host.isConnected || quiet.matches) { seek(layer); return; }
        const dt = lastTime==null?0:Math.min(80, time-lastTime);
        lastTime=time;
        const duration = layer===7&&!up?2300:650;
        if(fraction>=1) {
          if(layer>=layers) { seek(layers);return; }
          layer++;
          fraction=.01;
        }
        fraction=Math.min(1,fraction+dt/duration);
        draw();
        frame=window.requestAnimationFrame(tick);
      }
      frame=window.requestAnimationFrame(tick);
    }
    function rotate(next) {
      angle=clamp(Math.round(next),-55,55);
      project();draw();
    }
    function keys(e) {
      const next = {ArrowLeft:angle-5,ArrowDown:angle-5,ArrowRight:angle+5,ArrowUp:angle+5,Home:-55,End:55};
      if(!Object.hasOwn(next,e.key)) return;
      e.preventDefault();
      rotate(next[e.key]);
    }
    function down(e) {
      if(e.button!==0 || !e.isPrimary) return;
      pressed={start:angle,x:e.clientX};
      svg.setPointerCapture(e.pointerId);
    }
    function slide(e) {
      if(pressed && e.isPrimary) rotate(pressed.start+110*(e.clientX-pressed.x)/svg.getBoundingClientRect().width);
    }
    function upPointer() { pressed=null; }
    function setSide(event) {
      const button=event.target.closest('button');
      if(!button) return;
      up=button.dataset.side==='up';
      host.querySelectorAll('[data-side]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      project(); lastLayer=null; seek(layer);
    }
    const cleanups=[];
    function on(node,name,fn) {
      node.addEventListener(name,fn);
      cleanups.push(()=>node.removeEventListener(name,fn));
    }
    on(find('.slice-menu'),'click',setSide);
    on(slider,'input',()=>seek(+slider.value));
    on(play,'click',start);
    on(find('.slice-target'),'click',()=>seek(7));
    on(svg,'keydown',keys);
    on(svg,'pointerdown',down);
    on(svg,'pointermove',slide);
    on(svg,'lostpointercapture',upPointer);
    on(document,'visibilitychange',()=> { if(document.hidden && frame!=null) pause(true); });
    if(quiet.addEventListener) on(quiet,'change',()=>seek(layer));
    project();
    seek(layer);
    return ()=>{ pause(); cleanups.forEach(fn=>fn()); };
  }
  window.COURSE_MOTION={mount};
})();
