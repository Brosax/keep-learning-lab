/* Embedded in both versions of the player. Keep all sentence data as text.
   [brackets] mark the parts learners should compare, even within a word. */
function markedSentence(source, highlights = true) {
  const line = element('span', 'escena-es');
  line.lang = 'es';
  source.split(/(\[[^\]]+\])/).forEach(part => {
    if (part.startsWith('[')) {
      const text = part.slice(1, -1);
      line.append(highlights ? element('mark', '', text) : document.createTextNode(text));
    } else line.append(document.createTextNode(part));
  });
  return line;
}

// Pronunciation is optional. Only installed Spanish voices may read the
// authored examples. User drafts are never passed to the speech engine.
let speaking = null;
const speech = window.speechSynthesis;
function stopReading() {
  if (speaking) {
    speaking = null;
    speech.cancel();
  }
}
function localVoice() {
  const voices = speech?.getVoices?.().filter(voice => voice.localService && /^es(?:-|$)/i.test(voice.lang)) || [];
  return voices.find(voice => voice.lang === 'es-ES') || voices[0];
}
function voiceAvailable() {
  const available = !!window.SpeechSynthesisUtterance && !!localVoice();
  document.querySelectorAll('.escena-speak').forEach(item => { item.hidden = !available; });
}
speech?.addEventListener?.('voiceschanged', voiceAvailable);
window.addEventListener('pagehide', stopReading);

function speechButton(source) {
  const listen = button('听例句', 'escena-speak', () => {
    const voice = localVoice();
    if (!voice) { listen.hidden = true; return; }
    stopReading();
    const sound = new SpeechSynthesisUtterance(source.replace(/[\[\]]/g, ''));
    sound.voice = voice; sound.lang = voice.lang; sound.rate = 0.9;
    sound.onend = () => { if (speaking === sound) speaking = null; };
    sound.onerror = () => {
      if (speaking === sound) { speaking = null; listen.textContent = '朗读未完成，再试一次'; }
    };
    speaking = sound;
    speech.speak(sound);
  });
  listen.hidden = !window.SpeechSynthesisUtterance || !localVoice();
  return listen;
}

function objectDrawing(kind, type, variant) {
  const frame = element('div', 'escena-sketch');
  frame.setAttribute('aria-hidden', 'true');
  const book = `<path d="M5 8Q5 3 11 3H44V55H11Q5 55 5 49Z" fill="#48846c"/>
    <path d="M9 49Q9 46 12 46H43V53H12Q9 53 9 49Z" fill="#fff5da"/>
    <path d="M12 3V46M15 14H36M15 20H32" stroke="#f8dda6" stroke-width="2"/>`;
  const table = `<path d="M4 23H78V31H4ZM9 31V55H15V31M68 31V55H74V31" fill="#bd7752"/><path d="M4 23L14 12H69L78 23Z" fill="#daaa73"/>`;
  const map = `<path d="M0 10L20 3L40 10L60 3V48L40 55L20 48L0 55Z" fill="#e1c48b"/>
    <path d="M20 3V48M40 10V55" stroke="#fff4dd" stroke-width="3"/><path d="M2 25Q14 36 24 24T59 27" fill="none" stroke="#427d8c" stroke-width="4"/>`;
  let art = '';
  if (kind === 'counter') {
    const symbol = [book, table, map][type];
    art = `<path d="M12 71H288" stroke="#96724f" stroke-width="2"/>
      ${[0,1,2].map(n => `<g transform="translate(${34+n*95-[0,14,7][type]} 12)" opacity="${variant && n !== 1 ? .35 : 1}">${symbol}</g>`).join('')}
      ${variant ? '<path d="M144 5h12l-6 7Z" fill="#9e4128"/><rect x="106" y="1" width="90" height="75" rx="8" fill="none" stroke="#9e4128" stroke-width="2"/>' : ''}`;
  } else {
    const position = [14,121,227][type];
    art = `<path d="M12 61H290" stroke="#a49e89" stroke-dasharray="3 4" stroke-width="1.5"/>
      ${[39,146,252].map((x,i) => `<text x="${x}" y="80" text-anchor="middle" fill="#224738" font-size="15">${['aquí','ahí','allí'][i]}</text>`).join('')}
      <g transform="translate(${position} 0)">${variant ? `<g transform="scale(.82)">${book}</g><g transform="translate(15 8) scale(.82)">${book}</g>` : book}</g>`;
  }
  // Geometry is static or chosen from the numeric indices above.
  frame.innerHTML = `<svg viewBox="0 0 300 88" focusable="false">${art}</svg>`;
  return frame;
}

// Each frame encodes the time relation being taught. The selector is
// the order of narration. It need not advance the time of the event.
function timePanel(id, i) {
  const box = element('div','escena-time-art');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox','0 0 320 91');
  svg.setAttribute('aria-hidden','true');
  const muted = 'var(--muted)', blue = 'var(--blue)', clay = 'var(--terra)';
  const label = (x, y, text, color = muted, size = 14) =>
    `<text text-anchor="middle" x="${x}" y="${y}" fill="${color}" font-size="${size}">${text}</text>`;
  const dot = (x, y, color, size = 5) => `<circle cx="${x}" cy="${y}" r="${size}" fill="${color}"/>`;
  const line = (x1, x2, y, color, weight = 2, dash = false) =>
    `<path d="M${x1} ${y}H${x2}" stroke="${color}" stroke-width="${weight}" stroke-linecap="round" ${dash ? 'stroke-dasharray="4 5"' : ''}/>`;
  const arrow = (x, y, dir, color) =>
    `<path d="M${x} ${y}l${-dir*8} -5v10Z" fill="${color}"/>`;
  const axis = line(12,304,47,'var(--line)')+arrow(312,47,1,muted);
  let drawing, caption;
  switch (id) {
    case 'm7-l1': {
      const hour = [6.5,7,8][i];
      const hand = (angle, radius, width, color) =>
        `<path transform="rotate(${angle} 63 45)" d="M63 45v-${radius}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
      drawing = `<circle cx="63" cy="45" r="39" fill="var(--card)" stroke="${blue}" stroke-width="1.5"/>`+
        Array.from({length:12},(_,h)=>dot(63+33*Math.sin(h*Math.PI/6),45-33*Math.cos(h*Math.PI/6),muted,h%3 ? 1 : 2)).join('')+
        hand(hour*30,17,5,blue)+hand(i===0?180:0,26,2,clay)+dot(63,45,blue,3)+
        label(205,37,['yo','tú','mis vecinos'][i],blue,18)+label(205,65,['me levanto','te levantas','se levantan'][i],clay,19);
      caption = ['我在六点半起床。','你总是七点起床。','邻居们有时八点起床。'][i];
      break;
    }
    case 'm10-l1': {
      const xs = [49,151,257];
      drawing = axis + xs.map((x,j)=> {
        const color = j === i ? clay : muted;
        return label(x,23,['车票','收据','明信片'][j],color)+
          dot(x,47,color,j===i ? 7 : 4)+label(x,77,['llegué','comí','escribí'][j],color,16);
      }).join('');
      caption = '回想昨天的行程，三件事都已经发生。';
      break;
    }
    case 'm11-l2': {
      const x = [71,172,267][i];
      drawing = line(12,306,25,i === 0 ? blue : muted,3,true)+
        label(53,15,'llovía',blue)+line(12,218,49,blue,5)+label(54,41,'leía',blue)+
        `<path d="M${x} 23V65" stroke="${clay}" stroke-width="1.5" stroke-dasharray="3 3"/>`;
      if (i>=1) drawing+= dot(172,49,clay,6)+label(163,81,'sonó',clay);
      if (i===2) drawing+=dot(218,49,clay)+dot(274,49,clay)+label(216,68,'dejé',clay)+label(272,84,'contesté',clay);
      caption = ['雨一直下，阅读也在进行。','铃声插进了阅读这段时间。','放下书，接电话。两个动作有先后。'][i];
      break;
    }
    case 'm14-l1': {
      const x = [39,155,278][i];
      drawing = axis + line(84,224,47,blue,9)+label(154,22,'leer',blue,17)+
        dot(x,47,clay,7)+label(x,79,['还没读','读到一半','刚读完'][i],clay);
      caption = '蓝线是阅读的时段，圆点是说话的这一刻。';
      break;
    }
    case 'm18-l1': {
      drawing = axis + [62,247].map((x,j)=>
        dot(x,47,j===i||i===2?clay:muted,j===i?7:4)+label(x,25,['列车出发','我到站'][j],blue)+
        label(x,76,['08:05','08:10'][j],blue)).join('');
      if (i===2) drawing+=line(82,237,42,clay,2,true)+arrow(74,42,-1,clay)+label(149,66,'ya',clay,17);
      caption = ['先说出发这件事。','讲到五分钟后，动词也换了主语。','从到站那一刻回望。出发没有发生第二次。'][i];
      break;
    }
    case 'm20-l1': {
      drawing = [0,1,2].map(j=>{
        const active = i===1 || j===i, x = 56+j*104;
        const color = active ? (i===2 ? clay : blue) : muted;
        return `<rect x="${x-41}" y="7" width="82" height="75" rx="5" fill="var(--card)" stroke="${active?color:'var(--line)'}" ${i===2&&j===2?'stroke-dasharray="3 4"':''}/>`+
          label(x,31,['昨天','今天','明天'][j],color)+line(x-40,x+40,40,'var(--line)',1)+
          (active ? label(x,67,['llegué','llego','llegue'][i],color,16) : '');
      }).join('');
      caption = ['一次已经发生的到家。','重复出现的习惯。','一次还没发生的到家。'][i];
      break;
    }
    case 'm22-l2': {
      const now = [59,246,39][i], arrival = [235,74,164][i];
      drawing = axis+label(now,24,'现在',blue)+dot(now,47,blue)+
        `<circle cx="${arrival}" cy="47" r="6" stroke="${clay}" stroke-width="2" fill="var(--card)"/>`+
        label(arrival,77,'抵达',clay);
      if(i===2) drawing+=line(177,263,47,clay,2,true)+arrow(270,47,1,clay)+dot(279,47,blue)+label(279,24,'报信',blue);
      caption = ['抵达还在现在之后。','估计已经抵达，仍在等消息。','报信在未来，抵达又早于报信。'][i];
      break;
    }
    case 'm26-l1': {
      drawing = axis + [51,151,264].map((x,j)=>{
        const color=j===i?clay:muted;
        return label(x,21,['昨天','刚才','现在'][j],color)+
          (i===j ? label(x,54,'?',color,24)+label(x,81,['工作忙','错过车','在路上'][i],color) : dot(x,47,color,3));
      }).join('');
      caption = '问号指向猜测所涉及的时间。说话的人一直在现在。';
      break;
    }
    case 'm27-l2': {
      drawing = label(52,20,'当年',muted)+label(267,20,'今天',muted)+
        line(52,267,36,muted,1)+dot(52,36,muted)+dot(267,36,muted)+
        line(52,i===0?140:267,54,clay,2,true)+label(54,81,'去智利',clay);
      if(i===2) drawing+=arrow(48,54,-1,clay)+label(264,81,'感到遗憾',blue);
      else drawing+=arrow(i===0?145:273,54,1,clay)+label(i===0?145:258,81,i===0?'见家人':'说得更好',clay);
      caption = ['想象的条件和结果都在过去。','想象的结果延伸到了今天。','今天回想当年的选择。'][i];
      break;
    }
    default: return box;
  }
  // Strings in the drawing are authored constants above, never learner input.
  svg.innerHTML = drawing;
  box.append(svg, element('p','escena-caption',caption));
  return box;
}

function wordAssembly(scene, shell) {
  const caseStudy = scene.cases[0];
  const target = element('p','escena-target',caseStudy.zh);
  const bench = element('div','escena-bench');
  bench.lang = 'es';
  const pool = element('div','escena-words');
  pool.lang = 'es';
  const feedback = element('p','escena-note');
  feedback.setAttribute('role','status');
  const controls = element('div','escena-options');
  const chosen = [];
  const tokens = scene.words.map((word, i) => button(word,'',() => {
    const hadFocus = document.activeElement === tokens[i];
    chosen.push(i);
    draw();
    if (hadFocus) {
      const remaining = Array.from(pool.querySelectorAll('button:not(:disabled)'));
      const next = remaining.find(t => tokens[i].compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING);
      (next || remaining[0] || undo).focus({preventScroll:true});
    }
  }));
  // A fixed permutation makes comparison and classroom demonstration repeatable.
  [...tokens.filter((_,i) => i%2), ...tokens.filter((_,i) => !(i%2))].forEach(item => pool.append(item));
  const undo = button('撤回一块','quiet',() => {
    const last = chosen.pop();
    draw();
    tokens[last]?.focus();
  });
  const reset = button('重新拼','quiet',() => { chosen.length = 0; draw(); pool.firstElementChild?.focus(); });
  const hint = button('看提示','quiet',() => { feedback.textContent = scene.hint; });
  const listen = speechButton(caseStudy.es);
  controls.append(undo,reset,hint);
  shell.append(target,bench,pool,controls,feedback);
  function draw() {
    stopReading();
    bench.replaceChildren();
    tokens.forEach((token, i) => { token.disabled = chosen.includes(i); });
    undo.disabled = reset.disabled = !chosen.length;
    if (!chosen.length) bench.append(element('span','escena-empty','点下面的词块，拼出这句回话。'));
    chosen.forEach(i => bench.append(element('span','escena-word',scene.words[i])));
    const wrong = chosen.findIndex((v,i) => v !== i);
    const complete = chosen.length === scene.words.length && wrong < 0;
    bench.classList.toggle('assembled', complete);
    hint.hidden = complete;
    feedback.textContent = complete ? caseStudy.note : wrong >= 0 ?
      `和这段原话从第 ${wrong+1} 块开始不同。${scene.hint}` :
      chosen.length ? `已放好 ${chosen.length} 块，还差 ${scene.words.length - chosen.length} 块。` : '按给出的句首和句意还原。不计入测验成绩。';
    if (complete) controls.append(listen);
    else listen.remove();
  }
  draw();
}

function buildScene(scene, lessonId) {
  const shell = element('div', `escena escena-${scene.kind}`);
  shell.dataset.scene = scene.kind;
  shell.append(element('h3','',scene.title), element('p','escena-lead',scene.lead));
  if (scene.kind === 'order') {
    wordAssembly(scene, shell);
    return shell;
  }

  const rows = scene.cases;
  const panel = element('div','escena-view');
  const reply = element('div','escena-reply');
  const analysis = element('div','escena-insight');
  const control = element('div','escena-select');
  const sketch = element('div');
  const live = element('div','escena-live');
  live.setAttribute('aria-live','polite');
  live.setAttribute('aria-atomic','true');
  live.append(panel, reply, analysis);
  let current = 0;
  let showForms = true;
  let range;
  const axes = scene.axes || [rows.map(row => row.label)];
  const selected = axes.map(() => 0);
  const groups = axes.map((labels, axis) => {
    const group = element('div','escena-options');
    group.setAttribute('role','group');
    group.setAttribute('aria-label',labels.join(' / '));
    const picks = labels.map((text, i) => {
      const pick = button(text,'escena-choice', () => {
        selected[axis] = i;
        current = scene.kind === 'grid' ? selected[0]*axes[1].length + selected[1] : i;
        update();
      });
      if (scene.kind === 'inspect') {
        pick.append(markedSentence(rows[i].es, false));
      }
      group.append(pick);
      return pick;
    });
    control.append(group);
    return picks;
  });
  if (scene.kind === 'time') {
    range = document.createElement('input');
    range.type = 'range'; range.min = 0; range.max = rows.length-1; range.step = 1;
    range.setAttribute('aria-label','移动叙述视角');
    range.addEventListener('input', () => {
      current = selected[0] = Number(range.value); update();
    });
    control.prepend(range);
  }
  if (scene.kind === 'edit' || scene.kind === 'chat') {
    const original = element('div','escena-original');
    original.append(element('span','',scene.kind === 'chat' ? '对方' : '原文'),
      markedSentence(scene.original || scene.opening));
    shell.append(original);
  }
  const tools = element('div','escena-tools');
  const marks = button('隐藏重点','quiet', () => {
    showForms = !showForms;
    marks.textContent = showForms ? '隐藏重点' : '标出变化';
    marks.setAttribute('aria-pressed',String(showForms));
    update();
  });
  marks.setAttribute('aria-pressed','true');
  tools.append(marks);
  if (scene.kind === 'inspect') shell.append(control,live);
  else if (scene.picture || range) shell.append(control,sketch,live);
  else shell.append(control,live);
  shell.append(tools);

  function update() {
    stopReading();
    const row = rows[current];
    groups.forEach((picks, axis) => picks.forEach((pick, i) => pick.setAttribute('aria-pressed',String(selected[axis] === i))));
    if (range) {
      sketch.replaceChildren(timePanel(lessonId, current));
      range.value = current;
      range.setAttribute('aria-valuetext',row.label);
    }
    if (scene.picture) sketch.replaceChildren(objectDrawing(scene.picture,...selected));
    panel.replaceChildren(markedSentence(row.es, showForms),element('span','escena-zh',row.zh));
    if (row.reply) reply.replaceChildren(element('span','','对方'),markedSentence(row.reply));
    analysis.replaceChildren(element('p','escena-note',row.note));
    tools.querySelector('.escena-speak')?.remove();
    tools.append(speechButton(row.es));
  }
  update();
  return shell;
}
