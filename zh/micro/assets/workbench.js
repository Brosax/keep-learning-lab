/* The course diagrams own their state. The links only select the step to inspect. */
(function () {
  "use strict";
  const byId = id => document.getElementById(id);
  const items = selector => document.querySelectorAll(selector);

  items("a[data-at]").forEach(link => {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const scene = window.MICROScene && window.MICROScene.get(link.hash.slice(1));
      if (!scene) return;
      scene.pause();
      scene.touch();
      scene.go(Number(link.dataset.at), false);
      const canvas = scene.el.querySelector(".stage-canvas");
      if (canvas) canvas.focus({ preventScroll: true });
    });
  });
  items(".stage-canvas").forEach(canvas => {
    const title = canvas.parentElement.querySelector(".stage-title");
    const drawing = canvas.querySelector("svg:not(.fit)");
    if (!title || !drawing) return;
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "micro-fit";
    const fit = on => {
      canvas.classList.toggle("fit-width", on);
      toggle.setAttribute("aria-pressed", String(on));
      toggle.textContent = on ? "放大横移" : "看全图";
      canvas.scrollLeft = 0;
    };
    const fullSize = Math.max(800, parseFloat(getComputedStyle(drawing).minWidth) || 0);
    canvas.style.setProperty("--drawing-width", fullSize + "px");
    canvas.classList.add("micro-zoom");
    let zoomed = false;
    toggle.addEventListener("click", () => {
      zoomed = !zoomed;
      fit(!zoomed);
    });
    title.appendChild(toggle);
    // Keep the option available only on canvases narrower than their drawing.
    const resize = () => {
      toggle.hidden = !canvas.clientWidth || canvas.clientWidth >= fullSize + 28;
      const fitted = !toggle.hidden && !zoomed;
      if (fitted !== canvas.classList.contains("fit-width") || !toggle.textContent) fit(fitted);
      if (!toggle.hidden && !canvas.hasAttribute("tabindex")) canvas.tabIndex = 0;
    };
    resize();
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener("resize", resize);
  });

  function launchPad() {
    const el = key => byId("bench-" + key);
    const slider = el("time");
    const play = el("play");
    const modeButtons = items("[data-bench-mode]");
    const pulseButtons = items("[data-pulse]");
    let mode = "poll", start = 3, end = 5, timer = null, resume = false;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) play.textContent = "单步";
    const x = t => 76 + 20 * t;
    function draw() {
      const t = Number(slider.value);
      const pressed = t >= start && t < end;
      const polling = mode === "poll";
      // All three illustrative pulses begin after 0 and end before 16.
      const sampled = start <= 8 && 8 < end;
      const service = polling ? (sampled ? 8 : Infinity) : start + 1;
      const on = t >= service;
      modeButtons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.benchMode === mode)));
      pulseButtons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.pulse === [start, end].join(","))));
      el("t").textContent = t + " ms";
      el("key").setAttribute("fill", pressed ? "#58c4dd" : "#17181d");
      el("switch").textContent = pressed ? "按下" : "松开";
      el("led").setAttribute("fill", on ? "#ffd0ac" : "#511b21");
      el("halo").setAttribute("opacity", on ? "1" : "0");
      el("light").textContent = on ? "亮" : "灭";
      el("in-wire").setAttribute("stroke", pressed ? "#aa9394" : "#58c4dd");
      el("out-wire").setAttribute("stroke", on ? "#ff9c65" : "#aa9394");
      el("in").setAttribute("d", "M76 20H" + x(start) + "V41H" + x(end) + "V20H396");
      el("out").setAttribute("d", "M76 114" + (Number.isFinite(service) ? "H" + x(service) + "V93" : "") + "H396");
      el("cpu-label").textContent = polling ? "读取" : "中断";
      el("poll").setAttribute("visibility", polling ? "visible" : "hidden");
      el("irq").setAttribute("visibility", polling ? "hidden" : "visible");
      el("irq-path").setAttribute("d", "M" + x(start) + " 42V67H" + x(start + 1));
      el("rising").setAttribute("cx", x(start + 1));
      el("cursor").setAttribute("d", "M" + x(t) + " 6V121");
      el("future").setAttribute("x", x(t) + 5);
      el("future").setAttribute("width", x(16) - x(t));

      let note;
      if (t < start) note = polling
        ? "第 0 毫秒读到高电平。下一次读取要等到 8 ms。"
        : "P1.1 被上拉到 1。中断已使能，正在等第一个下降沿。";
      else if (!polling && t === start) note = "P1.1 从 1 变成 0。硬件把 P1IFG.1 置 1，下一格进入中断服务程序。";
      else if (!polling) note = "中断服务程序在第 " + service + " 毫秒清了标志、点了灯。" +
        (pressed ? "手指还在按着，电平保持为 0。" : "松开时是上升沿，不会再次触发。");
      else if (t < 8) note = pressed
        ? "按键已经把 P1.1 拉到 0，但 CPU 还没到下一次读引脚的时刻。"
        : "按键已经松开，P1.1 又回到 1。轮询代码还没读过这段低电平。";
      else if (!sampled) note = "第 0 和第 8 毫秒两次读取都是 1。中间那次短按已经结束了。把同样长的按键挪到 7 – 9 ms 试试。";
      else note = "第 8 毫秒读到 0，按下后等了 " + (8 - start) + " ms 才点亮灯。" +
        (start === 7 ? "同样只按 2 ms，这次刚好跨过了采样点。" : "换到下降沿中断，看看点灯时间能提前多少。");
      el("read").textContent = note;
      slider.setAttribute("aria-valuetext", t + " 毫秒，P1IN.1 为 " + Number(!pressed) + "，LED1 " + (on ? "亮" : "灭"));
    }
    function stop(paused) {
      clearInterval(timer);
      timer = null;
      resume = Boolean(paused);
      play.textContent = reduce ? "单步" : (resume ? "继续" : "播放");
    }
    play.addEventListener("click", () => {
      if (reduce) {
        slider.value = (Number(slider.value) + 1) % 17;
        draw();
        return;
      }
      if (timer !== null) { stop(true); return; }
      if (!resume || Number(slider.value) === 16) slider.value = 0;
      draw();
      play.textContent = "暂停";
      timer = setInterval(() => {
        slider.stepUp();
        draw();
        if (Number(slider.value) === 16) stop();
      }, 420);
    });
    modeButtons.forEach(button => button.addEventListener("click", () => {
      stop();
      mode = button.dataset.benchMode;
      draw();
    }));
    pulseButtons.forEach(button => button.addEventListener("click", () => {
      stop();
      [start, end] = button.dataset.pulse.split(",").map(Number);
      draw();
    }));
    slider.addEventListener("input", () => { stop(); draw(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
    draw();
  }
  if (byId("bench")) launchPad();

  function inspectWord() {
    const bytes = [0xB7, 0xA2];
    const hex = (n, size) => "0x" + n.toString(16).toUpperCase().padStart(size, "0");
    const rows = [byId("word-low"), byId("word-high")];
    const value = () => bytes[1] * 256 + bytes[0];
    const note = byId("word-note");
    const initial = note.textContent;
    function draw(text) {
      rows.forEach((row, i) => {
        row.querySelector("strong").textContent = hex(bytes[i], 2);
        row.querySelectorAll("button").forEach((button, pos) => {
          const bit = (bytes[i] >> (7 - pos)) & 1;
          button.textContent = bit;
          button.setAttribute("aria-pressed", String(Boolean(bit)));
        });
      });
      byId("word-out").textContent = hex(value(), 4);
      byId("word-calc").textContent = bytes[1] + " × 256 + " + bytes[0] + " = " + value();
      note.textContent = text;
    }
    rows.forEach((row, i) => {
      for (let bit = 7; bit >= 0; bit--) {
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label", hex(0x2400 + i, 4) + " 第 " + bit + " 位");
        button.addEventListener("click", () => {
          const before = value();
          bytes[i] ^= 1 << bit;
          draw("翻转" + (i ? "高" : "低") + "字节的第 " + bit + " 位，相当于修改整字的第 " +
            (i * 8 + bit) + " 位。整字从 " + hex(before, 4) + (value() > before ? " 增加 " : " 减少 ") +
            Math.abs(before - value()) + "。");
        });
        row.appendChild(button);
      }
    });
    byId("word-swap").addEventListener("click", () => {
      bytes.reverse();
      draw(bytes[0] === bytes[1] ? "两个字节完全相同，交换后整字保持原值。" :
        "两个地址里的内容交换了。读取规则仍是小端序，0x2400 处的字节仍占整字的低 8 位。");
    });
    byId("word-reset").addEventListener("click", () => {
      bytes[0] = 0xB7;
      bytes[1] = 0xA2;
      draw(initial);
    });
    draw(initial);
  }
  if (byId("m11-word")) inspectWord();

  function chargeBudget() {
    const idle = byId("life-idle");
    const work = byId("life-work");
    function draw() {
      const ms = Number(work.value);
      const base = Number(idle.value);
      // µA × s = µC, integrated over a one-second window.
      const active = 360 * ms / 1000;
      const sleeping = base * (1000 - ms) / 1000;
      const total = active + sleeping;
      const share = 100 * active / total;
      const days = 125000 / total / 24;
      byId("life-ms").textContent = ms + " ms";
      byId("life-time").textContent = ms + " ms / " + (1000 - ms) + " ms";
      byId("life-charge").textContent = active.toFixed(2) + " µC / " + sleeping.toFixed(2) + " µC";
      byId("life-time-bar").style.width = ms / 10 + "%";
      byId("life-charge-bar").style.width = share + "%";
      byId("life-uA").textContent = "平均 " + total.toFixed(3) + " µA";
      byId("life-days").textContent = "约 " + days.toFixed(2) + " 天";
      work.setAttribute("aria-valuetext", ms + " 毫秒");
      byId("life-note").textContent = (ms ? "活动时间只占 " + (ms / 10).toFixed(1) + "%，却用掉 " +
        share.toFixed(1) + "% 的电荷。" : "现在只有休眠负载。把活动时间调到 10 ms，看看哪一段更耗电。") +
        (idle.selectedIndex === 2 ? "LPM4 假定所有时钟已停，活动来自外部事件。若需要 ACLK 每秒定时唤醒，试用 LPM3。" :
          "这里假定 ACLK 仍在运行，可供定时器唤醒 CPU。");
    }
    idle.addEventListener("change", draw);
    work.addEventListener("input", draw);
    draw();
  }
  if (byId("m26-life")) chargeBudget();
})();
