/* Resolve only unambiguous citations against the archived reading lists.
   In particular, do not mix the 2025 and 2026 versions of the same lecture. */
(() => {
  'use strict';
  const mitTopics = new Map([
    ['Principles and Practices', 'principles_practices'], ['Computer-Aided Design', 'computer_design'],
    ['Project Management', 'project_management'], ['Computer-Controlled Cutting', 'computer_cutting'],
    ['Embedded Programming', 'embedded_programming'], ['3D Scanning and Printing', 'scanning_printing'],
    ['Electronics Design', 'electronics_design'], ['First Review', 'reviews'], ['Second Review', 'reviews'],
    ['Electronics Production', 'electronics_production'], ['Computer-Controlled Machining', 'computer_machining'],
    ['Input Devices', 'input_devices'], ['Output Devices', 'output_devices'],
    ['Mechanical Design', 'mechanical_design'], ['Machine Design', 'machine_design'],
    ['Wildcard Week', 'wildcard'], ['Molding and Casting', 'molding_casting'], ['Networking and Communications', 'networking_communications'],
    ['Interface and Application Programming', 'interface_application_programming'], ['System Integration', 'system_integration'],
    ['Project Development', 'project_development'], ['Project Presentation', 'project_presentation'],
    ['Applications and Implications', 'applications_implications']
  ]);
  const mitSessions = new Map([
    ['2026 CAD Recitation', '/HTMAA-CAD-Recitation/'],
    ['2026 EDA Recitation', '/recitations/EDA/'],
    ['2026 Mesh Networks', '/recitations/mesh/']
  ]);
  const slides = new Map([
    ['Section 2', 'section2-backprop'], ['Section 4', 'section4-initialization'],
    ['Section 3 练习 (Winter 2020)', 'backprop-exercises-winter2020'], ['期中复习 (2024)', 'midterm-review-2024']
  ]);

  function lectureFile(slug, citation) {
    const match = /^Lecture (\d+)(?: \((\d{4})\))?$/.exec(citation);
    if (slug === 'cs229') return citation;
    if (slug === 'cs230') return /^C\dM\d$/.test(citation) ? `module-${citation}` : slides.get(citation);
    if (!match) return;
    const [, number, year] = match;
    if (slug === 'cme295' && year) return `fall${year.slice(2)}-cme295-lecture${Number(number)}`;
    if (slug === 'cs336' && year === '2026') return `lecture_${number.padStart(2, '0')}`;
    if (slug === 'cs329z') return `lecture${number.padStart(2, '0')}`;
  }

  window.lessonReading = (slug, lesson, source, sourceRef) => {
    const items = lesson.resources || [];
    // Prefer a specific reading chosen by the author. A title alone cannot
    // distinguish an erratum, a recording or another edition of the same PDF.
    if (sourceRef !== undefined) {
      const {ref, page, label} = sourceRef || {};
      if (!ref || !items.some(item => item.local === ref || item.url === ref)) return;
      if (page !== undefined && (!Number.isSafeInteger(page) || page < 1)) return;
      return {
        href: page ? ref.split('#')[0] + '#page=' + page : ref,
        label: label || (page ? '打开第 ' + page + ' 页' : '读原文')
      };
    }
    const citation = source.split(' · ')[0].trim();
    if (slug === 'htmaa') {
      const topic = mitTopics.get(citation);
      const path = topic ? `/classes/${topic}/` : mitSessions.get(citation);
      const entry = path && items.find(item => item.url?.includes(path));
      if (entry) return {href: entry.url, label: '读原课讲义'};
    }
    if (slug === 'cs336' && /^lecture_\d+\.py$/.test(citation)) {
      const trace = `?trace=${citation.slice(0, -3)}`;
      const entry = items.find(item => item.url?.endsWith(trace));
      if (entry) return {href: entry.url, label: '对照代码讲稿'};
    }
    if (slug === 'cs229') {
      // The worked example may cite a handout inside the sentence.
      const inline = /\b((?:cs229-[\w-]+|main_notes|ML-advice)) 第 (\d+)/.exec(source);
      if (inline) {
        const match = items.find(item => item.local?.split('/').pop().replace(/^[a-f0-9]{8}-/, '') === `${inline[1]}.pdf`);
        if (match) return {href: `${match.local}#page=${inline[2]}`, label: `打开第 ${inline[2]} 页`};
      }
    }
    if (slug === 'cs230') {
      const byFile = name => items.find(entry => entry.local?.endsWith('/' + name));
      if (/^Section 1[ (（]+Fall 2025/.test(citation) || citation === '期中复习 (2025)') {
        const deck = byFile(citation.startsWith('Section 1') ? 'section1-project-fall2025.pptx' : 'midterm-review-2025.pptx');
        if (deck) return {href: deck.local, label: '下载幻灯片'};
      }
      if (source.includes('cs230-code-examples')) {
        const file = /\bpytorch\/(?:nlp|vision)(?:\/(?:model\/)?[\w-]+\.(?:py|md))?\b/.exec(source)?.[0];
        const repo = items.find(item => item.url === 'https://github.com/cs230-stanford/cs230-code-examples');
        if (file && repo) {
          const line = /第 (\d+)–\d+ 行/.exec(source)?.[1];
          const blob = file.includes('.');
          return {href: `${repo.url}/${blob?'blob':'tree'}/master/${file}${blob && line?'#L'+line:''}`, label: '核对原代码'};
        }
      }
      const lecture = /^(Fall 2018 Lecture \d+)（公开视频）/.exec(source);
      const video = lecture && items.find(item => item.title.startsWith(lecture[1] + ' · '));
      if (video?.url) return {href: video.url, label: '打开视频'};
      const report = /^CS230 项目报告 (\d+)/.exec(source);
      const reportFile = report && byFile(report[1]+'.pdf');
      if (reportFile) return {href: reportFile.local, label: `读报告 ${report[1]}`};
      const practice = /^Winter 2020 期中.*?试题 p\.(\d+)/.exec(source);
      const exam = practice && byFile('practice-1.pdf');
      if (exam) return {href: `${exam.local}#page=${practice[1]}`, label: '读原题'};
      const readings = [
        [/RobustBench/, '2010.09670'],
        [/Simonyan/, '1312.6034'],
        [/Zeiler/, '1311.2901'],
        [/Zhou/, '1512.04150'],
        [/Adebayo/, '1810.03292'],
        [/Williams/, '10.1007/BF00992696'],
        [/Sutton & Barto/, 'mitpress.mit.edu/9780262039246/'],
        [/Goodfellow/, '1406.2661']
      ];
      if (source.includes('NCHS') || source.includes('Coast Runners')) {
        const key = source.includes('NCHS') ? 'age-adjustment.htm' : '/specification-gaming-';
        const entry = items.find(item => item.url?.includes(key));
        if (entry) return {href:entry.url, label:source.includes('NCHS') ? '核对计算方法' : '读原案例'};
      }
      for (const [pattern,id] of readings) {
        if (!pattern.test(source)) continue;
        const paper = items.find(item=>item.url?.includes(id));
        if (paper) {
          const href = id === '1312.6034' && source.includes('C4M4') ? paper.url.split('#')[0]+'#page=2' : paper.url;
          return {href, label: id.startsWith('mitpress') ? '查看原书' : '读原论文'};
        }
      }
      const paper = /\b(1711\.10337|1802\.03446|1806\.07755)）\s*·\s*p\.(\d+)/.exec(source);
      const pdf = paper && byFile(paper[1]+'.pdf');
      if (pdf) return {href: `${pdf.local}#page=${paper[2]}`, label: '读原论文'};
      if (/^背景知识：Mnih /.test(source)) {
        const article = items.find(item => item.url?.includes('nature.com/articles/nature14236'));
        if (article) return {href: article.url, label: '读原论文'};
      }
    }
    if (slug === 'cs329z') {
      if (source.startsWith('站内听课练习')) {
        const video = items.find(item => item.type === 'video' && item.url);
        if (video) return {href:video.url, label:'打开对谈录像'};
      }
      if (/^(据 )?Jimenez /.test(source)) {
        const paper = items.find(item => item.url?.endsWith('/abs/2310.06770'));
        if (paper) return {href: paper.url, label: '读原论文'};
      }
      if (/^(Stanford CS329Z|官网课表) · /.test(source)) {
        const schedule = items.find(item => item.url === 'https://cs329z.stanford.edu/');
        if (schedule) return {href: schedule.url, label: '核对课表'};
      }
      // A guest session can refer back to a named lecture. Only use the
      // earlier lecture's own copy, and label the cross-reference explicitly.
      const prior = /(?:第 (\d+) 讲 p\.|前序讲义：Lecture (\d+) · p\.)(\d+)/.exec(source);
      if (prior) {
        const lid = (prior[1] || prior[2]).padStart(2,'0');
        const other = window.COURSE?.id === slug && window.COURSE.lessons.find(l=>l.id===lid);
        const deck = other && Number(lid)<Number(lesson.id) &&
          other.resources?.find(r=>r.local?.endsWith(`/lecture${lid}.pdf`));
        if (deck) return {href:`${deck.local}#page=${prior[3]}`, label:`第 ${lid} 讲第 ${prior[3]} 页`};
      }
    }
    const page = / · (?:PDF )?p\.\s*(\d+)/.exec(source);
    if (!page || Number(page[1]) < 1) return;
    const file = lectureFile(slug, citation);
    if (!file) return;
    const entry = items.find(item => item.local?.split('/').pop().replace(/^[a-f0-9]{8}-/, '') === `${file}.pdf`);
    if (entry) return {href: `${entry.local}#page=${page[1]}`, label: `打开第 ${page[1]} 页`};
  };
})();
