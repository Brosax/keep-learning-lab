/* One local rule, two placements for the controller. No network request or real device. */
(() => {
  'use strict';
  const room = document.getElementById('reading-room');
  if (!room) return;
  const find = name => room.querySelector(`[data-room-status="${name}"]`);
  const control = key => room.querySelector(`[data-room-action="${key}"]`);
  const slider = room.querySelector('[data-room-lux]');
  const modes = room.querySelectorAll('[data-room-mode]');
  const jump = room.querySelector('[data-room-jump]');
  const initial = { seat: true, network: true, mode: 'cloud', lamp: true, lux: 120 };
  const state = { ...initial };

  function update() {
    const { seat, network, mode, lux } = state;
    const wantsLight = seat && lux < 300;
    const connected = network || mode === 'local';
    // The actuator latches its previous command while its controller is unreachable.
    if (connected) state.lamp = wantsLight;
    const lamp = state.lamp;
    room.classList.toggle('is-empty', !seat);
    room.classList.toggle('is-offline', !network);
    room.classList.toggle('is-dark', !lamp);
    room.classList.toggle('is-held', !connected);
    room.style.setProperty('--ei-daylight', (lux / 600).toFixed(3));
    room.querySelector('#room-picture').textContent =
      `阅览室，${seat ? '读者在座' : '读者离开'}，自然照度 ${lux} lx，${lamp ? '灯亮' : '灯灭'}，${network ? '外网连接' : '外网断开'}。`;
    control('seat').textContent = seat ? '读者离座' : '读者入座';
    control('network').textContent = network ? '断开外网' : '恢复外网';
    modes.forEach(b => b.setAttribute('aria-pressed', String(mode === b.dataset.roomMode)));
    room.querySelector('#room-lux').textContent = lux + ' lx';
    find('seat').textContent = seat ? '座椅有压力' : '座椅无压力';
    find('network').textContent = network ? '外网连接' : '外网断开';
    find('lamp').textContent = lamp ? '灯亮' : '灯灭';

    let msg, link;
    if (!connected) {
      msg = lamp === wantsLight ?
        '云端已失联。开关还在执行上一次指令，当前结果碰巧合适。试着改变座椅状态，或把照度调过 300 lx。' :
        `按现场读数该${wantsLight ? '开' : '关'}灯了。云端的新指令却传不过来。切到本地决策，看看同一组读数会让开关做什么。`;
      link = ['m23.html#s1', 'M23 · 数据在哪里处理'];
    } else if (!network) {
      msg = `本地控制器仍能读到照度与座椅压力，已经按现场条件${lamp ? '开' : '关'}灯。外网中断影响远程查看，室内控制回路仍然完整。`;
      link = ['m21.html#ei-lab', 'M21 · 服务换了怎么办'];
    } else if (!seat) {
      msg = '座椅没有压力，灯就熄灭。若有人站在桌边查书，系统会错过他。什么传感器可以提供第二条线索？';
      link = ['m13.html#ei-lab', 'M13 · 静止的人会消失吗'];
    } else if (lux >= 300) {
      msg = `窗边照度达到 ${lux} lx，按规则已足够亮。若窗帘只遮住了桌面，测点能代表阅读位置吗？`;
      link = ['m22.html#s2', 'M22 · 选什么传感器'];
    } else {
      msg = `座椅报告有人，照度只有 ${lux} lx。${mode === 'cloud' ? '云端收到两项读数，发回开灯指令。' : '本地控制器就能决定开灯。试试断开外网，再改变照度。'}`;
      link = mode === 'cloud' ? ['m23.html#s1', 'M23 · 看云端与本地的分工'] : ['m33.html#ei-lab', 'M33 · 哪些读数需要上传'];
    }
    find('result').textContent = msg;
    [jump.href, jump.textContent] = link;
  }

  slider.addEventListener('input', () => { state.lux = Number(slider.value); update(); });
  modes.forEach(b => b.addEventListener('click', () => { state.mode = b.dataset.roomMode; update(); }));
  for (const key of ['seat', 'network']) {
    control(key).addEventListener('click', () => { state[key] = !state[key]; update(); });
  }
  control('reset').addEventListener('click', () => {
    Object.assign(state, initial);
    slider.value = state.lux;
    update();
  });
  update();
})();
