// Each question is self-contained and each stop is an existing lesson.
// Keep deep links and the last step of an example when using Back.
(() => {
  'use strict';
  const tracks = [...document.querySelectorAll('[data-track]')];
  const links = [...document.querySelectorAll('nav a')];
  const describe = {
    words(panel, both) {
      panel.classList.toggle('both', both);
      return both ?
        'a star 以 0.40 × 0.95 = 0.38 胜出。第一步落后的开头，第二步把差距补了回来。' :
        'the moon 的概率是 0.60 × 0.55 = 0.33。另一条路在第二步开始前就被丢掉了。';
    },
    scores(panel, byImage) {
      const models = [[60,4],[56,7]];
      const scores = models.map(([a,b]) => byImage ? (a+b)/72 : (a/64+b/8)/2);
      panel.querySelectorAll('.scores div').forEach((row,i)=>{
        const percent = (100*scores[i]).toFixed(2)+'%';
        row.querySelector('b').style.width = percent;
        row.querySelector('strong').textContent = percent;
        row.classList.toggle('winner', scores[i] > scores[1-i]);
      });
      return byImage ?
        'A 答对 64 张，B 答对 63 张。A 以 88.89% 领先 B 的 87.50%。' :
        'B 以 87.50% 领先 A 的 71.88%。小批只装了八张图，却占总分的一半。';
    },
    speed(panel, continuous) {
      const slots=panel.querySelector('.slots');
      const rows=continuous ? ['AAAAAA....','BBCCCC....'] : ['AAAAAACCCC','BB........'];
      slots.replaceChildren();
      for (const timeline of rows) {
        for (const job of timeline) {
          const slot=document.createElement('span');
          if (job !== '.') { slot.className='job-'+job; slot.textContent=job; }
          slots.append(slot);
        }
      }
      for (let i=1;i<=10;i++) {
        const label=document.createElement('small');
        label.textContent=String(i);
        slots.append(label);
      }
      return continuous ?
        '第 3 步就让 C 补进 B 的空位。C 和 A 同时结束，全部回答只用 6 步。' :
        'B 在第 2 步结束，接下来有 4 格空位。C 要等到第 7 步才能开始，全部回答需要 10 步。';
    }
  };
  tracks.forEach(panel => {
    const buttons = [...panel.querySelectorAll('.controls button')];
    function pick(selected) {
      buttons.forEach((button,index)=>button.setAttribute('aria-pressed',String(selected===index)));
      panel.querySelector('[role=status]').textContent = describe[panel.dataset.track](panel,selected===1);
    }
    buttons.forEach((button,index)=>button.addEventListener('click',()=>pick(index)));
    pick(0);
  });
  function display() {
    const index = links.findIndex(a=>a.hash === location.hash);
    if (location.hash === '#courses' && links.some(link=>link.hasAttribute('aria-current'))) return;
    tracks.forEach((panel,i)=>{
      const active=i===Math.max(0,index);
      panel.hidden=!active;
      if(active) links[i].setAttribute('aria-current','true');
      else links[i].removeAttribute('aria-current');
    });
  }
  window.addEventListener('hashchange', display);
  display();
})();
