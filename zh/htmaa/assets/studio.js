/* MAS.863 · original, offline workbenches. All dimensions and samples are examples.
   An activity owns its controls. Updating a drawing never replaces the focused control. */
(() => {
  'use strict';

  const dark = 'var(--fab-dark)', dim = 'var(--fab-dim)', sheet = 'var(--fab-sheet)', rule = 'var(--fab-rule)';
  const teal = 'var(--fab-a)', mint = 'var(--fab-a-soft)', copper = 'var(--fab-b)', peach = 'var(--fab-b-soft)';
  const blue = 'var(--fab-c)', sky = 'var(--fab-c-soft)', none = 'none';
  const line = (x1,y1,x2,y2,stroke=dim,width=2,dash='') =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
  const rect = (x,y,w,h,fill=sheet,stroke=none,r=0,width=2) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const circle = (x,y,r,fill,stroke=none,width=2) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const path = (d,stroke=dark,fill=none,width=2,dash='') =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
  const label = (x,y,title,color=dark,anchor='middle',size=18) =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="600" fill="${color}">${title}</text>`;
  const move = (body,dx=0,dy=0) =>
    `<g class="fab-travel" style="--fab-dx:${dx}px;--fab-dy:${dy}px">${body}</g>`;
  const ticks = (count,fn) => Array.from({length: count}, (_,i) => fn(i)).join('');
  const cap = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
  const signed = (n,dec=2) => (n>0?'+':'')+n.toFixed(dec);
  const scene = '<div class="fab-view"></div>';
  // Pointer targets duplicate labelled buttons so every action works by keyboard.
  const hit = (id,value,x,y,width,height) =>
    `<rect class="fab-hit" data-fab="${id}" data-val="${value}" x="${x}" y="${y}" width="${width}" height="${height}" fill="transparent"/>`;
  const reading = '<div class="fab-readout" role="status" aria-atomic="true"><strong></strong><p></p></div>';
  const panel = body => `<div class="fab-controls">${body}</div>`;
  const actions = body => `<div class="fab-actions">${body}</div>`;
  const action = (id,title,cls='') =>
    `<button type="button" class="${cls}" data-fab="${id}">${title}</button>`;
  const choices = (id,title,items) =>
    `<div class="fab-line"><span>${title}</span><div class="fab-options" role="group" aria-label="${title}">
      ${items.map(([value,name])=>`<button type="button" data-fab="${id}" data-val="${value}" aria-pressed="false">${name}</button>`).join('')}
    </div></div>`;
  const slider = (id,title,min,max,step,value) =>
    `<label class="fab-range" for="fab-${id}">${title}<output for="fab-${id}"></output>
      <input id="fab-${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-fab="${id}"></label>`;
  const caption = text => `<p class="fab-caption">${text}</p>`;
  const save = (filename,type,content) => {
    const blob = new Blob([content],{type:type+';charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  function bench(host,prompt,layout) {
    host.innerHTML = `<div class="fab-bench"><p>${prompt}</p>${layout}</div>`;
    const find = css => host.querySelector(css);
    const view = find('.fab-view'), readout = find('.fab-readout');
    return {
      find,
      draw(height,title,body) {
        view.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 ${height}" role="img" aria-label="${title}">${body}</svg>`;
      },
      report(result,explanation,alert=false) {
        readout.classList.toggle('fab-alert',alert);
        readout.querySelector('strong').textContent = result;
        readout.querySelector('p').textContent = explanation;
      },
      press(id,selected) {
        host.querySelectorAll(`button[data-fab="${id}"]`).forEach(button => {
          button.setAttribute('aria-pressed',String(button.dataset.val===String(selected)));
        });
      },
      position(id,desc) {
        find(`output[for="fab-${id}"]`).textContent = desc;
        find(`#fab-${id}`).setAttribute('aria-valuetext',desc);
      },
      handle(callback) {
        const handle = event => {
          const el = event.target.closest('[data-fab]');
          if (!el || !host.contains(el)) return;
          const range = el.tagName==='INPUT';
          if ((event.type==='input') !== range) return;
          callback(el.dataset.fab,range ? Number(el.value) : el.dataset.val,el);
        };
        host.addEventListener('click',handle);
        host.addEventListener('input',handle);
        return () => {
          host.removeEventListener('click',handle);
          host.removeEventListener('input',handle);
        };
      }
    };
  }

  // The graph is redrawn on each sample, so capture on the stable wrapper.
  // Native sliders and the step buttons remain usable without pointer events.
  function dragAxis(ui,change) {
    const view=ui.find('.fab-view');
    let active;
    view.classList.add('fab-adjust');
    function sample(event) {
      if(event.pointerId!==active) return;
      const bounds=view.querySelector('svg').getBoundingClientRect();
      if(bounds.width) change((event.clientX-bounds.left)/bounds.width*480);
    }
    view.addEventListener('pointerdown',event=>{
      if(!event.isPrimary || event.button!==0) return;
      active=event.pointerId;
      view.setPointerCapture(active);
      sample(event);
    });
    view.addEventListener('pointermove',sample);
    view.addEventListener('lostpointercapture',()=>{active=undefined;});
  }

  // 01 · The housing always follows W. With the constraint removed, the right
  // holes keep their original coordinate while the right standoffs move.
  function housing(host) {
    const ui = bench(host,'把 80 mm 的面板改宽，先看右侧两根虚线。试着合盖，再把孔心约束到右边缘。',
      scene+panel(
        choices('width','外壳宽度',[[80,'80 mm'],[92,'92 mm'],[104,'104 mm']])+
        choices('align','右侧孔位',[[0,'锁定坐标'],[1,'距右边 6 mm']])+
        choices('open','装配视图',[[1,'分开看'],[0,'合盖']])
      )+reading+actions(action('download','下载面板 SVG ↓'))+
      caption('导出当前轮廓和四个固定孔，可在矢量软件中检查尺寸。开口、材料与公差需另行设计。'));
    const state = {width:80,align:0,open:1};
    const rightX = () => state.align ? state.width - 6 : 74;
    const holes = () => [[6,6],[rightX(),6],[6,38],[rightX(),38]];
    function paint(oldGap) {
      const W = state.width, H = 44, gap = state.open ? 88 : 0;
      const miss = W-6-rightX();
      ui.press('width',W);
      ui.press('align',state.align);
      ui.press('open',state.open);
      // Oblique projection. Each drawing uses the same millimetre coordinates.
      const x0 = (480-(W*3.2+H*1.35))/2, top = 143-gap;
      const point = (x,y,z=0) => [x0+3.2*x+1.35*(H-y),143+1.65*y-z];
      const slab = (z,h,a,b,c) => {
        const p = (x,y,v=0) => point(x,y,z-v).join(' ');
        return path(`M${p(0,H)}L${p(W,H)}L${p(W,H,h)}L${p(0,H,h)}Z`,teal,b)+
          path(`M${p(W,H)}L${p(W,0)}L${p(W,0,h)}L${p(W,H,h)}Z`,teal,c)+
          path(`M${p(0,0)}L${p(W,0)}L${p(W,H)}L${p(0,H)}Z`,teal,a);
      };
      let base = slab(-14,28,mint,mint,teal);
      const project = z => `matrix(3.2 0 -1.35 1.65 ${x0+1.35*H} ${143-z})`;
      base += `<g transform="${project(-14)}">`+
        rect(16,8,W-32,28,teal,dark,2,.55)+rect(22,14,15,12,dark,sheet,1,.4)+
        ticks(4,i=>rect(42,12+5*i,10,2,mint,none,0))+
        circle(W-24,22,4,peach,copper,.65)+'</g>';
      let guides = '';
      for (const [x,y] of holes()) {
        const post = x===6 ? x : W-6;
        const [u,v] = point(post,y), color = x===post ? teal : copper;
        base += rect(u-7,v,14,14,peach,copper,2,1.3)+circle(u,v,6,peach,copper);
        if (state.open) guides += line(u,v,u,v-gap,color,1.7,'5 4');
        if (post!==x) guides += circle(u,v-gap,6,peach,copper,2)+line(u,v-gap,u-miss*3.2,v-gap,copper,2.4,'4 3');
      }
      const plate = slab(gap,6,sheet,mint,teal)+`<g transform="${project(gap)}">`+
        holes().map(([x,y])=>circle(x,y,1.8,!state.open && (x===6||!miss)?teal:dark,dark,.55)).join('')+
        path(`M12 22H${Math.min(68,W-12)}`,rule,none,.4,'2 2')+'</g>';
      const start = point(0,0)[0], end = point(W,0)[0];
      const dims = line(start,top-13,end,top-13,dim,1.4)+
        line(start,top-19,start,top-6)+line(end,top-19,end,top-6)+
        label((start+end)/2,top-22,`${W} × 44 mm`);
      ui.draw(293,`面板宽 ${W} 毫米。右孔与安装柱横向相差 ${miss} 毫米。`,
        base+move(plate+dims,0,gap-(oldGap??gap))+guides+
        label(240,280,miss ? `右列偏差  ${miss} mm` : '四个孔心对准安装柱',miss?copper:teal));
      ui.report(`横向孔距 ${rightX()-6} mm · 右边距 ${W-rightX()} mm`,
        miss ? `右列留在 x = ${rightX()} mm，安装柱已经到了 x = ${W-6} mm。橙色圆点标出缺孔的位置。改为距右边 6 mm 再试。` :
          state.align ? '试着再换一次宽度。右列与安装柱一起移动，左列不动。改变尺寸也能维持这种关系，就是约束的作用。' :
            '宽度正好是最初的 80 mm，两种画法看不出区别。改到 92 mm，让两者的差别显现出来。',!!miss);
    }
    paint();
    return ui.handle((key,val)=>{
      if (key==='download') {
        const w = state.width;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="44mm" viewBox="0 0 ${w} 44">
  <title>提示器面板 · ${w} × 44 mm · 站内几何练习</title>
  <desc>原点在左上角。孔径 3.6 mm，右孔心 x = ${rightX()} mm。仅供几何检查。</desc>
  <g fill="none" stroke="#075b54" stroke-width="0.15">
    <rect x="0" y="0" width="${w}" height="44"/>
    ${holes().map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.8"/>`).join('\n    ')}
  </g>
</svg>`;
        save(`panel-${w}mm-x${rightX()}.svg`,'image/svg+xml',svg);
        return;
      }
      const oldGap=state.open?88:0;
      state[key]=Number(val);
      paint(oldGap);
    });
  }

  // 02 · Integer hundredths of a millimetre avoid rounding the target band.
  function coupon(host) {
    const widths = [272,278,284,290,296], names = 'ABCDE';
    const ui = bench(host,'点图中的槽，把未经切窄的板边插进去。目标间隙为 0.04 至 0.08 mm，五个槽的切缝宽度都取 0.16 mm。',
      scene+panel(
        choices('sheet','板材实厚',[[300,'A 批 3.00'],[306,'B 批 3.06'],[318,'C 批 3.18']])+
        choices('slot','试插位置',widths.map((w,i)=>[i,names[i]+' 槽']))
      )+reading+caption('图中标注为设计槽宽，单位 mm。剖面放大了间隙，手感还要用同批材料复核。'));
    const fmt = n => (n/100).toFixed(2);
    let sheetWidth=300, slot=2;
    function paint() {
      ui.press('sheet',sheetWidth);
      ui.press('slot',slot);
      const w=widths[slot], final=w+16, gap=final-sheetWidth;
      const match = gap>=4 && gap<=8;
      const color=match?teal:copper;
      const center=i=>64+88*i;
      let body=rect(18,46,444,91,mint,teal,3);
      body+=ticks(5,i=>{
        const c=center(i), width=(widths[i]+16)*.14;
        return rect(c-width/2,44,width,49,sheet)+
          path(`M${c-width/2} 46v47h${width}V46`,i===slot?color:teal,none,i===slot?4:2)+
          label(c,122,fmt(widths[i]),i===slot?color:dark)+label(c,29,names[i],i===slot?color:dim);
      });
      const c=center(slot), board=sheetWidth*.14;
      body+=rect(c-board/2,34,board,58,match?mint:peach,color,2,2.5);
      body+=ticks(5,i=>hit('slot',i,center(i)-43,4,86,134));
      const inner=115+gap*1.5;
      body+=rect(24,178,216-inner,55,mint,teal,2)+rect(240+inner,178,216-inner,55,mint,teal,2)+
        rect(125,162,230,60,match?mint:peach,color,1)+label(240,198,`板厚 ${fmt(sheetWidth)}`,color);
      if (gap<0) body+=rect(240-inner,178,115-inner,44,copper)+rect(355-(115-inner),178,115-inner,44,copper);
      body+=line(240-inner,246,240+inner,246)+
        line(240-inner,238,240-inner,252)+line(240+inner,238,240+inner,252)+label(240,272,`切后槽宽 ${fmt(final)}`);
      ui.draw(290,`${names[slot]} 槽设计宽 ${fmt(w)}，切后 ${fmt(final)}，与板厚相差 ${fmt(gap)} 毫米`,body);
      ui.report(`${fmt(w)} + 0.16 − ${fmt(sheetWidth)} = ${fmt(gap)} mm`,
        match ? '间隙落在目标区间。保持这个槽，换另一批板材再试。' :
        sheetWidth===318 && slot===4 ? '最宽的 E 槽仍有干涉。下一轮可将中心槽设为 3.18 + 0.06 − 0.16 = 3.08 mm。' :
        gap>8 ? '间隙偏大。下一次向左试一个更窄的槽。' :
        (gap<0?'橙色实条标出干涉。':'没有干涉，但还没留够间隙。')+'下一次往右试，把槽宽增加 0.06 mm。',!match);
    }
    paint();
    return ui.handle((key,val)=>{
      if (key==='sheet') sheetWidth=Number(val);
      else slot=Number(val);
      paint();
    });
  }

  // 03 · Each sample is a real button. The lower trace is a stateful filter,
  // not just a shifted copy of the input.
  function buttonTrace(host) {
    const start=[1,1,0,1,0,1,0,0,0,0,1,1,1];
    let samples=start.slice(), n=3;
    const ui=bench(host,'下方每个小格上排是毫秒，下排是输入电平。点一下第 3 ms 的格子把它改成 0，观察第二条波形从何时开始变低。',
      scene+panel('<div class="fab-samples" role="group" aria-label="每毫秒的输入，按下切换高低电平">'+
        ticks(13,i=>`<button type="button" data-fab="bit" data-val="${i}"><small>${i}</small><b></b></button>`)+'</div>'+
        choices('count','连续样本',ticksArray(5).map(v=>[v,`${v} 个`])))+
      reading+actions(action('reset','恢复初始波形','fab-plain')));
    function paint() {
      let stable=1, previous=1, run=0;
      const falls=[], presses=[];
      const filtered=samples.map((v,i)=>{
        if (!v && previous) falls.push(i);
        run = v===previous ? run+1 : 1;
        if (run>=n && v!==stable) {
          stable=v;
          if (!stable) presses.push(i);
        }
        previous=v;
        return stable;
      });
      const px=i=>78+i*29;
      function trace(data,events,y,name,tone) {
        const pos=i=>y+44*(1-data[i]);
        const pathData=`M${px(0)} ${pos(0)}`+ticks(13,i=>`V${pos(i)}H${px(i+1)}`);
        return label(16,y+25,name,tone,'start',17)+label(60,y+5,'1',dim)+label(60,y+48,'0',dim)+
          line(px(0),y,px(13),y,rule)+line(px(0),y+44,px(13),y+44,rule)+path(pathData,tone,none,3)+
          events.map(i=>circle(px(i),pos(i),6,tone,sheet,1.5)).join('');
      }
      const show=items=>items.length?items.join('、')+' ms':'无';
      const body=label(75,28,'●  下降沿',copper,'start',16)+label(453,28,'每格 1 ms',dim,'end',16)+
        ticks(14,i=>line(px(i),42,px(i),216,rule,1,'4 4'))+
        trace(samples,falls,57,'原始',copper)+trace(filtered,presses,153,'稳定',teal)+
        ticks(13,i=>label(px(i)+7,239,String(i),dim,'middle',16));
      ui.draw(255,`原始下降沿 ${show(falls)}。稳定状态确认按下 ${show(presses)}。`,body);
      ui.press('count',n);
      samples.forEach((v,i)=>{
        const btn=ui.find(`[data-fab="bit"][data-val="${i}"]`);
        btn.querySelector('b').textContent=v;
        btn.setAttribute('aria-label',`第 ${i} 毫秒，${v?'高':'低'}电平 ${v}。点击反转`);
        btn.setAttribute('aria-pressed',String(!v));
      });
      ui.report(`原始下降沿 ${falls.length} 次 · 确认按下 ${presses.length} 次`,
        `原始下降沿出现在 ${show(falls)}，确认按下时刻为 ${show(presses)}。`+
        (presses.length ? `连续 ${n} 个样本首尾相隔 ${n-1} ms。松开也需要通过同样的确认。` :
          '没有一段连续的低电平达到样本门槛，试着延长按压或降低门槛。'));
    }
    paint();
    return ui.handle((key,val)=>{
      if (key==='bit') samples[val]=1-samples[val];
      if (key==='count') n=Number(val);
      if (key==='reset') { samples=start.slice(); n=3; }
      paint();
    });
  }

  function ticksArray(n) { return Array.from({length:n},(_,i)=>i+1); }

  // 04 · A reduced cross-section separates measured segments from an inferred cap.
  function scan(host) {
    let seen=false, patched=false;
    const ui=bench(host,'上面和两侧都扫到了，底座一直平放在桌上。先试自动补面，再翻过来补扫，看看软件画出的底边少了什么。',
      scene+actions(action('patch','自动补面')+action('flip','翻面补扫','fab-do')+action('reset','回到初扫','fab-plain'))+
      reading+caption('青色点为已观察到的轮廓采样，橙色虚线为估计面。这里只追踪一个截面，真实扫描还需视角重叠与配准。'));
    function paint() {
      const row=(x,y,n,dx,dy,color=teal)=>ticks(n,i=>circle(x+dx*i,y+dy*i,4.4,color,sheet,1));
      let body=label(240,27,'底座横截面 · 50 mm',dark)+
        path('M90 190V63H390V190',teal,none,3)+row(90,63,16,20,0)+row(90,82,7,0,18)+row(390,82,7,0,18);
      if (patched) body+=line(90,190,390,190,copper,3,'7 5');
      if (seen) {
        body+=move(path('M90 190H210V172H270V190H390',teal,none,3)+
          row(90,190,7,20,0)+row(270,190,7,20,0)+row(210,172,4,20,0),0,13)+
          path('M239 172L275 126H360',blue)+label(358,116,'槽深 3 mm',blue,'end')+
          label(240,246,patched?'虚线封住了原有的穿线槽':'底面多出一道穿线槽',teal);
      } else {
        body+=rect(43,198,394,22,rule)+ticks(17,i=>line(52+i*22,217,63+i*22,203,dim,1.3))+
          label(240,249,patched?'平底是算法推测的':'桌面挡住了底面',patched?copper:dim);
      }
      const status = seen?'已补扫 · 发现 3 mm 深的槽':patched?'网格闭合 · 底面仍未观测':'底面缺测 · 不能确定槽深';
      ui.draw(271,status,body);
      ui.find('[data-fab="flip"]').disabled=seen;
      ui.find('[data-fab="patch"]').disabled=patched;
      ui.find('[data-fab="patch"]').textContent=seen&&!patched?'叠加原补面假设':'自动补面';
      ui.report(status,seen ?
        '补扫区的轮廓向内凹进 3 mm。用量具再次核对，再决定穿线槽能否容下线缆。'+(patched?'原先的平面会堵住这道槽。':'可叠加当初的平底假设来比较。') :
        patched ? '软件把两端直接连起来，模型看似完整。翻过来观察，检验这条边究竟是不是平的。' :
        '上面和两侧已采样，下面的形状未知。试试让软件直接连接底边两端。',!seen && patched);
    }
    paint();
    return ui.handle(key=>{
      if (key==='flip') seen=true;
      if (key==='patch') patched=true;
      if (key==='reset') seen=patched=false;
      paint();
    });
  }

  // 05 · Rotate the LED with its pins. Airwires preserve net identities.
  function schematic(host) {
    const ui=bench(host,'选一条网络，高亮的两端在板上是哪两个焊盘？把 D1 旋转半圈，观察虚线的交叉和电流估计。',
      scene+panel(
        choices('net','查网络',[[0,'电源'],[1,'R1 到阳极'],[2,'回到地']])+
        choices('r','串联电阻',[[220,'220 Ω'],[330,'330 Ω'],[470,'470 Ω']])+
        actions(action('rotate','旋转 D1 半圈','fab-do'))
      )+reading+caption('A 是阳极，K 是阴极。下半图虚线仅表示待连接的焊盘。导通压降假设为 1.9 V。'));
    let net=1, r=220, rotated=false;
    function paint() {
      ui.press('net',net);
      ui.press('r',r);
      const color=i=>i===net ? copper : dim;
      const weight=i=>i===net ? 4.5 : 2;
      const yA=rotated?176:244, yK=rotated?244:176;
      const pad=(x,y,i)=>circle(x,y,10,i===net?peach:sheet,color(i),weight(i));
      const body=label(20,29,'原理图',dim,'start',16)+
        label(34,80,'3.3 V',color(0),'middle',17)+line(62,74,128,74,color(0),weight(0))+
        rect(128,60,78,28,mint,teal,2)+label(167,45,`R1  ${r} Ω`)+
        line(206,74,292,74,color(1),weight(1))+label(280,54,'A',color(1))+
        path('M292 57L325 74L292 91Z',teal,mint)+line(325,55,325,93,teal,3)+
        label(299,25,'D1')+label(339,54,'K',color(2))+
        path('M320 35l12 -13m-7 0h7v7M332 37l12 -13m-7 0h7v7',teal,none,1.8)+
        line(325,74,429,74,color(2),weight(2))+path('M429 74V88M415 88H443M420 94H438M426 100H432',color(2))+
        rect(17,117,446,162,mint,teal,10)+label(29,144,'板上焊盘',teal,'start',16)+
        rect(135,154,83,44,sheet,teal,4)+rect(292,147,48,124,sheet,teal,4)+
        label(175,144,'R1')+label(317,138,'D1')+
        line(63,176,154,176,color(0),weight(0),'6 4')+
        line(196,176,316,yA,color(1),weight(1),'6 4')+
        line(316,yK,196,244,color(2),weight(2),'6 4')+
        pad(63,176,0)+pad(154,176,0)+pad(196,176,1)+pad(316,yA,1)+pad(316,yK,2)+pad(196,244,2)+
        label(63,215,'3.3 V',color(0))+label(172,250,'GND',color(2),'end')+
        label(352,yA+6,'A  阳极',color(1),'start')+label(352,yK+6,'K  阴极',color(2),'start');
      const current=((3.3-1.9)/r*1000).toFixed(1);
      const route=['3.3 V 电源接 R1 左焊盘','R1 右焊盘接 D1 阳极 A','D1 阴极 K 回到地'][net];
      ui.draw(298,`${route}。板上飞线${rotated?'无':'有'}交叉，近似电流 ${current} 毫安。`,body);
      ui.report(`${route} · 约 ${current} mA`,rotated ?
        '两条飞线已经分开，电气连接没有改变。保持位置，试试更大的串联电阻。' :
        '交叉的虚线没有电气连接。旋转器件可以让飞线变短，电流由压差和电阻决定。');
    }
    paint();
    return ui.handle((key,val)=>{
      if (key==='rotate') rotated=!rotated;
      if (key==='net') net=Number(val);
      if (key==='r') r=Number(val);
      paint();
    });
  }

  // 06 · The drill is translated relative to the copper, not visually scaled.
  function layers(host) {
    const ui=bench(host,'先关掉钻孔层，再把它叠回来。将孔心偏移量从 0.30 mm 往回调，找到最薄铜环刚好达到 0.15 mm 的位置。',
      scene+panel('<div class="fab-options" role="group" aria-label="显示制造图层">'+
        ['铜层','钻孔层','丝印层'].map((name,i)=>action('layer'+i,name)).join('')+'</div>'+
        slider('offset','孔心向右偏移',0,45,5,30))+
      reading+caption('左图显示四个孔整体右移的情形。右图按同一比例绘制直径 1.60 mm 的焊盘与直径 0.80 mm 的孔。'));
    const show=[true,true,true];
    let displacement=30;
    function paint() {
      const [copperOn,drillOn,silkOn]=show;
      show.forEach((v,i)=>ui.find(`[data-fab="layer${i}"]`).setAttribute('aria-pressed',String(v)));
      const d=displacement, width=40-d;
      const color=width>=15 ? teal : copper;
      const fmt=n=>(n/100).toFixed(2);
      ui.position('offset',fmt(d)+' mm');
      let body=label(111,31,'图层叠放')+label(344,31,'单孔放大')+
        rect(21,51,181,165,mint,teal,7)+line(223,48,223,223,rule,2,'4 5');
      if(copperOn) {
        body+=path('M61 91H87L107 111H142L161 91 M61 176H86L105 157H141L161 176',copper,none,7);
      }
      [[61,91],[161,91],[61,176],[161,176]].forEach(([x,y],i)=>{
        if(copperOn) body+=circle(x,y,18,peach,copper);
        if(drillOn) body+=circle(x+d*.225,y,9,sheet,blue,1.5);
        if(silkOn) body+=label(x,y<110?72:207,`J${i+1}`,teal,'middle',15);
      });
      if(copperOn) body+=circle(344,134,80,peach,copper)+line(344,44,344,222,dim,1.5,'5 4');
      if(drillOn) body+=circle(344+d,134,40,sheet,blue,2)+
        line(337+d,134,351+d,134,blue)+line(344+d,127,344+d,141,blue);
      if(copperOn && drillOn) {
        body+=line(384+d,134,424,134,color,5)+line(384+d,126,384+d,142,color)+line(424,126,424,143,color)+
          label(344,245,width<0?`越界 ${fmt(-width)} mm`:`铜环 ${fmt(width)} mm`,color);
      } else body+=label(344,245,'缺少对照层',dim);
      body+=label(111,245,'共用图纸基准',dim,'middle',16);
      ui.draw(264,`${copperOn?'铜层可见':'铜层隐藏'}，${drillOn?'钻孔可见':'钻孔隐藏'}，孔心右移 ${fmt(d)} 毫米。`,body);
      if(!copperOn || !drillOn) {
        ui.report('把铜层和钻孔层同时显示','单独看某一层只能检查形状。丝印提供位号，不能替代孔与焊盘的位置对照。');
      } else {
        const verdict=width<0?'钻孔越出焊盘':width<15?'铜环过窄':width===15?'刚好达到下限':'铜环满足要求';
        ui.report(`0.40 − ${fmt(d)} = ${fmt(width)} mm · ${verdict}`,
          width<0?'负数表示圆孔已经越出铜层边缘，不能再形成完整铜环。':
          width<15?'孔还在焊盘范围内，最薄处却已经小于 0.15 mm。把偏移继续调小。':
          '按本例的规则，最大允许偏移为 0.40 − 0.15 = 0.25 mm。合格仅表示这一项几何条件成立。',width<15);
      }
    }
    paint();
    return ui.handle((key,val)=>{
      if(key==='offset') displacement=val;
      else { const i=Number(key.slice(-1)); show[i]=!show[i]; }
      paint();
    });
  }

  // 07 · A cutter tangent to both straight walls leaves a radial gap.
  // A diagonal relief places the second circle through the theoretical corner.
  function corner(host) {
    const ui=bench(host,'沿虚线从刀具圆心走向左上角。直径换了，直边没动，刀具外缘还差多少才能到尖角？比较三种配合。',
      scene+panel(
        choices('radius','刀具半径',[[1,'1 mm'],[2,'2 mm'],[3,'3 mm']])+
        choices('shape','配合方式',[['square','方榫'],['round','圆角榫'],['relief','狗骨槽']])
      )+reading+caption('青色为未切掉的材料，蓝色虚线是圆形刀具轮廓。橙色线为榫的外缘。这里只看一个放大的左上内角。'));
    let r=3, shape='square';
    function paint() {
      ui.press('radius',r);
      ui.press('shape',shape);
      const ox=116,oy=76,R=r*29, cx=ox+R,cy=oy+R;
      const round=shape==='round',relief=shape==='relief';
      const k=R/Math.SQRT2;
      const near=R-k;
      const gap=(Math.SQRT2-1)*r;
      const edge=`M${ox} 257V${cy}A${R} ${R} 0 0 1 ${cx} ${oy}H434`;
      let body=rect(30,18,404,239,mint,teal,3)+
        path(edge+'V257Z',none,sheet)+path(edge,teal,none,2.4);
      if(relief) {
        body+=circle(ox+k,oy+k,R,sheet)+
          `<circle cx="${ox+k}" cy="${oy+k}" r="${R}" fill="none" stroke="${teal}" stroke-width="2.5" stroke-dasharray="4 3"/>`;
      }
      body+=line(ox,oy-38,ox,oy+27,dim,1.5,'3 4')+line(ox-30,oy,ox+42,oy,dim,1.5,'3 4')+
        label(39,44,'尖角',dark,'start',17)+line(75,45,ox,oy,dark,1.5)+
        `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${blue}" stroke-width="2.5" stroke-dasharray="7 5"/>`+
        line(cx,cy,cx+R,cy,blue,2)+circle(cx,cy,4,blue)+
        label(cx+R+12,cy+6,`R ${r} mm`,blue,'start',17)+
        line(ox,oy,cx,cy,blue,1.5,'6 4');
      if(!round && !relief) {
        body+=path(`M${ox} ${oy}h${R}A${R} ${R} 0 0 0 ${ox} ${cy}Z`,none,peach)+
          line(ox,oy,ox+near,oy+near,copper,4)+circle(ox+near,oy+near,4,copper);
      }
      body+=path(round ? edge : `M${ox} 257V${oy}H434`,copper,none,3.8)+circle(ox,oy,4.5,dark)+
        label(412,237,round?'榫角与槽角贴合':relief?'切口经过尖角':'方榫顶在圆角上',round||relief?teal:copper,'end',17);
      ui.draw(279,`半径 ${r} 毫米的圆形刀具。原始内角残留的对角线长度为 ${gap.toFixed(2)} 毫米。`,body);
      ui.report(round ? '给榫让出同样的圆角' : relief?'用额外的凹口容纳方榫':`沿对角线还差 ${gap.toFixed(2)} mm`,
        round ? '轮廓在理想几何中重合，槽外形没变。实际仍需留出配合间隙。' :
        relief ? '额外圆形凹口经过理论尖角，材料会多去掉一些。仔细看两侧直边外凸出的部分。' :
        `圆心到尖角约 ${(Math.SQRT2*r).toFixed(2)} mm。减去半径 ${r} mm，得到这段残留。把半径改小，看看缺口怎样变化。`,shape==='square');
    }
    paint();
    return ui.handle((key,val)=>{
      if(key==='radius') r=Number(val);
      else shape=val;
      paint();
    });
  }

  // 08 and 15 share the same strict switching rule, including both boundaries.
  const darkLamp = (before,value) => value<480 ? true : value>520 ? false : before;

  function lightSamples(host) {
    const values=[460,480,505,520,540];
    const ui=bench(host,'给偏暗提示灯逐个送入样本。先点 460、505，再点 540、505。每次回到 505 时，比较最下面两行的灯光。',
      scene+panel(actions(values.map(value=>action('add'+value,String(value))).join('')+action('reset','清空','fab-plain')))+
      reading+caption('初始为灯灭。上排按单阈值判断，低于 500 就亮。下排低于 480 亮，高于 520 灭，中间沿用上一次状态。图保留最近八点。'));
    let history=[], last=false;
    const push=value=>{
      last=darkLamp(last,value);
      history.push({value,dual:last});
      if (history.length>8) history.shift();
    };
    [460,505].forEach(push);
    function paint() {
      const px=i=>108+i*46, py=v=>98-(v-500)*1.5;
      let body=rect(81,py(520),375,60,mint)+
        [520,500,480].map(v=>line(81,py(v),456,py(v),v===500?dim:teal,1.5,'5 4')+label(68,py(v)+6,v,dim,'end',17)).join('')+
        label(68,207,'单阈值',dark,'end',17)+label(68,247,'滞回',dark,'end',17);
      history.forEach(({value,dual},i)=>{
        const x=px(i), y=py(value);
        body+=line(x,y,x,251,rule,1,'4 4');
        if (i) body+=line(px(i-1),py(history[i-1].value),x,y,teal,3);
        body+=circle(x,y,5,teal,sheet,1.5)+label(x,y-11,value,teal,'middle',16);
        [value<500,dual].forEach((on,row)=>{
          const center=201+40*row;
          body+=circle(x,center,15,on ? peach:sheet,on ? copper:dim,1.5)+
            label(x,center+5,on?'亮':'灭',on?copper:dim,'middle',15);
        });
      });
      const current=history.at(-1);
      const now=current?`${current.value} · 滞回灯${last?'亮':'灭'} · 单阈值灯${current.value<500?'亮':'灭'}`:'等待第一个样本';
      if(!current) body+=label(269,40,'任选一个样本开始',teal);
      ui.draw(272,now,body);
      ui.report(now,!current?'试着先送入 540，再送入 505。':
        current.value<480?'低于 480，点亮提示灯。现在送入 505，看看灯会不会马上熄灭。':
        current.value>520?'高于 520，熄灭提示灯。现在送入 505，检查它会不会再次亮起。':
        `还没有越过切换界限，灯延续上一刻的${last?'点亮':'熄灭'}状态。试试另一个方向，再回到同一个数值。`);
    }
    paint();
    return ui.handle(key=>{
      if(key==='reset') { history=[]; last=false; }
      else push(Number(key.slice(3)));
      paint();
    });
  }

  // 09 · A half-millisecond offset keeps sample points off discontinuities.
  function meter(host) {
    const ui=bench(host,'脉冲每 10 ms 重复一次。先让仪表每 10 ms 读一次，把第一测点往后移 2 ms。再缩短测量间隔，比较样本平均值。',
      scene+panel(
        choices('every','采样间隔',[[10,'10 ms'],[5,'5 ms'],[1,'1 ms']])+
        choices('phase','时钟偏移',[[0.5,'0.5 ms'],[2.5,'2.5 ms'],[4.5,'4.5 ms']])
      )+reading+caption('每个周期有 2 ms 导通、8 ms 关断。点为采样瞬间，橙色虚线是整个周期的平均值。时钟偏移按采样间隔取余。'));
    let every=10, phase=.5;
    function paint() {
      ui.press('every',every);
      ui.press('phase',phase);
      const x=t=>78+t*12, y=i=>184-i*16;
      const count=30/every, t0=phase%every;
      let hits=0;
      let body=label(12,y(8)+6,'8 mA',dark,'start',16)+label(12,y(0)+6,'0 mA',dark,'start',16)+
        ticks(3,i=>rect(x(i*10),y(8),24,128,mint)+
          path(`M${x(i*10)} ${y(0)}V${y(8)}h24V${y(0)}h96`,teal,none,3))+
        line(x(0),y(1.6),x(30),y(1.6),copper,2,'6 4')+
        label(440,145,'1.6 mA',copper,'end',16)+
        ticks(4,i=>label(x(i*10),214,i*10+' ms',dim,'middle',16));
      body+=ticks(count,i=>{
        const t=t0+every*i;
        const high=t%10<2;
        if(high) hits++;
        return circle(x(t),y(high?8:0),4.8,blue,sheet,1.3);
      });
      const sample=hits/count*8;
      body+=label(238,27,`${count} 个采样点 · ${hits} 个落在高段`,blue,'middle',17);
      ui.draw(233,`采样间隔 ${every} 毫秒，${count} 个样本中 ${hits} 个为高。周期平均电流 1.6 毫安。`,body);
      ui.report(`样本平均 ${sample.toFixed(1)} mA · 周期平均 1.6 mA`,
        every===10?'每周期都看同一个位置。改变时钟偏移，能让所有样本同时从高段掉到低段。':
        every===5?'每周期只有两点。即使一个高一个低，也会把 20% 的导通时间错看成 50%。':
        '每周期采十个点，有两个落在高段。对这组波形，均匀采样覆盖了正确的导通比例。',sample!==1.6);
    }
    paint();
    return ui.handle((key,val)=>{
      if(key==='every') every=Number(val);
      else phase=Number(val);
      paint();
    });
  }

  // 10 · A pin may slide one millimetre either side of the carriage centre.
  function backlash(host) {
    const ui=bench(host,'橙色销已向右走到 10 mm。拖动图里的销，或用方向键往左退，每次退 1 mm。留意滑块在哪一步才开始跟着走。',
      scene+panel(actions(action('left','← 退 1 mm')+action('right','进 1 mm →')+action('correct','按实测纠偏','fab-do'))+
        actions(action('fromLeft','从左到 10 mm')+action('fromRight','从右到 10 mm')))+
      reading+caption('两次接近都以销的位置为命令。纠偏使用滑块实测位置，每次最多修正一格，目标始终为 10 mm。'));
    let pin=10, carriage=9;
    const px=x=>40+20*x;
    const view=ui.find('.fab-view');
    view.tabIndex=0;
    view.setAttribute('role','slider');
    view.setAttribute('aria-label','输入销位置');
    view.setAttribute('aria-valuemin','2');
    view.setAttribute('aria-valuemax','18');
    function paint(before,previousPin,message='') {
      const x=px(carriage), p=px(pin);
      const error=10-carriage;
      view.setAttribute('aria-valuenow',String(pin));
      view.setAttribute('aria-valuetext',`输入销 ${pin} 毫米，滑块 ${carriage} 毫米`);
      ui.find('[data-fab="left"]').disabled=pin<=2;
      ui.find('[data-fab="right"]').disabled=pin>=18;
      ui.find('[data-fab="correct"]').disabled=!error;
      const body=label(240,29,'目标位置 10 mm',dark)+
        ticks(21,i=>line(px(i),i%5 ? 66 : 59,px(i),79,dim,1.5)+
          (i%5?'':label(px(i),51,i,dim,'middle',15)))+
        rect(27,124,426,12,rule,dim,3)+
        line(px(10),58,px(10),194,blue,2,'5 3')+
        move(rect(x-54,89,108,87,mint,teal,5)+
          rect(x-30,107,60,44,sheet,teal,5)+path(`M${x-9} 176h18l-9 13Z`,teal,teal)+
          label(x,212,`${carriage} mm`,teal),px(before)-x)+
        move(line(p,75,p,121,copper,4)+circle(p,129,10,copper),px(previousPin)-p)+
        label(20,251,`销 ${pin} mm`,copper,'start')+
        label(460,251,`滑块 ${carriage} mm`,teal,'end');
      ui.draw(270,`输入销 ${pin} 毫米，滑块 ${carriage} 毫米，滑块距目标 ${Math.abs(error)} 毫米。`,body);
      ui.report(`命令 ${pin} mm · 实测 ${carriage} mm · 目标减实测 ${signed(error,0)} mm`,
        message || '两侧各留 1 mm 空隙。同一条到 10 mm 的命令，换个方向接近，滑块会停在哪一格？');
    }
    paint(carriage,pin);
    function advance(key,next) {
      const previousPin=pin, before=carriage;
      if(key==='fromLeft' || key==='fromRight') {
        pin=10;
        carriage=key==='fromLeft'?9:11;
        paint(before,previousPin,`从${key==='fromLeft'?'左':'右'}靠近，销在 10 mm，滑块在 ${carriage} mm。按实测纠偏，观察命令值怎样改变。`);
        return;
      }
      const step=key==='correct' ? Math.sign(10-carriage) : key==='left'?-1:1;
      pin=cap(next ?? pin+step,2,18);
      if(previousPin===pin) return;
      carriage=cap(carriage,pin-1,pin+1);
      const message=carriage===before ?
        (pin===carriage?'刚刚换向，输入销在槽中移动，滑块没动。再走一格。':'输入销刚好碰到槽壁。继续同向移动，下一步就会带动滑块。') :
        carriage===10 ? '滑块到达目标。观察销的位置，完成纠偏时，输入端不一定停在 10 mm。' :
        '销已贴着槽壁，滑块也跟着移动。试着换向，或者让实测位置决定下一步。';
      paint(key==='drag'?carriage:before,key==='drag'?pin:previousPin,message);
    }
    dragAxis(ui,x=>advance('drag',Math.round((x-40)/20)));
    view.addEventListener('keydown',event=>{
      const target={ArrowLeft:pin-1,ArrowRight:pin+1,ArrowDown:pin-1,ArrowUp:pin+1,Home:2,End:18}[event.key];
      if(typeof target!=='number') return;
      event.preventDefault();
      advance('key',target);
    });
    return ui.handle(key=>advance(key));
  }

  // 11 · A rigid part must pass through the narrowest opening in its path.
  function mold(host) {
    const ui=bench(host,'试着把旋钮向上取出。若被扣住，先把两侧模具分开，或换一种侧壁，再试一次。这里假定模具和零件都是刚性的。',
      scene+panel(choices('wall','侧壁形状',[['hook','倒扣'],['straight','直壁'],['draft','正拔模斜度']])+
        actions(action('lift','向上取出','fab-do')+action('split','分开两侧')+action('reset','重新合模','fab-plain')))+
      reading+caption('截面宽度按同一比例绘制。分模时两侧各横移 5 mm。零件不变形，图中未计入收缩、黏附或摩擦。'));
    let wall='hook', split=false, lifted=false;
    function paint(prevSplit=split,prevLift=lifted,blocked=false) {
      ui.press('wall',wall);
      const top=wall==='draft'?32:24, bottom=wall==='hook'?32:24;
      const gap=split?25:0, rise=lifted?110:0;
      const maxWidth=Math.max(top,bottom);
      const free=top+(split?10:0);
      const blockedGeo=free<maxWidth;
      const a=top*2.5, b=bottom*2.5;
      const moldPart=sign=>{
        const half=240+sign*gap;
        const outside=half+sign*180;
        return move(path(`M${outside} 140H${half+sign*a}L${half+sign*b} 222H${half}V252H${outside}Z`,teal,mint),
          sign*((prevSplit?25:0)-gap));
      };
      const part=path(`M${240-a} ${140-rise}h${2*a}L${240+b} ${222-rise}h${-2*b}Z`,copper,peach)+
        label(240,188-rise,`底 ${bottom} mm`,copper,'middle',16);
      const measureY=lifted?131:114;
      let body=moldPart(-1)+moldPart(1)+move(part,0,rise-(prevLift?110:0))+
        line(240-a-gap,measureY,240+a+gap,measureY,blue,2)+
        line(240-a-gap,measureY-6,240-a-gap,measureY+6,blue)+
        line(240+a+gap,measureY-6,240+a+gap,measureY+6,blue)+
        label(240,280,`开口 ${free} mm · 最宽处 ${maxWidth} mm`,blockedGeo?copper:teal);
      if(!lifted) body+=path('M240 94V33 M228 45L240 33L252 45',copper,none,3);
      if(blocked) body+=line(240-b,218,240-b,126,copper,2,'4 4')+line(240+b,218,240+b,126,copper,2,'4 4');
      ui.draw(300,`模具开口 ${free} 毫米，零件最宽 ${maxWidth} 毫米。${lifted?'零件已取出':blockedGeo?'倒扣阻挡':'几何允许取出'}。`,body);
      ui.find('[data-fab="lift"]').disabled=lifted;
      ui.find('[data-fab="split"]').disabled=split||lifted;
      ui.report(blocked?'拔出受阻 · 两侧各差 4 mm':lifted?'几何检查通过 · 零件已取出':`开口 ${free} mm · 底部 ${bottom} mm`,
        blocked ? '底部两侧超过开口，不能直接上提。先分开两侧，把开口增加到 34 mm。' :
        split ? '两半侧移后，最宽处也能通过。分模会带来新的接缝位置，需要在设计中标清。' :
        wall==='draft' ? '开口比底部宽。向上移动时，侧壁会逐渐分离。' :
        wall==='straight' ? '截面从上到下等宽。理论上可以滑出，侧壁却会持续接触，实际要考虑摩擦。' :
        '沿箭头方向检查最宽处能否通过狭窄的开口。点击“向上取出”验证。',blocked);
    }
    paint();
    return ui.handle((key,val)=>{
      const prevSplit=split, prevLift=lifted;
      if(key==='wall') wall=val;
      if(key==='wall'||key==='reset') lifted=split=false;
      if(key==='split') split=true;
      const blocked=key==='lift' && wall==='hook' && !split;
      if(key==='lift') lifted=!blocked;
      paint(prevSplit,prevLift,blocked);
    });
  }

  // 12 · One temperature message can arrive twice. Count directed edges,
  // not wireless transmissions, and never refresh the age for a duplicate.
  function relay(host) {
    const ui=bench(host,'把同一条温度记录送到屏幕。每跳耗时 500 ms。比较两条路径的到达时刻，再关闭中继 A，看看还能不能收到读数。',
      scene+panel(
        actions(action('step','传一跳','fab-do')+action('reset','重新发送','fab-plain'))+
        choices('mode','转发方式',[[1,'两路转发'],[0,'指定上路']])+
        choices('online','中继 A',[[1,'在线'],[0,'离线']])
      )+reading+caption('同一传感器、同一会话、同一序号。每跳按有向边计一次成功传递。改变路线或节点状态会从头开始。'));
    let step=0, online=1, mode=1;
    const points={S:[51,119],A:[240,55],B:[171,191],C:[308,191],D:[429,119]};
    function paint() {
      ui.press('mode',mode);
      ui.press('online',online);
      const button=ui.find('[data-fab="step"]');
      button.disabled=step>=4;
      button.textContent=step<3?'传一跳':step===3?'静待 1 秒':'已结束';
      const now=step===4?2500:step*500;
      const t=online&&step>=2?1000:mode&&step>=3?1500:null;
      const age=t===null ? null : now-t;
      const stale=age>1000;
      const copies=Number(online&&step>=2)+Number(mode&&step>=3);
      const edges=[['S','A',1,online],['A','D',2,online],['S','B',1,mode],['B','C',2,mode],['C','D',3,mode]];
      const done=new Set(['S']);
      let body='',sent=0;
      edges.forEach(([start,end,hop,enabled])=>{
        const [x,y]=points[start], [u,v]=points[end];
        const active=enabled && step>=hop;
        if(active) {sent++;done.add(end);}
        const color=active?teal:enabled?dim:rule;
        body+=line(x,y,u,v,color,active?3:2,enabled?'':'4 5');
        const midX=(x+u)/2, midY=(y+v)/2;
        const angle=Math.atan2(v-y,u-x)*180/Math.PI;
        body+=`<g transform="translate(${midX} ${midY}) rotate(${angle})">`+
          path('M-6 -5L4 0L-6 5Z',color,color)+'</g>';
        if(active && hop===step) body+=move(circle(u,v,8,copper),x-u,y-v);
      });
      for(const [name,[x,y]] of Object.entries(points)){
        const off=name==='A' && !online;
        const active=done.has(name);
        body+=circle(x,y,24,off?peach:active?mint:sheet,off?copper:active?teal:dim,2.4)+
          label(x,y+6,name==='S'?'源':name==='D'?'屏':name,off?copper:active?teal:dim);
        if(off) body+=line(x-16,y+16,x+16,y-16,copper,3);
      }
      body+=label(240,115,'24.2 °C · seq 8',dark,'middle',18)+
        label(240,141,`${now} ms`,dim,'middle',17)+
        label(240,250,`成功传递 ${sent} 次 · 屏幕收到 ${copies} 份`,teal);
      const status=age===null ? '等待读数':`24.2 °C · 已接收 ${age} ms · ${stale?'已过期':'有效'}`;
      ui.draw(272,`${online?'上路可用':'中继 A 离线'}。成功传递 ${sent} 次，已收到 ${copies} 份。${status}。`,body);
      ui.report(status,
        !online&&!mode?'指定的上路断开，屏幕不会把缺失的读数写成零。切到两路转发再试。':
        step===0?'数据尚在传感器上。先猜哪条路径更早到达屏幕。':
        age===null?'数据仍在中继上。再传一跳。':
        stale?'距首次有效接收已超过 1000 ms。相同序号的副本不能重新开始计时。':
        copies===2?'下路送达相同的 seq 8，跳过这份副本。初次接收仍是 1000 ms。试着再静待一秒。':
        `首次有效接收在 ${t} ms。超过 1000 ms 才标记过期，恰好等于上限时仍有效。`,stale||(!online&&!mode));
    }
    paint();
    return ui.handle((key,val)=>{
      if(key==='online') online=Number(val);
      if(key==='mode') mode=Number(val);
      step=key==='step' ? Math.min(step+1,4) : 0;
      paint();
    });
  }

  // 13 · Paired observations. Data are illustrative, stored in tenths of °C.
  function temperature(host) {
    const traces = {
      board:[[240,242,243,243,243,243],[240,248,255,262,266,268]],
      vent:[[240,241,241,241,241,241],[240,242,243,244,244,244]]
    };
    const ui=bench(host,'参考温度保持 24.0 °C。叠加合盖记录，在图里左右拖动读数线。再把测点移到侧窗，比较同一时刻的两条曲线相隔多少。',
      scene+panel(
        choices('place','传感器',[['board','控制板旁'],['vent','外壳侧窗']])+
        choices('cover','测量记录',[[0,'开盖'],[1,'叠加合盖']])+
        slider('elapsed','读取时刻',0,10,2,10)
      )+reading+caption('同一位置的开盖、合盖记录都从冷启动开始。青色圆点为开盖，橙色方点为合盖，单位 °C。'));
    let place='board', cover=0, minutes=10;
    const celsius=t=>(t/10).toFixed(1);
    function paint() {
      ui.press('place',place);
      ui.press('cover',cover);
      ui.position('elapsed',minutes+' 分钟');
      const [opened,closed]=traces[place];
      const i=minutes/2, d=closed[i]-opened[i];
      const x=j=>73+72*j, y=t=>212-(t-240)*5.5;
      let body=ticks(4,j=>line(66,y(240+10*j),449,y(240+10*j),rule,1.3)+
        label(53,y(240+10*j)+6,(24+j)+'°',dim,'end',17))+
        ticks(6,j=>label(x(j),241,2*j,dim,'middle',16))+
        label(73,24,'开盖',teal,'start',17)+
        (cover?label(143,24,'合盖',copper,'start',17):'')+
        label(437,24,'冷启动后 / 分钟',dim,'end',16)+
        line(x(i),37,x(i),217,blue,1.7,'4 4');
      function graph(data,color,box) {
        const d=data.map((reading,j)=>(j?'L':'M')+x(j)+' '+y(reading)).join(' ');
        return path(d,color,none,3)+data.map((v,j)=>box?
          rect(x(j)-5,y(v)-5,10,10,color,sheet,0,1.5):circle(x(j),y(v),5.5,color,sheet,1.5)).join('');
      }
      body+=graph(opened,teal,false);
      if(cover) body+=graph(closed,copper,true);
      if (cover && d) body+=line(x(i),y(opened[i]),x(i),y(closed[i]),blue,2.4)+
        circle(x(i),y(opened[i]),9,none,blue,1.8)+circle(x(i),y(closed[i]),9,none,blue,1.8);
      const values=`${minutes} 分钟 · 开盖 ${celsius(opened[i])} °C`+
        (cover?` · 合盖 ${celsius(closed[i])} °C`:'');
      ui.draw(259,values,body);
      ui.report(values,!cover?
        '基线与参考温度的偏差为 '+celsius(opened[i]-240)+' °C。叠加合盖记录，保持测点和时间不变。':
        `合盖比开盖高 ${celsius(d)} °C。`+
        (i===0?'刚启动时四组记录相同，往后看会怎样？':place==='board'?
          '保留当前时刻，改到侧窗，检查相同的开合差值是否缩小。':
          '这只能支持位置可能影响读数。还需要控制负载或增加参考测点，才能进一步解释差异。'));
    }
    paint();
    dragAxis(ui,x=>{
      const next=2*cap(Math.round((x-73)/72),0,5);
      if(next===minutes) return;
      minutes=next;
      ui.find('#fab-elapsed').value=String(next);
      paint();
    });
    return ui.handle((key,val)=>{
      if(key==='place') place=val;
      if(key==='cover') cover=Number(val);
      if(key==='elapsed') minutes=val;
      paint();
    });
  }

  // 14 · Two dependencies merge before filming. In solo mode no jobs overlap.
  function schedule(host) {
    const ui=bench(host,'演示前只剩 8 小时。测量、改壳、复测按顺序进行。资料和字幕可以另找同伴做，拍摄要等两边都完成。给其中一边加点工作试试。',
      scene+panel(
        choices('pair','人手',[[1,'两人并行'],[0,'一人串行']])+
        choices('extra','改壳',[[0,'按原计划'],[2,'加装饰 2 h']])+
        choices('text','资料',[[0,'基础字幕'],[3,'重做字幕 3 h']])
      )+reading+caption('横轴从现在开始计时。红色虚线是第 8 小时，蓝色条是两项工作都完成后才能开始的拍摄。'));
    let pair=1, extra=0, text=0;
    function paint() {
      ui.press('pair',pair);
      ui.press('extra',extra);
      ui.press('text',text);
      const shell=3+extra, docs=4+text;
      const physical=1+shell+2;
      const docsAt=pair ? 0 : physical;
      const filming=Math.max(physical,docsAt+docs);
      const end=filming+2;
      const tasks=[
        ['定位置',0,1,teal,mint],
        ['改外壳',1,shell,teal,mint],
        ['复测',1+shell,2,teal,mint],
        ['资料字幕',docsAt,docs,copper,peach],
        ['拍摄',filming,2,blue,sky]
      ];
      const span=Math.max(10,Math.ceil(end/2)*2), unit=350/span, x=h=>104+h*unit;
      let body=ticks(span/2+1,j=>line(x(j*2),49,x(j*2),242,rule,1.2)+
        label(x(j*2),37,2*j,j===4?copper:dim,'middle',16));
      tasks.forEach(([name,at,duration,color,fill],i)=>{
        const y=55+i*38;
        body+=label(90,y+20,name,dark,'end',17)+
          rect(x(at),y,duration*unit,27,fill,color,3)+
          label(x(at+duration/2),y+19,duration,color,'middle',16);
      });
      body+=line(x(8),45,x(8),247,copper,2.5,'5 4')+
        label(240,273,`第 ${filming} 小时开拍 · 第 ${end} 小时交付`,end>8?copper:teal);
      ui.draw(294,`实物任务 ${physical} 小时，资料 ${docs} 小时，拍摄 2 小时。预计完成时间 ${end} 小时。`,body);
      const bottleneck=physical>docs?'实物复测':physical<docs?'资料字幕':'两边';
      ui.report(`总历时 ${end} 小时 · ${end===8?'刚好赶上':`超时 ${end-8} 小时`}`,
        pair ? `两条线各用 ${physical} 和 ${docs} 小时，开拍时间取较大值。${bottleneck}决定了最早交付时间。`+
          (end===8?'此时没有返工余量。':'试试把可选工作留到下个版本。') :
          `同一个人不能同时做两件事，总工时为 ${physical} + ${docs} + 2。请同伴接手资料时，注意保留交接时间。`,end>8);
    }
    paint();
    return ui.handle((key,val)=>{
      if(key==='pair') pair=Number(val);
      if(key==='extra') extra=Number(val);
      if(key==='text') text=Number(val);
      paint();
    });
  }

  // 15 · A demonstrable device combines light sensing, state retention and
  // freshness. The exported record contains the exact sequence shown on screen.
  function review(host) {
    const ui=bench(host,'观众可以遮住传感器、移到半遮或恢复光线。试着从两侧回到半遮，再暂停上传，看看灯和屏幕分别怎样反应。',
      scene+actions(action('shade','遮住 · 460')+action('half','半遮 · 505')+action('clear','移开 · 540')+action('pause','暂停上传 1.5 秒'))+
      reading+'<div class="fab-log" aria-label="最近四次操作"></div>'+
      actions(action('record','下载演示记录 ↓','fab-do')+action('reset','重新彩排','fab-plain'))+
      caption('每次光线操作推进 0.5 秒。暂停期间光线保持不变，屏幕超过 1 秒没有新数据就标记过期。下载内容含本轮全部操作。'));
    let time,received,adc,on,log;
    function reset() {
      time=received=0;
      adc=540;
      on=false;
      log=[];
    }
    function record(what) {
      const age=time-received;
      log.push({time,what,adc,lamp:on?'亮':'灭',age,status:age>1000?'已过期':'有效'});
    }
    function start() {
      reset();
      record('启动');
    }
    function paint() {
      const last=log.at(-1), stale=last.age>1000;
      let body=path('M62 65L86 42H420V188L396 213H62Z',teal,mint)+
        path('M396 64L420 42V188L396 213Z',teal,teal)+
        rect(61,62,335,151,sheet,teal,7)+
        [78,379].map(x=>[80,196].map(y=>circle(x,y,6,rule,dim,1.3)+line(x-3,y,x+3,y,dim,1.4)).join('')).join('')+
        rect(161,90,137,96,stale?peach:mint,stale?copper:teal,6)+
        label(229,135,adc,dark,'middle',35)+label(229,163,last.status,stale?copper:teal,'middle',17)+
        circle(112,132,22,mint,teal,2)+ticks(5,i=>line(101+i*5.5,121,101+i*5.5,143,teal,2.5))+
        label(112,180,'感光',teal,'middle',17)+
        circle(345,132,29,on?peach:sheet,on?copper:rule,2)+
        circle(345,132,17,on?copper:rule,on?copper:dim)+
        label(345,181,`灯${last.lamp}`,on?copper:dim,'middle',17);
      const rays=adc===460?0:adc===505?2:4;
      body+=ticks(rays,i=>line(93+i*12,18,102+i*8,101,copper,2,'6 4'))+
        label(242,248,`本机时间 ${(time/1000).toFixed(1)} s · 读数年龄 ${(last.age/1000).toFixed(1)} s`,dim,'middle',17);
      const title=`最后读数 ${adc} · 灯${last.lamp} · 数据${last.status}`;
      ui.draw(268,title,body);
      ui.report(title,stale ? '上传暂停，屏幕保留的是上次读数。恢复任意一次采样，检查状态能否回到有效。' :
        adc===505 ? '505 在 480 和 520 之间，灯跟随最近一次越界的状态。换个方向进入半遮，比较两条记录。' :
        on ? '460 低于 480，提示灯亮。现在试试半遮，观察上一状态是否保留。':
        '540 高于 520，提示灯灭。试试遮住、半遮、移开、再半遮。',stale);
      const rows=log.slice(-4);
      ui.find('.fab-log').innerHTML=rows.map(row=>
        `<div class="fab-log-row"><span>${(row.time/1000).toFixed(1)} s　${row.what}</span><b>${row.adc} · 灯${row.lamp} · ${row.status}</b></div>`).join('');
    }
    function exportLog() {
      const lines=[
        '# 桌面提示器演示记录',
        '',
        'Keep Learning Lab · MAS.863 第 15 讲 · 网页模拟，无实物测量。',
        '',
        '初始光照计数 540，灯灭。低于 480 点亮，高于 520 熄灭，其余沿用上一状态。',
        '读数年龄按本机最后一次有效接收计算，超过 1000 ms 标记过期。暂停上传期间环境保持不变。',
        '',
        '| 时间 ms | 操作 | 最后光照计数 | 灯 | 年龄 ms | 界面 |',
        '| ---: | --- | ---: | --- | ---: | --- |',
        ...log.map(r=>`| ${r.time} | ${r.what} | ${r.adc} | ${r.lamp} | ${r.age} | ${r.status} |`),
        '',
        '## 复测时补充',
        '',
        '- 设计文件与代码版本',
        '- 实物采样位置与校准方法',
        '- 和模拟不同的结果及仍需复测的条件',
        ''
      ];
      save('htmaa-demo.md','text/markdown',lines.join('\n'));
    }
    start();
    paint();
    return ui.handle(key=>{
      if(key==='record') return exportLog();
      if(key==='reset') start();
      else if(key==='pause') {
        time+=1500;
        record('暂停上传');
      } else {
        const [what,value]={shade:['遮住',460],half:['半遮',505],clear:['移开',540]}[key];
        adc=value;
        on=darkLamp(on,adc);
        time+=500;
        received=time;
        record(what);
      }
      paint();
    });
  }


  // Erik Strand's 2026 Embedded AI slide data, slides 38–39. Times in
  // hundredths of one millisecond, [float32, W8A8 QAT] for each memory.
  function latency(host) {
    const boards = [
      {chip:'ESP32-S3', ram:[13449,16218], flash:[13755,16217]},
      {chip:'RP2040',   ram:[329020,47107],flash:[347201,47726]},
      {chip:'RP2350',   ram:[22555,22678], flash:[45479,23768]}
    ];
    let weight='ram', format=0, hop=100;
    const ui=bench(host,'先保留 100 ms 的步长，看看哪块板从量化中获益最多。再把权重换到闪存，找出变化最大的一行。',
      panel(
        choices('precision','权重与激活',[[0,'float32'],[1,'W8A8 QAT']])+
        choices('memory','权重放在',[['ram','RAM'],['flash','闪存']])+
        choices('hop','窗口步长',[[100,'100 ms'],[250,'250 ms'],[500,'500 ms']])
      )+
      `<div class="fab-clocks">${boards.map(({chip})=>`
        <div class="fab-clock">
          <div><b>${chip}</b><span></span></div>
          <div aria-hidden="true"><i></i><em></em></div>
        </div>`).join('')}</div>`+
      reading+caption('竖线标出下一窗口的到达时刻。图中每行最多画 500 ms，超出时用箭头标明。推理时延取自公开辅导数据，250 和 500 ms 是站内对照。'));
    const clocks=host.querySelectorAll('.fab-clock');
    function paint() {
      ui.press('precision',format);
      ui.press('memory',weight);
      ui.press('hop',hop);
      let ready=0;
      const latency=boards.map(board=>board[weight][format]);
      clocks.forEach((clock,i)=>{
        const time=latency[i], pass=time<=hop*100;
        if(pass) ++ready;
        clock.querySelector('span').textContent=`${(time/100).toFixed(2)} ms · ${pass?'赶上':'超时'}`;
        clock.querySelector('i').style.width=`${Math.min(100,time/500)}%`;
        clock.querySelector('em').style.left=`${hop/5}%`;
        clock.dataset.full=String(time>50000);
        clock.dataset.ok=String(pass);
      });
      const late=Math.max(0, Math.ceil(latency[1]/(hop*100))-1);
      const note=late>0 ? `RP2040 算完一次，已有 ${late} 个新窗口抵达。` :
        `RP2040 在下一个窗口抵达前只剩 ${(hop-latency[1]/100).toFixed(2)} ms。`;
      ui.report(`${ready} / 3 块板能在 ${hop} ms 内完成一次推理`, note+
        (weight==='flash'&&!format?'关注 RP2350，浮点计算从 RAM 的 225.55 ms 变为闪存的 454.79 ms。':
          format?'对照 ESP32-S3，降低位宽没有缩短这次推理。':'换成 W8A8 QAT，比较三块板各自的变化。'),ready===0);
    }
    paint();
    return ui.handle((key,val)=>{
      if(key==='precision') format=Number(val);
      if(key==='memory') weight=val;
      if(key==='hop') hop=Number(val);
      paint();
    });
  }

  // The handout's limit is approximate. Use decimal units and count the
  // streams only; a real file has a container and potentially variable rates.
  function clipBudget(host) {
    const ui=bench(host,'先按固定码率示例估算。把视频调到 4000 kb/s，再试试只拿掉音轨。',
      scene+panel(
        slider('film','短片时长',30,75,1,56)+
        choices('video','视频 kb/s',[[1000,'1000'],[3200,'3200'],[4000,'4000']])+
        choices('audio','音频 kb/s',[[256,'256'],[128,'128'],[0,'无声']])
      )+reading+caption('青色是视频，蓝色是音频。25 MB 和一分钟是原讲义的近似参考值。估算不含 MP4 封装开销。'));
    let film=56,video=1000,audio=256;
    function paint() {
      ui.press('video',video);
      ui.press('audio',audio);
      ui.position('film',film+' 秒');
      const v=film*video/8000,a=film*audio/8000,mb=film*(video+audio)/8000;
      const headroom=(25-mb).toFixed(2), over=mb>=25;
      // The largest combination is 39.9 MB. Keep the 25 MB line fixed.
      const x=30,k=10.5,cut=x+25*k;
      const body=label(x,28,`${film} 秒`,dim,'start',16)+
        label(cut,28,'25 MB',copper,'middle',16)+
        rect(x,48,k*40,35,sheet,rule,2)+rect(x,48,k*v,35,teal)+
        rect(x+k*v,48,k*a,35,blue)+line(cut,35,cut,98,copper,2.4,'5 4')+
        label(x,122,`视频 ${v.toFixed(2)} MB`,teal,'start',17)+
        label(x+k*40,122,`音频 ${a.toFixed(2)} MB`,blue,'end',17);
      ui.draw(144,`视频 ${v.toFixed(2)} MB，音频 ${a.toFixed(2)} MB，总计约 ${mb.toFixed(2)} MB。`,body);
      ui.report(`约 ${mb.toFixed(2)} MB · ${video+audio} kb/s × ${film} 秒 ÷ 8000`,
        (mb===25?'两路数据已用满 25 MB，另留空间给封装。':over?`已超过参考大小 ${(mb-25).toFixed(2)} MB。${audio===0?'无声仍超出，试试降低视频码率或剪短片段。':'试试降低视频码率或缩短片段。'}`:
          `余量约 ${headroom} MB。${mb>24?'留给封装的空间已经很小。':'导出后再确认字幕和小字仍然清楚。'}`)+
        (film>=60?'时长达到或超过一分钟，可再剪掉一段准备画面。':''),over||film>=60);
    }
    paint();
    return ui.handle((key,val)=>{
      if(key==='film') film=val;
      if(key==='video') video=Number(val);
      if(key==='audio') audio=Number(val);
      paint();
    });
  }

  // Use one gap between scheduled starts, without assigning it all to speech.
  function slot(host) {
    const ui=bench(host,'把短片、实物演示、换场和问答放到同一条时间线上。先按一次「多演示 30 秒」，再决定保留哪段画面。',
      scene+panel(
        choices('short','短片',[[56,'完整版 56 秒'],[30,'节选 30 秒'],[0,'只演示实物']])+
        slider('demo','实物演示',30,210,5,120)+
        slider('reserve','换场和问答',15,90,5,60)
      )+actions(action('delay','多演示 30 秒','fab-do')+
        action('reset-slot','恢复示例','fab-plain')+action('plan','下载彩排单 ↓'))+
      reading+caption('13:30 和 13:34 是官网列出的前两个开始时刻。这份彩排单只给自学使用，现场请遵循课程团队的实际安排。'));
    let clip=56,demo=120,reserve=60;
    const initial=13*3600+30*60;
    function clock(seconds) {
      const t=initial+seconds;
      return [Math.floor(t/3600), Math.floor(t/60)%60, t%60].map(n=>String(n).padStart(2,'0')).join(':');
    }
    function stages(){
      return [['短片',clip,blue],['实物演示',demo,teal],['换场和问答',reserve,copper]];
    }
    function exportPlan() {
      let at=0;
      const rows=stages().map(([name,length])=>{
        const start=clock(at);
        at+=length;
        return `| ${name} | ${length} | ${start} | ${clock(at)} | |`;
      });
      const lines=[
        '# 桌面提示器彩排单','',
        'Keep Learning Lab 自学练习。借用 2026 年 12 月 15 日前两个展示时段的起始时刻。仅供彩排，现场分配以课程团队为准。','',
        '| 环节 | 计划秒数 | 开始 | 结束 | 实际秒数 |',
        '| --- | ---: | --- | --- | ---: |',...rows,'',
        `总计 ${at} 秒。${at>240?'超出 '+(at-240):'剩余 '+(240-at)} 秒。`,'',
        '- 哪个输入会让灯改变状态',
        '- 如何证明读数过期',
        '- 观众可以核对的文件或测量',
        '- 模拟数据与尚未验证的限制','',
        '[原始排程](https://pub.cba.mit.edu/863.26/site/timing.html)',''
      ];
      save('htmaa-rehearsal.md','text/markdown',lines.join('\n'));
    }
    function paint() {
      ui.press('short',clip);
      ui.find('#fab-demo').value=String(demo);
      ui.find('#fab-reserve').value=String(reserve);
      ui.position('demo',demo+' 秒');
      ui.position('reserve',reserve+' 秒');
      ui.find('[data-fab="delay"]').disabled=demo>180;
      const total=clip+demo+reserve, remain=240-total, x=t=>26+428*t/360;
      let body=label(x(0),25,'13:30',dim,'start',16)+
        label(x(240),25,'13:34 下一场',copper,'middle',16)+
        rect(26,46,428,32,sheet,rule,2);
      let at=0;
      stages().forEach(([name,seconds,color],i)=>{
        if(seconds) body+=rect(x(at),46,x(seconds)-26,32,color);
        at+=seconds;
        const left=26+[0,125,276][i];
        body+=rect(left,100,12,12,color)+label(left+18,112,name,color,'start',16)+
          label(left+18,137,seconds+' 秒',dark,'start',18);
      });
      body+=line(x(240),33,x(240),90,copper,2.6,'5 3')+
        line(x(total),44,x(total),80,dark,2);
      ui.draw(156,`计划用时 ${total} 秒，结束时刻 ${clock(total)}，${remain<0?'超时':'剩余'} ${Math.abs(remain)} 秒。`,body);
      ui.report(`${clock(total)} 结束 · ${remain<0?`超出 ${-remain} 秒`:remain?`剩余 ${remain} 秒`:'正好用满 240 秒'}`,
        `四分钟扣除短片与换场问答，实物演示能用 ${240-clip-reserve} 秒。`+
        (remain<0?clip===56&&remain>=-26?'把短片改成 30 秒节选，看能否赶上。':'先保留一次可观察的输入变化，把长日志留到项目页。':
          remain<10?'余量很少，请把设备恢复到初始状态的时间也算进去。':'试着把一次观众提问放进余量。'),remain<0);
    }
    paint();
    return ui.handle((key,val)=>{
      if(key==='plan') return exportPlan();
      if(key==='short') clip=Number(val);
      if(key==='demo') demo=val;
      if(key==='reserve') reserve=val;
      if(key==='delay') demo=Math.min(210,demo+30);
      if(key==='reset-slot'){clip=56;demo=120;reserve=60;}
      paint();
    });
  }

  const supplements = {
    '08':['edge-latency',latency],
    '14':['clip-budget',clipBudget],
    '15':['final-slot',slot]
  };
  function mountSupplement(host,lesson) {
    const extra=supplements[lesson.id];
    if(!extra) return;
    const [kind,setup]=extra;
    const first=host.closest('.lesson-content')?.querySelector(`.kind-${kind} > p`);
    if(!first) return;
    const example=document.createElement('div');
    example.className='fab-example';
    first.after(example);
    return setup(example);
  }

  const stations={
    '01':housing,'02':coupon,'03':buttonTrace,'04':scan,'05':schematic,
    '06':layers,'07':corner,'08':lightSamples,'09':meter,'10':backlash,
    '11':mold,'12':relay,'13':temperature,'14':schedule,'15':review
  };
  window.COURSE_STUDIO = {
    mount(host,lesson) {
      const station=stations[lesson.id];
      const main=station?.(host);
      const supplement=mountSupplement(host,lesson);
      return ()=>{main?.();supplement?.();};
    }
  };
})();
