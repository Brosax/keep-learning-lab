(() => {
  'use strict';
  const panel = document.querySelector('#matter-lux');
  if (!panel) return;
  const find = s => panel.querySelector(s);
  const raw = find('#lux-raw');
  const choices = [...panel.querySelectorAll('.lux-samples button')];
  let lit = true;
  function receive(message) {
    const reading = Number(message);
    const invalid = message === 'null';
    const valid = !invalid && reading > 0;
    const lux = valid ? Math.pow(10,(reading-1)/10000) : 0;
    const formatted = valid ? `${Number(lux.toFixed(3))} lx` : invalid ? '无效' : '< 1 lx';
    // Zero and null are protocol cases, outside the slider's numeric domain.
    if (valid) raw.value = message;
    raw.setAttribute('aria-valuetext', `${raw.value}，${valid ? formatted : '拖动以恢复正常测量'}`);
    choices.forEach(button => button.setAttribute('aria-pressed',String(button.value === message)));
    if (!invalid) {
      lit = lux < 300;
      find('[data-daylight]').setAttribute('opacity', String(.07 + .93 * Math.sqrt(lux / 1000)));
    }
    panel.classList.toggle('no-number', !valid);
    find('[data-lamp]').setAttribute('opacity',lit ? '1' : '0');
    find('[data-lamp-caption]').textContent = invalid ? '保持' : lit ? '开灯' : '关灯';
    find('#lux-count').textContent = message;
    find('#lux-value').textContent = formatted;
    find('.lux-line > div').style.width = `${lux / 10}%`;
    const state = lit ? '亮' : '灭';
    find('.lux-feedback').textContent = invalid
      ? `null 表示测量无效。沿用上一次窗景，暂停自动控制，台灯保持原状（${state}）。`
      : !valid
        ? '0 表示照度低于设备可测的下限。只知道这里不足 1 lx，已经足够判断要开灯。'
        : `10 的 ${(reading-1)/10000} 次方约为 ${formatted}，${lit ? '低于' : '达到或超过'} 300 lx。${lit ? '开灯。' : '关灯。'}`;
  }
  raw.addEventListener('input', () => receive(raw.value));
  choices.forEach(button => button.addEventListener('click', () => receive(button.value)));
  receive(raw.value);
})();
