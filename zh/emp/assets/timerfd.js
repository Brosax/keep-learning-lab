(() => {
  'use strict';
  const root = document.querySelector('#timerfd');
  if (!root) return;
  const get = s => root.querySelector(s);
  const lang = document.documentElement.lang.split('-')[0];
  const text = (zh,en,es) => lang === 'es' ? es : lang === 'en' ? en : zh;
  const period = 50;
  const end = 300;
  let now, taken;
  const events = get('.tfd-events');
  const advance = [...root.querySelectorAll('[data-tick]')];
  const take = get('[data-take]');
  const back = get('[data-rewind]');
  const pending = () => Math.floor(now/period) - taken;
  const result = get('.tfd-explain');

  function draw() {
    get('[data-now]').textContent = now + ' ms';
    get('.tfd-track').style.setProperty('--pos', now / end * 100 + '%');
    const due = Math.floor(now / period);
    events.innerHTML = Array.from({length:6}, (_, i) =>
      `<span data-state="${i < taken ? 'taken' : i < due ? 'waiting' : 'future'}">${(i+1)*period}</span>`
    ).join('');
    get('[data-unread]').textContent = String(pending());
    for (const button of advance) button.disabled = Number(button.dataset.tick) + now > end;
    get('[data-sig]').textContent = '—';
    get('[data-fd]').textContent = '—';
    const n = pending();
    result.textContent = text(
      `到 ${now} ms，两种定时器各有 ${n} 次到期未处理。现在取走通知，你预计会读到什么？`,
      `At ${now} ms each timer has ${n} unhandled expirations. Predict the two results before collecting.`,
      `En el instante ${now} ms hay ${n} vencimientos sin atender en cada temporizador. ¿Qué devolverá cada mecanismo?`);
  }

  take.addEventListener('click',()=>{
    const n = pending();
    taken += n;
    draw();
    get('[data-sig]').textContent = n ? String(n - 1) : text('无信号','No signal','Sin señal');
    get('[data-fd]').textContent = n ? String(n) : 'EAGAIN';
    if (n) {
      result.textContent = text(
        `${now} ms 取到一条信号，额外到期 ${n-1} 次。另一路 read 返回 8 个字节，缓冲区的值是 ${n}。两路都已取完。`,
        `At ${now} ms one signal covers the first expiration and ${n-1} extra. The other timer returns 8 bytes from read, with ${n} in the buffer. Both are now clear.`,
        `A los ${now} ms llega una señal por el primer vencimiento y hay ${n-1} adicionales. En el otro temporizador, read devuelve 8 bytes y deja ${n} en el búfer. No queda nada pendiente.`);
    } else {
      result.textContent = text(
        '没有新信号，这次不调用 timer_getoverrun。非阻塞 read 返回 −1，errno 是 EAGAIN。时间向前走到下一次到期后再读。',
        'No new signal, so we skip timer_getoverrun. Nonblocking read returns −1 with errno set to EAGAIN. Advance to another expiration before the next read.',
        'No hay una señal nueva y no se consulta timer_getoverrun. La lectura no bloqueante devuelve −1 con errno igual a EAGAIN. Avanza hasta otro vencimiento o reinicia.');
    }
  });
  for (const button of advance) {
    button.addEventListener('click',()=>{
      now += Number(button.dataset.tick);
      draw();
      if (button.disabled) take.focus({preventScroll:true});
    });
  }
  function setTime(ms) {
    now = ms;
    taken = 0;
    draw();
  }
  back.addEventListener('click',()=>setTime(0));
  get('[data-restore]').addEventListener('click',()=>setTime(160));
  setTime(160);
})();
