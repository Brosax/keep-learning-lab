/* EMP · deterministic, local models for the three editions.
   No device, process or network access. The only variable inputs are button
   indices and bounded numbers. Rendered text comes from these course notes. */
(() => {
  'use strict';
  const lab = document.querySelector('[data-emp-trace]');
  if (!lab) return;
  const language = document.documentElement.lang.split('-')[0];
  const t = (zh, en, es) => language === 'es' ? es : language === 'en' ? en : zh;
  const get = selector => lab.querySelector(selector);
  const all = selector => Array.from(lab.querySelectorAll(selector));
  const say = (selector, value) => { get(selector).textContent = value; };
  const again = t('重来','Reset','Reiniciar');

  function choices(key, label, options, start = 0) {
    return `<div class="em-pick" role="group" data-em-pick="${key}" aria-label="${label}">
      ${options.map((name,i) => `<button type="button" aria-pressed="${i===start}" data-em-option="${i}">${name}</button>`).join('')}
    </div>`;
  }
  function bind(key, handler) {
    const group = get(`[data-em-pick="${key}"]`);
    group.addEventListener('click', event => {
      const current = event.target.closest('button');
      if (!current) return;
      for (const other of group.querySelectorAll('button')) {
        other.setAttribute('aria-pressed', String(current === other));
      }
      handler(Number(current.dataset.emOption));
    });
  }

  // The home screen is a set of traces from the same fictional logger.
  function cases() {
    const names = [
      t('程序无法启动','No launch','No arranca'),
      t('少记一次','Lost count','Falta un registro'),
      t('采样变慢','Late samples','Muestras tardías'),
      t('读到半条记录','Partial line','Línea incompleta')
    ];
    const clues = [
      {
        title:t('文件就在板子上，为什么没进 main？','The file is on the board. Why does main never run?','El archivo está en la placa. ¿Por qué no se ejecuta main?'),
        info:t('先查可执行文件里的机器类型，再看内核能否找到程序指定的加载器。','Read the machine type in the executable, then check whether the kernel can find the requested loader.','Lee la arquitectura del ejecutable y comprueba si el núcleo encuentra el cargador que pide el programa.'),
        action:t('更换编译目标','Change the build target','Cambiar la arquitectura de destino'),
        display:`<div class="em-chip-view"><span>ELF<br><b>x86-64</b></span><i>→</i><span>ARM<br><b>Linux</b></span></div><code>execve() → ENOEXEC</code>`
      },
      {
        title:t('两个线程各记一次，计数只从 5 变到 6','Two increments take the counter from 5 to 6','Dos incrementos y el contador solo pasa de 5 a 6'),
        info:t('每个线程都读到 5，再把 6 写回去。哪一步换个顺序就能得到 7？','Both threads read 5 and both write 6. Which operation could you move to end up with 7?','Los dos hilos leen 5 y escriben 6. ¿Qué operación moverías para que el resultado fuera 7?'),
        action:t('接手线程调度','Schedule the threads','Elegir el orden de los hilos'),
        display:`<div class="em-lanes"><span>A</span><b>R 5</b><i></i><b>W 6</b><i></i><span>B</span><i></i><b>R 5</b><i></i><b>W 6</b></div><code>${t('读','Read','Leer')} R · ${t('写','Write','Escribir')} W</code>`
      },
      {
        title:t('设定 50 ms，为什么每 64 ms 才来一条？','A 50 ms interval produces a reading every 64 ms','Con un periodo de 50 ms, ¿por qué llega un dato cada 64 ms?'),
        info:t('记录一次耗时 10 ms。再睡 50 ms，唤醒又迟了 4 ms。下一次该从哪个时刻算起？','Recording takes 10 ms. The thread then sleeps for 50 ms and wakes up 4 ms late. Where should the next interval start?','Registrar el dato lleva 10 ms. El hilo duerme 50 ms más y se despierta con 4 ms de retraso. ¿Desde qué instante conviene contar el próximo periodo?'),
        action:t('对齐两条时间线','Compare wake-up times','Comparar los instantes de inicio'),
        display:`<div class="em-period"><span>10</span><span>50</span><span>4</span></div><code>0 → 64 → 128 → 192 ms</code>`
      },
      {
        title:t('明明写了两行，第一次读出了半个下一行','A read returns one line and part of the next','Una lectura trae una línea y el comienzo de otra'),
        info:t('每条记录以换行符结束。把读缓冲区改成 2 字节，观察两个换行符会落在哪一次读取里。','Each reading ends in a newline. Set the receive buffer to two bytes. Which reads will contain the two newlines?','Cada medida termina con un salto de línea. Prueba con un búfer de dos bytes. ¿En qué lecturas aparecen los dos saltos?'),
        action:t('自己划出记录边界','Reassemble the lines','Reconstruir las líneas'),
        display:`<div class="em-stream-preview"><span>2</span><span>1</span><span>↵</span><span>2</span><i>2</i><i>↵</i></div><code>read(4) → 21↵2</code>`
      }
    ];
    lab.innerHTML = choices('case', t('选择一条运行记录','Choose a trace','Elige una traza'),
      names.map((name,i) => `<small>T${i+1}</small>${name}`)) +
      `<div class="em-diagnosis">
        <div class="em-screen" aria-hidden="true"></div>
        <div><h3></h3><p role="status"></p><a class="em-go"></a></div>
      </div>`;
    function inspect(index) {
      const clue = clues[index];
      get('.em-screen').innerHTML = clue.display;
      say('h3',clue.title);
      say('[role=status]',clue.info);
      get('.em-go').setAttribute('href', `t${index+1}.html#lab`);
      say('.em-go', clue.action + ' →');
    }
    bind('case', inspect);
    inspect(0);
  }

  // T1. Linux on a specified ARMv7 hard-float target, native ELF handling only.
  function load() {
    const types = ['x86-64', 'ARM', 'ARM'];
    const names = [t('本机 gcc','Native gcc','gcc nativo'),
      t('ARM 动态链接','ARM dynamic','ARM dinámico'),
      t('ARM 静态链接','ARM static','ARM estático')];
    const interp = '/lib/ld-linux-armhf.so.3';
    let build = 0;
    lab.innerHTML = `
      ${choices('compiler', t('选择构建产物','Choose a binary','Elige un ejecutable'), names)}
      <label class="em-toggle"><input type="checkbox">
        <span>${t('在板子的根文件系统中提供','Include in the board’s root filesystem','Incluir en el sistema de archivos raíz de la placa')} <code>${interp}</code></span>
      </label>
      <div class="em-elf">
        <div class="em-binary"><b>logger.elf</b>
          <dl><dt>Machine</dt><dd class="em-machine"></dd>
              <dt>PT_INTERP</dt><dd class="em-interp"></dd></dl>
        </div>
        <ol class="em-gates">
          <li>${t('架构匹配','Match architecture','Verificar arquitectura')}</li>
          <li>${t('查找加载器','Find loader','Buscar cargador')}</li>
          <li><code>main()</code></li>
        </ol>
      </div>
      <div class="em-return" role="status"><code></code><p></p></div>
      <p class="em-quiet">${t(
        '模型假设 ARMv7 硬浮点 Linux，程序有执行权限，不启用模拟器，其他依赖都可用。切换的是构建产物，不会真的运行程序。',
        'The model assumes ARMv7 hard-float Linux, execute permission, no emulator and all other dependencies in place. Switching binaries simulates loading them.',
        'Suponemos Linux ARMv7 con ABI de coma flotante por hardware, permiso de ejecución, sin emulador y con las demás dependencias disponibles. Solo se simula la carga.'
      )}</p>`;
    function inspect() {
      const present = get('.em-toggle input').checked;
      const failure = build === 0 ? 0 : build===1 && !present ? 1 : -1;
      say('.em-machine', types[build]);
      say('.em-interp', ['/lib64/ld-linux-x86-64.so.2',interp,'—'][build]);
      const marks = all('.em-gates li');
      marks.forEach((stage,i) => {
        const state = failure === i ? 'fail' : failure >= 0 && i > failure ? 'later'
          : build===2 && i===1 ? 'skip' : 'ok';
        stage.dataset.state = state;
        stage.setAttribute('aria-label', stage.textContent + ' · ' + ({
          fail:t('失败','Failed','Error'), later:t('未到达','Not reached','Pendiente'),
          skip:t('跳过','Skipped','Omitido'), ok:t('通过','Passed','Correcto')
        })[state]);
      });
      const result = failure === 0
        ? ['ENOEXEC', t(
          '这份程序是给 x86-64 笔记本编译的。即使补齐 ARM 加载器，处理器也读不懂这些指令。切换到 ARM 动态链接试试。',
          'This executable targets the x86-64 laptop. Installing an ARM loader cannot change its instructions. Try a dynamic ARM build.',
          'Este binario se compiló para el portátil x86-64. Instalar el cargador de ARM no cambia sus instrucciones. Prueba el binario dinámico para ARM.')]
        : failure === 1
        ? ['ENOENT', t(
          '内核已经认出 ARM 指令，缺少的是 PT_INTERP 指向的文件。勾选根文件系统中的加载器，观察第三步。',
          'The kernel accepts the ARM machine type. The missing file is the one named by PT_INTERP. Include the loader and check the last step.',
          'El núcleo reconoce el tipo ARM. Falta el archivo indicado en PT_INTERP. Incluye el cargador y observa el último paso.')]
        : build === 1
        ? ['21 °C', t(
          '加载器已接手，找到了兼容的库。程序终于能输出第一条读数。去掉加载器再试一次。',
          'The loader finds compatible libraries and the program prints its first sample. Remove the loader to reproduce the failure.',
          'El cargador encuentra bibliotecas compatibles y el programa muestra la primera medida. Quita el cargador para reproducir el fallo.')]
        : ['21 °C', t(
          '这份静态程序没有 PT_INTERP，启动时跳过查找加载器。程序仍然必须符合目标架构和内核接口。',
          'This static binary has no PT_INTERP. The loader lookup is skipped. The target architecture and kernel interface still matter.',
          'El binario estático carece de PT_INTERP y omite la búsqueda del cargador. La arquitectura y la interfaz del núcleo siguen importando.')];
      say('.em-return code', result[0]);
      say('.em-return p', result[1]);
      get('.em-return').classList.toggle('em-error', failure >= 0);
    }
    bind('compiler', i => { build=i; inspect(); });
    get('.em-toggle input').addEventListener('change', inspect);
    inspect();
  }

  // T1 §2. AAPCS32 base and VFP calling conventions for the one formal
  // float parameter of a non-variadic void function. Show the register bits,
  // independent of the byte order in which the caller stores memory.
  function showArgument() {
    const root = document.querySelector('.em-abi');
    if (!root) return;
    const sample = root.querySelector('input');
    const abi = root.querySelector('select');
    const bits = new DataView(new ArrayBuffer(4));
    const cells = root.querySelectorAll('dd');
    function draw() {
      const sampleValue = Number(sample.value);
      bits.setFloat32(0, sampleValue);
      const raw = '0x' + bits.getUint32(0).toString(16).padStart(8, '0').toUpperCase();
      const index = abi.value === 'hard' ? 1 : 0;
      const name = index ? 's0' : 'r0';
      root.querySelector('output').textContent = sampleValue.toFixed(1) + 'f';
      sample.setAttribute('aria-valuetext', sampleValue.toFixed(1) + ' °C');
      cells.forEach((cell,i) => {
        cell.textContent = i === index ? raw : '—';
        cell.parentElement.classList.toggle('em-arg-active',i === index);
      });
      const reason = {
        soft: t('浮点运算由软件库处理，参数按基础调用约定传递。',
          'Arithmetic uses software routines and the argument follows the base convention.',
          'El cálculo usa rutinas de software y el argumento sigue el convenio básico.'),
        softfp: t('可以用硬件计算，但传参仍走基础调用约定。切到 hard 看看。',
          'Hardware arithmetic is possible while the argument still follows the base convention. Try hard.',
          'Se puede calcular por hardware y seguir pasando el argumento según el convenio básico. Prueba hard.'),
        hard: t('这里采用 VFP 调用约定。若被调函数按基础约定去 r0 取值，就找错了位置。',
          'The VFP variant applies. A callee expecting the base convention would look in r0 and miss this argument.',
          'Se usa la variante VFP. Si la función esperara el convenio básico, buscaría el dato en r0 y se equivocaría de registro.')
      };
      root.querySelector('[role=status]').textContent = name + ' ← ' + raw + ' · ' + reason[abi.value];
    }
    sample.addEventListener('input',draw);
    abi.addEventListener('change',draw);
    draw();
  }

  // T2. Each step is one sequentially consistent load or store. The optional
  // mutex protects the complete pair. fork() uses private, independent copies.
  function count() {
    const read = t('读','Read','Leer');
    const write = t('写','Write','Escribir');
    const waiting = t('等待锁','Lock held','En espera');
    const done = t('完成','Done','Listo');
    let mode = 0;
    let memory, step, held, local, events;
    lab.innerHTML = `
      ${choices('memory', t('选择共享方式','Choose a memory model','Elige un modelo de memoria'), [
        t('共享计数','Shared counter','Contador compartido'),
        t('互斥量','Mutex','Mutex'),
        t('fork 后的副本','After fork','Después de fork')])}
      <div class="em-counter">
        <div class="em-storage"><span></span><strong></strong></div>
        ${['A','B'].map((name,i) => `<div class="em-task"><b>${name}</b>
          <code>local = <span>—</span></code>
          <button type="button" data-em-step="${i}"></button>
        </div>`).join('')}
      </div>
      <div class="em-run"><ol aria-label="${t('执行顺序','Event order','Orden de ejecución')}"></ol>
        <button type="button" class="em-reset">↺ ${again}</button>
      </div>
      <p class="em-result" role="status"></p>
      <p class="em-quiet">${t(
        '每次加一都先原子地读出局部值，再把局部值加一后原子地写回。两次访问之间可以切换线程。普通 C 变量若发生数据竞争，行为未定义。',
        'One increment here consists of a separate atomic load and atomic store of the local value plus one. The pair can interleave. A data race on an ordinary C variable has undefined behavior.',
        'Cada incremento consta de una lectura atómica y una escritura atómica del valor local más uno. Ambas operaciones pueden intercalarse con las del otro hilo. Una carrera de datos sobre una variable ordinaria de C tiene comportamiento indefinido.'
      )}</p>`;

    function start(index) {
      mode = index;
      memory = [5,5];
      local = [null,null];
      step = [0,0];
      held = null;
      events = [];
      draw();
    }
    const blocked = i => mode === 1 && held !== null && held !== i;
    function advance(i) {
      if (step[i] === 2 || blocked(i)) return;
      const slot = mode === 2 ? i : 0;
      if (step[i] === 0) {
        if (mode === 1) held = i;
        local[i] = memory[slot];
      } else {
        memory[slot] = local[i]+1;
        held = null;
      }
      events.push({who:'AB'[i], op:step[i]++ === 0 ? 'R' : 'W', value:memory[slot]});
      draw();
      if (step[i] === 2) {
        const next = get('[data-em-step]:enabled') || get('.em-reset');
        next.focus({preventScroll:true});
      }
    }
    function draw() {
      say('.em-storage span', mode === 2
        ? t('各自的副本','Private copies','Copias privadas')
        : t('共享计数','Shared count','Cuenta compartida'));
      say('.em-storage strong', mode===2 ? `A = ${memory[0]} · B = ${memory[1]}` : `count = ${memory[0]}`);
      all('.em-task').forEach((row,i) => {
        const btn = row.querySelector('button');
        const label = step[i]===2 ? done : blocked(i) ? waiting : step[i] ? `${write} ${local[i]+1}` : read;
        btn.disabled = step[i]===2 || blocked(i);
        btn.textContent = `${'AB'[i]} · ${label}`;
        row.querySelector('code span').textContent = local[i] ?? '—';
        row.classList.toggle('em-owns', i===held);
      });
      get('.em-run ol').innerHTML = Array.from({length:4},(_,i) => {
        const ev = events[i];
        return ev ? `<li data-thread="${ev.who}">${ev.who} ${ev.op}${ev.value}</li>` : `<li>·</li>`;
      }).join('');
      let tip;
      if (events.length === 4) {
        tip = mode === 2 ? t(
          '父子进程各写了自己的副本，两个 6 并不会自动汇成一个 7。要得到总数，需要显式传递结果或使用共享内存并同步。',
          'Each process updated a private copy. Two sixes do not combine automatically. Return the results explicitly or synchronize a shared region.',
          'Cada proceso ha actualizado su propia copia. Dos seises no se combinan solos. Hay que comunicar los resultados o sincronizar una región compartida.')
          : memory[0]===6 ? t(
          '丢了一次更新。两个读操作都拿到 5，后写回的 6 覆盖了前一个 6。给这对操作加锁再试。',
          'One update was lost. Both reads saw 5, so the second write stored another 6. Try protecting the whole pair with the mutex.',
          'Se perdió un incremento. Las dos lecturas dieron 5 y la segunda escritura volvió a guardar 6. Prueba a proteger el par completo con un mutex.')
          : mode===1 ? t(
          '第二次读取等到锁释放才看到 6，所以最后写入 7。先让 B 运行也能得到 7。',
          'The second read waited for the lock and saw 6, so the final write stored 7. Start with B and check the result again.',
          'La segunda lectura esperó al desbloqueo y obtuvo 6. La última escritura guardó 7. Empieza por B para comprobarlo.')
          : t(
          '这次读写恰好依次完成。再试 A 读、B 读、A 写、B 写，看看 7 是否有保证。',
          'This order happened to work. Reset, then try A read, B read, A write, B write. Is 7 guaranteed?',
          'Este orden ha funcionado. Reinicia y prueba a leer A y B antes de escribir A y B. ¿Está garantizado el 7?');
      } else if (held !== null) {
        tip = t(`${'AB'[held]} 持有互斥量。写回后才释放，另一边暂时不能读取。`, `${'AB'[held]} owns the mutex until it writes. The other thread has to wait before reading.`, `${'AB'[held]} conserva el mutex hasta escribir. El otro hilo debe esperar antes de leer.`);
      } else if (mode===2) {
        tip = step.includes(2) ? t(
          '一份副本已经写成 6。另一边仍从自己的 5 出发，两边的写入都保留着。',
          'One private copy now holds 6. The other process still starts from its own 5. Each write stays in its own copy.',
          'Una copia ya vale 6. El otro proceso sigue partiendo de su propio 5. Cada escritura permanece en su copia.')
          : t('fork 时两份私有内存都从 5 开始。观察 A 写入后 B 的值。','Both private copies start at 5. Watch B’s copy when A writes.','Tras fork ambas copias empiezan en 5. Observa la de B cuando A escribe.');
      } else if (mode===1) {
        tip = events.length ? t(
          '锁已释放。另一个线程现在能读到更新后的 6。它下一步将写回多少？',
          'The lock is free. The next reader will see the updated 6. What will it write?',
          'El mutex está libre. El siguiente hilo ya puede leer el nuevo valor, 6. ¿Qué escribirá?')
          : t('任选一边先读。试着让另一个线程在它写回前也读一次。','Choose a reader. Can the other thread read before the first writes?','Elige quién lee primero. ¿Puede el otro hilo leer antes de la escritura?');
      } else if (local[0]===5 && local[1]===5) {
        tip = t('A 和 B 手里的数相同。第二次写回还会增加计数吗？','Both local snapshots are 5. Will the second write raise the counter?','Ambas copias locales valen 5. ¿Incrementará el contador la segunda escritura?');
      } else if (events.length > 1) {
        tip = t('第一次写回已经完成，另一个线程会在 6 的基础上加一。','The first store finished before the second load. The other worker can increment 6.','La primera escritura terminó antes de la segunda lectura. El otro hilo puede incrementar 6.');
      } else if (events.length === 1) {
        tip = t('一边已经读到 5。让另一边此时读，或先把这个 5 加一写回，结果会相同吗？','One reader has 5. Would reading on the other side now give the same result as waiting for the first write?','Un hilo ya ha leído 5. ¿Dará el mismo resultado leer ahora con el otro hilo que esperar a la primera escritura?');
      } else {
        tip = t('R 表示读，W 表示写。让 A 和 B 都先读，再各写一次。','R means read, W means write. Have A and B both read before either writes.','R indica lectura y W escritura. Haz que ambos lean antes de que escriba ninguno.');
      }
      say('.em-result',tip);
    }
    bind('memory', start);
    all('[data-em-step]').forEach((button,i) => button.addEventListener('click', () => advance(i)));
    get('.em-reset').addEventListener('click', () => start(mode));
    start(0);
  }

  // T3. The next absolute deadline is anchored to t0. In this example we
  // attempt every release, never skip, and add latency only after real sleep.
  function clock() {
    const labels = [
      t('周期 P','Period P','Periodo P'),
      t('工作 W','Work W','Trabajo W'),
      t('唤醒延迟 L','Wake latency L','Latencia L')
    ];
    const tracks = [
      t('计划','Target','Objetivo'),
      t('相对睡眠','Relative','Relativo'),
      t('绝对时刻','Absolute','Absoluto')
    ];
    const initial = [50,10,4];
    const bounds = [[20,100,5],[0,80,2],[0,10,1]];
    lab.innerHTML = `
      <div class="em-clocks">${labels.map((label,i) => `<div>
        <label for="em-time-${i}">${label}</label><output for="em-time-${i}"></output>
        <input id="em-time-${i}" type="range" min="${bounds[i][0]}" max="${bounds[i][1]}" step="${bounds[i][2]}" value="${initial[i]}" aria-label="${label} (ms)">
      </div>`).join('')}</div>
      <div class="em-trackers" aria-hidden="true">${tracks.map((label,i) =>
        `<div class="em-lane em-track-${i}"><strong>${label}</strong><span></span></div>`).join('')}
      </div>
      <table class="em-times">
        <caption>${t('前五次开始时刻，单位 ms','First five start times in ms','Primeros cinco inicios en ms')}</caption>
        <thead><tr><th scope="col">#</th>${tracks.map(s=>`<th scope="col">${s}</th>`).join('')}</tr></thead>
        <tbody></tbody>
      </table>
      <p class="em-result" role="status"></p>
      <div class="em-presets">
        <button type="button" data-em-clock="0">↺ ${again}</button>
        <button type="button" data-em-clock="1">20 + 2 ms</button>
        <button type="button" data-em-clock="2">${t('模拟超期','Try an overrun','Simular sobrecarga')}</button>
      </div>
      <p class="em-quiet">${t(
        '每次工作用时相同，仅在确实睡眠后加上固定唤醒延迟。绝对模式若已错过目标就立即开始，不跳过任何一次。这是方便计算的策略，真实系统的调度延迟会变。',
        'Work time is fixed. Wake latency applies only after actual sleep. The absolute loop starts immediately if late and never skips a sample. Real scheduling delays vary.',
        'El trabajo dura siempre lo mismo. La latencia solo se suma si el hilo ha dormido. El bucle absoluto empieza de inmediato si llega tarde y nunca omite una muestra. En la práctica, el retraso del planificador varía.'
      )}</p>`;
    const inputs = all('.em-clocks input');
    const outputs = all('.em-clocks output');
    function compute() {
      const [P,W,L] = inputs.map((input,i) => {
        outputs[i].textContent = input.value + ' ms';
        input.setAttribute('aria-valuetext', input.value + ' ms');
        return Number(input.value);
      });
      const target = [0], relative = [0], absolute = [0];
      let missed = 0;
      for (let k=1; k<=4; k++) {
        const deadline = P*k;
        const finish = absolute[k-1] + W;
        target.push(deadline);
        relative.push(relative[k-1] + W + P + L);
        absolute.push(finish >= deadline ? finish : deadline + L);
        if (finish > deadline) missed++;
      }
      const series = [target,relative,absolute];
      const max = relative[4];
      all('.em-lane span').forEach((el,i) => {
        const points = (values, tag) => values.map(value => `<${tag} style="left:${100*value/max}%"></${tag}>`).join('');
        el.innerHTML = points(target,'i') + points(series[i],'b');
      });
      get('.em-times tbody').innerHTML = target.map((value,i) =>
        `<tr><th scope="row">${i+1}</th>${series.map(times => `<td>${times[i]}</td>`).join('')}</tr>`).join('');
      const dR = relative[4]-target[4], dA = absolute[4]-target[4];
      const summary = t(
        `第 5 次开始时，相对睡眠晚 ${dR} ms，绝对时刻晚 ${dA} ms。`,
        `On start 5 the relative loop is ${dR} ms late and the absolute loop is ${dA} ms late. `,
        `En el quinto inicio, el retraso es de ${dR} ms con espera relativa y de ${dA} ms con espera absoluta. `
      );
      const hint = missed ? t(
        `有 ${missed} 个目标在上轮工作结束前就已到达。固定目标也补不回过长的工作时间。`,
        `The previous job was still running at ${missed} scheduled starts. Fixed deadlines cannot shorten the work.`,
        `En ${missed} instantes previstos aún seguía en curso el trabajo anterior. Fijar objetivos no acorta el trabajo.`)
        : W+L === 0 ? t('三条线完全重合。试着增加工作时间。','All three tracks coincide. Add some work.','Las tres líneas coinciden. Aumenta el tiempo de trabajo.')
        : W === P ? t(
          '工作刚好占满周期，没有睡眠，也没有余量。','Work fills the period exactly. There is no sleep and no slack.','El trabajo ocupa todo el periodo. No hay espera ni margen.')
        : t('相对睡眠每轮多算 W + L。绝对时刻从零点推算，前一轮的延迟有机会被下一次等待吸收。',
          'Relative sleep adds W + L to each period. Fixed targets let the next wait absorb earlier delay.',
          'La espera relativa añade W + L a cada periodo. Con objetivos fijos, la siguiente espera puede absorber el retraso previo.');
      say('.em-result', summary+hint);
    }
    inputs.forEach(input => input.addEventListener('input', compute));
    all('[data-em-clock]').forEach((btn,i) => btn.addEventListener('click', () => {
      const preset = [initial,[20,2,0],[50,64,4]][i];
      inputs.forEach((input,j) => { input.value = preset[j]; });
      compute();
    }));
    compute();
  }

  // T4. Every byte has already arrived. A stream read returns the largest
  // possible prefix for this demonstration, while recvfrom consumes a datagram.
  function bytes() {
    const payload = ['2','1','↵','2','2','↵'];
    const lengths = [2,3,4,6];
    let capacity = 4;
    let udp = false;
    let offset, kept, gone, lines, tail, history;
    const readLabel = t('再读一次','Read again','Leer otra vez');
    lab.innerHTML = `
      <div class="em-presets">
        ${choices('transport',t('传输方式','Transport','Transporte'),['TCP','UDP'])}
        <span>${t('缓冲区大小，字节','Buffer size in bytes','Tamaño del búfer en bytes')}</span>
        ${choices('size',t('接收缓冲区大小','Receive buffer size','Tamaño del búfer de recepción'),lengths,2)}
      </div>
      <div class="em-queue" aria-hidden="true">${payload.map((ch,i) => `<span data-em-byte="${i}">${ch}</span>`).join('')}</div>
      <div class="em-byte-actions">
        <button type="button" class="em-read"></button>
        <button type="button" class="em-reset">↺ ${again}</button>
      </div>
      <div class="em-log"><ol aria-label="${t('已完成的读取','Completed reads','Lecturas realizadas')}"></ol></div>
      <p class="em-result" role="status"></p>
      <p class="em-quiet"></p>`;
    function reset() {
      offset = 0;
      kept = new Set();
      gone = new Set();
      lines = [];
      tail = '';
      history = [];
      draw();
    }
    function draw() {
      const done = offset === payload.length;
      const call = (udp ? 'recvfrom' : 'read') + '(' + capacity + ')';
      all('[data-em-byte]').forEach((node,i) => {
        node.dataset.state = gone.has(i) ? 'lost' : kept.has(i) ? 'kept' : 'waiting';
      });
      get('.em-queue').classList.toggle('em-dgram',udp);
      get('.em-read').disabled = done;
      say('.em-read', done ? t('已读完','Input consumed','Entrada agotada')
        : (history.length ? readLabel : t('读取','Read','Leer')) + ' · ' + call);
      get('.em-log ol').innerHTML = history.map(entry => `<li>
        <code>${entry.call} → ${entry.copied}</code>
        ${entry.dropped ? `<span>${t('丢弃','Discarded','Descartado')} <code>${entry.dropped}</code></span>` : ''}
      </li>`).join('');
      let tip;
      if (!history.length) {
        tip = udp ? t(
          '每组三个字节是一个数据报。缓冲区即使有 6 个空位，一次也只取一个。改成 2 字节，猜猜换行符会怎样。',
          'Each group of three is a datagram. Even a six-byte buffer receives only one at a time. Try two bytes and predict what happens to the newline.',
          'Cada grupo de tres bytes es un datagrama. Incluso con seis bytes de espacio solo se recibe uno. Prueba con dos bytes. ¿Qué pasará con el salto de línea?')
          : t('先从左往右数，第一次读取能凑齐几行？按下读取按钮，查看完整行和保留的片段。','Count from the left. How many whole lines will fit on the first read? Press Read to see complete lines and the fragment saved for later.','Cuenta desde la izquierda. ¿Cuántas líneas cabrán en la primera lectura? Pulsa Leer para ver las líneas completas y el fragmento pendiente.');
      } else if (udp) {
        const score = t(`已接收 ${kept.size} 字节，截掉 ${gone.size} 字节。`,
          `Copied ${kept.size} bytes, discarded ${gone.size}. `,`Se han copiado ${kept.size} bytes y descartado ${gone.size}. `);
        tip = score + (!done ? t(
          '下次读取从第二个数据报开始。试着换一种缓冲区大小，看看它对剩下的数据有什么影响。',
          'The next receive starts at the second datagram. Change the buffer size and predict what will fit.',
          'La siguiente recepción empieza por el segundo datagrama. Cambia el tamaño del búfer y calcula qué cabrá.')
          : t(
          '队列已经空了。没有新的数据报时，下一次阻塞接收会等候。截掉的尾部不会重新出现。',
          'The queue is empty. A blocking receive would wait for another datagram. Any discarded tail is gone.',
          'La cola está vacía. Una recepción bloqueante esperaría otro datagrama. La parte descartada no reaparecerá.'));
      } else {
        const list = lines.length ? lines.join(' · ') : '—';
        const score = t(`完整行 ${list}。保留到下次的片段 ${tail || '—'}。`,
          `Complete lines ${list}. Carry over ${tail || '—'}. `,
          `Líneas completas ${list}. Fragmento pendiente ${tail || '—'}. `);
        tip = score + (done ? t('所有字节都已读取，对端已结束发送，下一次正长度 read 会返回 0。',
          'All bytes have arrived and the sender has closed its write side. The next positive-length read returns 0.',
          'Ya se han leído todos los bytes y el emisor ha cerrado la escritura. El siguiente read con longitud positiva devuelve 0.')
          : t('先交付遇到换行符的记录，剩余片段留到下一次拼接。',
            'Emit a record at each newline. Save a partial line for the next read.',
            'Entrega una medida al llegar a cada salto de línea. Conserva el fragmento para la lectura siguiente.'));
      }
      say('.em-result',tip);
      say('.em-quiet', t(
        '↵ 代表一个换行字节。两次发送分别是 21↵ 和 22↵，都已按序到达。这里的 TCP 每次尽量读满，实际也可能短读。UDP 按普通 recvfrom 建模。切换协议会重新开始，整个实验不联网。',
        '↵ is one newline byte. The two sends, 21↵ and 22↵, have arrived in order. Our TCP example reads as much as possible. Real reads may be shorter. UDP models ordinary recvfrom. Switching protocols resets this offline example.',
        '↵ representa un byte de salto de línea. Los envíos 21↵ y 22↵ ya han llegado en orden. Aquí TCP lee todo lo que cabe, aunque en la práctica puede devolver menos. UDP usa el modelo habitual de recvfrom. Cambiar de protocolo reinicia el ejercicio local.'
      ));
    }
    get('.em-read').addEventListener('click', () => {
      if (offset >= payload.length) return;
      const count = Math.min(capacity, udp ? 3 : payload.length-offset);
      const next = offset + (udp ? 3 : count);
      const copied = payload.slice(offset,offset+count);
      for (let i=offset;i<next;i++) {
        (i<offset+count ? kept : gone).add(i);
      }
      history.push({
        call:(udp ? 'recvfrom' : 'read')+'('+capacity+')',
        copied:copied.join(''),
        dropped:payload.slice(offset+count,next).join('')
      });
      if (!udp) for (const byte of copied) {
        if (byte === '↵') { lines.push(tail); tail=''; }
        else tail += byte;
      }
      offset = next;
      draw();
      if (offset === payload.length) get('.em-reset').focus({preventScroll:true});
    });
    bind('transport', index => { udp=Boolean(index); reset(); });
    bind('size', index => { capacity=lengths[index]; draw(); });
    get('.em-reset').addEventListener('click',reset);
    reset();
  }

  const stations = {cases,load,count,clock,bytes};
  stations[lab.dataset.empTrace]();
  if (lab.dataset.empTrace === 'load') showArgument();
})();
