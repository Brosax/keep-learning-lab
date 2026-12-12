/** Homepage DOM checks. Does not replace browser layout verification.
 * npm install --prefix /tmp/openseei-qa --cache /tmp/npm-cache linkedom
 * node scripts/test-home.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const {parseHTML}=await import(process.env.OPENSEEI_QA_MODULE || '/tmp/openseei-qa/node_modules/linkedom/esm/index.js');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const source=fs.readFileSync(path.join(root,'assets/home.js'),'utf8');
let assertions=0;
function check(value,label){assert.ok(value,label);assertions++;}
function equal(actual,expected,label){assert.equal(actual,expected,label);assertions++;}
function session(seed={},activity={},signedIn=false,withSync=true,hash=''){
  const {window}=parseHTML(html),{document}=window;
  const saved=new Map(Object.entries(seed));
  const storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,String(v)),removeItem:k=>saved.delete(k)};
  window.matchMedia=()=>({matches:false,addEventListener(){}});window.scrollTo=()=>{};
  const location={href:'https://example.test/',pathname:'/',hash,search:''};
  const dialog=document.querySelector('#learning-dialog');
  dialog.showModal=function(){this.open=true;this.setAttribute('open','');};
  dialog.close=function(){this.open=false;this.removeAttribute('open');this.dispatchEvent(new window.Event('close'));};
  const calls={sync:0,logout:0,google:0,imports:[],exports:[]};
  const sync=withSync?{available:true,activity:()=>activity,status:()=>({state:signedIn?'ok':'off',on:signedIn,user:signedIn?{name:'Test Learner',email:'test@example.test'}:null,text:signedIn?'已同步':'本地模式'}),sync:()=>{calls.sync++;return Promise.resolve();},logout:()=>{calls.logout++;signedIn=false;},renderGoogleButton:()=>{calls.google++;return Promise.resolve(true);},exportBackup:()=>({version:1,courses:{}}),importBackup:data=>{calls.imports.push(data);return true;}}:undefined;
  window.SeeiSync=sync;
  const history={replaceState(_a,_b,url){location.href=String(url);location.hash=new URL(location.href,'https://example.test').hash;}};
  window.location=location;
  class TestURL extends URL {}
  TestURL.createObjectURL=blob=>{calls.exports.push(blob);return 'blob:openseei-test';};
  TestURL.revokeObjectURL=()=>{};
  const context=vm.createContext({window,document,localStorage:storage,location,history,SeeiSync:sync,CustomEvent:window.CustomEvent,URL:TestURL,URLSearchParams,Blob,console,setTimeout,clearTimeout,FileReader:class {}});
  vm.runInContext(source,context,{filename:'assets/home.js'});
  function event(el,type){check(el,`${type} target exists`);el.dispatchEvent(new window.Event(type,{bubbles:true}));}
  return {window,document,saved,calls,dialog,event,
    click(selector){event(document.querySelector(selector),'click');},
    input(selector,value){const el=document.querySelector(selector);check(el,selector+' exists');el.value=value;event(el,'input');},
    visible(selector){return [...document.querySelectorAll(selector)].filter(el=>!el.hidden);},
    async importBackup(data){const input=document.querySelector('#import-progress');Object.defineProperty(input,'files',{value:[{text:async()=>JSON.stringify(data)}],configurable:true});event(input,'change');await Promise.resolve();await Promise.resolve();}
  };
}
const s=session(),d=s.document;
const featured = new Set();
for (let set=0;set<4;set++) {
 equal(s.visible('.lab-card').length,4,'four labs fit on the home page');
 for (const card of s.visible('.lab-card')) featured.add(card.getAttribute('href'));
 s.click('#next-labs');
}
equal(featured.size,16,'four independent sets of experiments');
equal(new Set([...featured].map(href=>href.split('/')[1])).size,10,'the collections represent all ten courses');
equal(d.querySelectorAll('.course-card').length,10,'all course cards are available');
equal(s.visible('.course-card').length,6,'six course cards shown by default');
check(!d.querySelector('#show-all-courses').hidden,'show all control available');
check(d.querySelector('#show-all-courses').textContent.includes('10'),'show all uses the actual course count');
s.click('#show-all-courses');equal(s.visible('.course-card').length,10,'show all expands');
s.click('#show-all-courses');equal(s.visible('.course-card').length,6,'show all collapses');
s.click('[data-filter="ai"]');equal(s.visible('.course-card').length,5,'AI filter shows five courses');equal(d.querySelector('[data-filter="ai"]').getAttribute('aria-pressed'),'true','selected filter announced');
s.click('[data-filter="systems"]');equal(s.visible('.course-card').length,4,'systems filter includes the fabrication course');
s.click('[data-filter="language"]');equal(s.visible('.course-card').length,1,'language filter isolates the new course');equal(s.visible('.course-card')[0].dataset.course,'spanish-grammar','Spanish is in language category');
s.click('[data-filter="all"]');
s.click('#search-toggle');equal(d.querySelector('#search-toggle').getAttribute('aria-expanded'),'true','search opens accessibly');check(!d.querySelector('#search-panel').hidden,'search panel visible');
s.input('#global-search','RAG');check(s.visible('.article-row').some(el=>el.textContent.includes('RAG')),'search matches articles');
s.input('#global-search','CS229');equal(s.visible('.course-card').length,1,'search matches course code');
s.input('#global-search','gustar');equal(s.visible('.course-card').length,1,'grammar keyword finds the Spanish course');equal(s.visible('.course-card')[0].dataset.course,'spanish-grammar','grammar search selects the right course');
s.input('#global-search','gradient');check(s.visible('.lab-card').length>0,'search matches experiment');
s.input('#global-search','__nothing_matches_767__');equal(s.visible('.course-card').length,0,'no unmatched course cards shown');equal(s.visible('.article-row').length,0,'no unmatched articles shown');equal(s.visible('.lab-card').length,0,'no unmatched labs shown');check(!d.querySelector('#global-empty').hidden,'global no-results feedback');
s.click('#search-clear');check(d.querySelector('#global-empty').hidden,'clear dismisses no-results message');equal(s.visible('.course-card').length,6,'clear restores compact course list');
const originalHeading=d.querySelector('h1').textContent;s.click('#language-toggle');check(d.querySelector('h1').textContent!==originalHeading,'locale translates heading');check(d.querySelector('[data-course="emp"]').getAttribute('href').startsWith('en/emp/'),'EMP has real English edition');for(const slug of ['cs229','cs230','cme295','cs336','cs329z'])check(d.querySelector(`[data-course="${slug}"]`).getAttribute('href').startsWith('zh/'),'Chinese-language courses retain their chapter routes');s.click('#language-toggle');equal(d.querySelector('h1').textContent,originalHeading,'locale returns to Chinese');
s.click('#theme-toggle');equal(s.saved.get('open-seei-theme'),'dark','dark theme persisted');s.click('#theme-toggle');equal(s.saved.get('open-seei-theme'),'light','light theme persisted');
check(d.querySelector('#resume-link').hidden,'no fake resume on empty storage');s.click('#progress-open');check(s.dialog.open,'learning panel opens');s.click('#progress-close');check(!s.dialog.open,'learning panel closes');
const p=session({'cs336-web-v1':JSON.stringify({obj:{'L01.1':true},resume:'01'})});check(!p.document.querySelector('#resume-link').hidden,'saved course gives resume link');check(p.document.querySelector('#resume-link').getAttribute('href').includes('cs336'),'resume points at saved course');check(p.document.querySelector('#resume-link').getAttribute('href').includes('lesson-01'),'resume points at saved lesson');check(p.document.querySelector('[data-course="cs336"] .progress-label').textContent.trim().length>0,'saved progress visible on course card');p.click('#progress-open');check(p.document.querySelector('#learning-list').textContent.includes('CS336'),'learning panel includes saved course');
// A saved engineering chapter formerly won over every newer AI or Spanish visit.
const activity = {last:{slug:'emp',file:'t3.html',lang:'es',ts:1000},byCurso:{micro:{slug:'micro',file:'m21.html',lang:'zh',ts:900}}};
const recent = session({'cs336-web-v1':JSON.stringify({resume:'10',resumeAt:2000}), 'spanish-grammar-course-v1':JSON.stringify({resume:'m1-l2',resumeAt:1500})},activity);
equal(recent.document.querySelector('#resume-link').getAttribute('href'),'zh/cs336/index.html#lesson-10','most recent chapter across readers wins');
check(recent.document.querySelector('.learning-row[href="es/emp/t3.html"]'),'engineering resume preserves the visited Spanish edition');
check(recent.document.querySelector('.learning-row[href="zh/micro/m21.html"]'),'each engineering course resumes its own chapter');
const latestSpanish=session({'spanish-grammar-course-v1':JSON.stringify({resume:'m2-l1',resumeAt:4000}),'cs229-web-v1':JSON.stringify({resume:'06',resumeAt:2000})},activity);
equal(latestSpanish.document.querySelector('#resume-link').getAttribute('href'),'zh/spanish-grammar/index.html#lesson-m2-l1','new Spanish visits can be the latest');
const linkedSync=session({}, {}, false, true, '#sync');
check(linkedSync.dialog.open && linkedSync.document.querySelector('.sync-details').open, 'sync link from engineering lessons opens account controls');
linkedSync.click('#progress-close');
equal(linkedSync.window.location.hash,'','closing the deep-linked panel clears its fragment');
linkedSync.window.location.hash='#sync';linkedSync.event(linkedSync.window,'hashchange');
check(linkedSync.dialog.open,'subsequent links reopen the dialog');
const search=session();
search.input('#global-search','CS229 PCA');
equal(search.visible('.course-card').length,1,'chapter searches also find the parent course');
equal(search.document.querySelector('#chapter-links a').getAttribute('href'),'zh/cs229/index.html#lesson-16','combined course and topic lands on PCA');
search.click('[data-filter="language"]');
check(search.document.querySelector('#chapter-results').hidden,'chapter matches respect the selected category');
search.click('[data-filter="all"]');
search.input('#global-search','MIT 按钮');
check(search.document.querySelector('#chapter-links a[href="zh/htmaa/index.html#lesson-03"]'),'MIT course chapters can be searched by institution and topic');
const mitProgress=session({'htmaa-web-v1':JSON.stringify({resume:'03',resumeAt:3000,obj:{'L03.1':true}})});
equal(mitProgress.document.querySelector('#resume-link').getAttribute('href'),'zh/htmaa/index.html#lesson-03','homepage resumes the MIT course');
check(mitProgress.document.querySelector('[data-course="htmaa"] .progress-label').textContent.includes('2%'),'MIT progress is reflected on the course card');
search.input('#global-search','CS230 最佳模型');
check(search.document.querySelector('#chapter-links a[href="zh/cs230/index.html#lesson-07/activity"]'),'an experiment question opens the activity itself');
search.input('#global-search','动画');
equal(search.document.querySelectorAll('#chapter-links a[href$="/motion"]').length,6,'all six animations have direct links');
search.input('#global-search','RoPE');
check(search.document.querySelector('#chapter-links a[href="zh/cme295/index.html#lesson-02/motion"]'),'RoPE opens the rotating vectors');
search.input('#global-search','火车已经走了');
check(search.document.querySelector('#chapter-links a[href="zh/spanish-grammar/index.html#lesson-m18-l1"]'),'Spanish scene searches open their lesson');
search.input('#global-search','静坐时灯为什么灭了');
check(search.document.querySelector('#chapter-links a[href="zh/ei/m13.html#ei-lab"]'),'natural question finds a room simulation');
search.input('#global-search','TA0IV 连读');
check(search.document.querySelector('#chapter-links a[href="zh/micro/m31.html#m31-ivsim"]'),'search selects the register model');
search.input('#global-search','Buildroot');
check(search.document.querySelector('#chapter-links a[href="zh/emp/t1.html"]'),'engineering chapter can be discovered by topic');
search.click('#language-toggle');
check(search.document.querySelector('#chapter-links a[href="en/emp/t1.html"]'),'search result follows available English edition');
search.input('#global-search','lost update');
check(search.document.querySelector('#chapter-links a[href="en/emp/t2.html#lab"]'),'translated thread example resolves to the same experiment');
search.input('#global-search','CS336');
equal(search.document.querySelectorAll('#chapter-links a').length,6,'long chapter search is compact');
search.click('#more-chapters');
equal(search.document.querySelectorAll('#chapter-links a').length,17,'all chapter matches are accessible');
search.input('#global-search','');
check(search.document.querySelector('#chapter-results').hidden,'clearing search restores compact home');
const catalog=JSON.parse(d.querySelector('#catalog-data').textContent);
const editions = session({}, {}, false, true, '#updates');
const index = editions.document;
check(index.querySelector('#updates').open, 'shared course updates link opens its index');
equal(index.querySelectorAll('.update-link').length,10,'the reading index covers all ten subjects');
for (const course of catalog.published) {
 const card = index.querySelector('.course-card[data-course="' + course.slug + '"]');
 equal(Number(card.querySelector('.card-bottom span span').textContent),course.chapters.length,'homepage counts follow ' + course.slug);
 const featured = index.querySelector('.update-link[href^="zh/' + course.slug + '/"]');
 const target = featured.getAttribute('href').replace('zh/' + course.slug + '/', '');
 check(course.chapters.some(ch=>ch.readings?.some(r=>r.target===target)), 'featured reading in search index for '+course.slug);
}
for(const [term,href] of [
 ['timerfd','zh/emp/t3.html#timerfd'], ['ESP-IDF v6.1.1','zh/micro/m41.html#ledc'],
 ['Matter 1.6.1 照度','zh/ei/m34.html#matter-lux'], ['EI mWh','zh/ei/m36.html#meter-units'],
 ['DPD haber','zh/spanish-grammar/index.html#lesson-m18-l1/dpd'], ['leísmo','zh/spanish-grammar/index.html#lesson-m12-l1/dpd'],
 ['CS230 选模','zh/cs230/index.html#lesson-06/part-9'], ['CS336 77 亿','zh/cs336/index.html#lesson-02/part-19'],
 ['DFlash','zh/cme295/index.html#lesson-08/part-8'],['MIT 彩排','zh/htmaa/index.html#lesson-15/part-4']]){
 editions.input('#global-search',term);
 check(index.querySelector('#updates').hidden, 'keep focus on search matches');
 check(index.querySelector('#chapter-links a[href="'+href+'"]'),'direct update search for '+term);
}
editions.input('#global-search','');
editions.click('#language-toggle');
check(index.querySelector('.update-link[href="en/emp/t3.html#timerfd"]'), 'English timerfd exercise opens in English');
check(index.querySelector('#updates').open && !index.querySelector('#updates').hidden,'restore the open update list when search is cleared');
for(const card of d.querySelectorAll('.lab-card')){
 const href=card.getAttribute('href');
 const [file,fragment]=href.split('#');
 if (file.includes('spanish-grammar')) {
  const language = catalog.published.find(course=>course.slug==='spanish-grammar');
  check(language.chapters.find(ch=>'zh/spanish-grammar/'+ch.file===href)?.activity,'featured Spanish grammar scene');
  continue;
 }
 if (/^(?:zh|en)\/(micro|ei|emp)\//.test(file)) {
  check(fragment && fs.readFileSync(path.join(root,file),'utf8').includes('id="'+fragment+'"'),'featured engineering exercise present: '+href);
  continue;
 }
 const match=card.getAttribute('href').match(/^zh\/([^/]+)\/index\.html#lesson-(\d+)\/(visual|code|activity|motion)$/);
 check(match,'each featured lab addresses an actual interactive component');
 const [,slug,id,kind]=match;
 const course=JSON.parse(fs.readFileSync(path.join(root,'content',slug+'.json'),'utf8'));
 const lesson=course.lessons.find(item=>item.id===id);
 if(kind==='motion')check(lesson?.motion?.id && lesson?.motion?.title,slug+' featured chapter has a guided animation');
 else if(kind==='activity')check(lesson?.activity?.source && lesson?.activity?.title,slug+' featured chapter has a sourced activity');
 else equal(lesson?.[kind==='code'?'codeDemo':'visual'],slug+'-'+id,slug+' featured chapter declares the promised component');
}
for(const course of catalog.published.filter(item=>item.category==='AI / 人工智能')){
 const lessons=JSON.parse(fs.readFileSync(path.join(root,'content',course.slug+'.json'),'utf8')).lessons;
 equal(course.drills,lessons.filter(item=>item.exercise).length,course.slug+' practice count follows authored exercises');
}
const signed=session({}, {}, true);signed.click('#progress-open');check(!signed.document.querySelector('#sync-now').hidden,'signed-in sync control available');signed.click('#sync-now');await Promise.resolve();equal(signed.calls.sync,1,'sync button calls actual sync API');signed.click('#sign-out');equal(signed.calls.logout,1,'sign out calls actual logout API');check(signed.document.querySelector('#sign-out').hidden,'sign out updates panel state');
const spanishRaw={version:1,currentLesson:'m6-l1',resume:'m6-l1',questions:Object.fromEntries(['un libro','la mesa','una casa','el'].map((answer,i)=>[`m1-l1-q${i+1}`,{attempts:1,firstCorrect:true,solved:true,revealed:false,lastAnswer:answer}])),tasks:{'m1-l1':{text:'Mi libro.',checks:[true,false,false],modelViewed:false}},observed:{},obj:{'m1-l1.m1-l1-q1':true,'m1-l1.m1-l1-q2':true,'m1-l1.m1-l1-q3':true,'m1-l1.m1-l1-q4':true}};
const spanish=session({'spanish-grammar-course-v1':JSON.stringify(spanishRaw)});
check(spanish.document.querySelector('#resume-link').getAttribute('href').endsWith('zh/spanish-grammar/index.html#lesson-m6-l1'),'Spanish resumes at the saved lesson');
check(spanish.document.querySelector('[data-course="spanish-grammar"] .progress-label').textContent.includes('1%'),'Spanish solved questions appear in home progress');
spanish.click('#progress-open');check(spanish.document.querySelector('#learning-list').textContent.includes('仅本地保存'),'local-only progress is labelled clearly');
spanish.click('#export-progress');const backup=JSON.parse(await spanish.calls.exports[0].text());equal(backup.courses['spanish-grammar'].raw.tasks['m1-l1'].text,'Mi libro.','backup preserves Spanish drafts even when SeeiSync exists');
const restored=session();await restored.importBackup(backup);equal(JSON.parse(restored.saved.get('spanish-grammar-course-v1')).questions['m1-l1-q1'].firstCorrect,true,'Spanish backup restored with SeeiSync available');equal(restored.calls.imports.length,0,'local-only backup never enters cloud importer');
await restored.importBackup({...backup,courses:{...backup.courses,cs229:{raw:{obj:{'L01.1':true}}}}});equal(restored.calls.imports.length,1,'existing synced courses still reach their importer');check(!('spanish-grammar' in restored.calls.imports[0].courses),'mixed backup excludes local-only course from cloud importer');
const noSync=session({}, {}, false, false);await noSync.importBackup(backup);equal(JSON.parse(noSync.saved.get('spanish-grammar-course-v1')).currentLesson,'m6-l1','Spanish backup also restores without sync library');
const malformed=session();await malformed.importBackup({courses:{'spanish-grammar':{raw:{version:1,questions:[]}}}});check(!malformed.saved.has('spanish-grammar-course-v1'),'malformed local backup is not written');check(malformed.document.querySelector('#backup-message').textContent.includes('无法导入'),'malformed backup gets error feedback');
const unsafe=session({}, {last:{slug:'../../https://evil.test',file:'javascript:alert(1)',title:'<img src=x onerror=alert(1)>',lang:'zh',ts:Date.now()}});const resume=unsafe.document.querySelector('#resume-link');check(resume.hidden || !/javascript:|evil\.test/i.test(resume.getAttribute('href')||''),'unrecognized activity cannot create arbitrary resume URL');check(!resume.querySelector('img'),'activity title cannot inject HTML');
for(const anchor of d.querySelectorAll('a[href]')){
 const href=anchor.getAttribute('href');check(!/^(javascript|data):/i.test(href),'safe anchor URL');
 if(!href || href.startsWith('#') || /^[a-z]+:/i.test(href))continue;
 const clean=decodeURIComponent(href.split(/[?#]/)[0]);let file=path.resolve(root,clean);
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
 check(fs.existsSync(file),`local destination exists: ${href}`);
}
const scriptTag=d.querySelector('script[src^="sync.js"]');for(const slug of ['cs229','cs230','cme295','cs336','cs329z','micro','emp','ei','htmaa'])check(scriptTag.getAttribute('data-cursos').includes(`${slug}:${slug}-web-v1`),`sync/backup covers ${slug}`);
check(!scriptTag.getAttribute('data-cursos').includes('spanish-grammar'),'Spanish records remain outside cloud sync schema');
console.log(`PASS homepage: ${assertions} assertions covering compact cards, filters, search, locale, theme, learning state, safe resume and local links.`);
console.log('DOM only: browser layout, focus placement and external login are not verified.');

