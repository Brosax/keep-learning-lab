#!/usr/bin/env python3
"""Build the community study courses from tracked JSON; no network required."""
import json, re, html, hashlib
from pathlib import Path
from course_updates import index_chapters, reader_template, render_portal
ROOT=Path(__file__).resolve().parents[1]
AI_PATH=['cs229','cs230','cme295','cs336','cs329z']
COURSES=['cs329z','cs336','cme295','cs229','cs230','htmaa']
# Validate the editable homepage before writing any generated files.
p=ROOT/'index.html';text=p.read_text()
pattern=r'(<script id="catalog-data" type="application/json">)(.*?)(</script>)'
m=re.search(pattern,text,re.S)
if m is None:
    raise SystemExit('Cannot update course catalog: index.html is missing the <script id="catalog-data" type="application/json"> block. Restore that block before running this generator.')
try:
    catalog=json.loads(m[2])
except json.JSONDecodeError as exc:
    raise SystemExit(f'Cannot update course catalog: index.html contains invalid catalog-data JSON: {exc}') from exc
for slug in COURSES:
    data=json.loads((ROOT/'content'/f'{slug}.json').read_text())
    out=ROOT/'zh'/slug
    out.mkdir(parents=True,exist_ok=True)
    (out/'data.js').write_text('window.COURSE = '+json.dumps(data,ensure_ascii=False).replace('</','<\\/')+';\n')
    scoped=data.get('experimentsMode')=='lesson'
    experiment_files=data.get('experimentScripts') or {
        'cs229':['assets/lab-core.js','assets/labs-01-08.js','assets/labs-09-15.js','assets/labs-16-22.js']
    }.get(slug,[]) if scoped else []
    if scoped:
        if not isinstance(experiment_files,list) or any(not isinstance(file,str) or not file.endswith('.js') for file in experiment_files):
            raise SystemExit(f'Invalid chapter experiment scripts for {slug}')
        for lesson in data['lessons']:
            expected=f'{slug}-{lesson["id"]}'
            # Diagrams and code demos are optional per lesson, but a declared one must use the lesson's own key.
            for key in ('visual','codeDemo'):
                if key in lesson and lesson[key]!=expected:
                    raise SystemExit(f'Invalid explicit chapter experiment: {expected} {key}')
            if any(key in lesson for key in ('visual','codeDemo')) and not experiment_files:
                raise SystemExit(f'No chapter experiment scripts configured for {slug}')
    def asset_url(relative):
        file=out/relative
        if not file.is_file():
            raise SystemExit(f'Missing course asset: {file}')
        return relative+'?v='+hashlib.sha256(file.read_bytes()).hexdigest()[:12] if scoped else relative
    # Each course ships only its own demonstrations. All registries must run
    # before the reader, including on a direct link to a lesson.
    extras=['assets/overview.js'] if (out/'assets/overview.js').is_file() else []
    if any(lesson.get('activity') for lesson in data['lessons']):
        extras.append('assets/studio.js')
    if any(lesson.get('motion') for lesson in data['lessons']):
        extras.append('assets/motion.js')
    script_files=['data.js',*experiment_files,*extras,'../ai/vendor/katex/katex.min.js',
                  '../ai/assets/references.js','../ai/assets/course.js','../ai/assets/labs.js',
                  '../ai/assets/playground.js','../ai/assets/visuals.js']
    scripts=''.join(f'<script src="{asset_url(file)}"></script>' for file in script_files)
    styles=['../ai/vendor/katex/katex.min.css','../ai/assets/course.css','../ai/assets/reader.css']
    styles.extend(file[:-3]+'.css' for file in extras if (out/file).with_suffix('.css').is_file())
    stylesheets=''.join(f'<link rel="stylesheet" href="{asset_url(style)}">' for style in styles)
    title=html.escape(data['title']);desc=html.escape(data['description'],quote=True)
    links=''.join(f'<li><a href="#lesson-{l["id"]}">{html.escape(l["title"])}</a></li>' for l in data['lessons'])
    (out/'index.html').write_text(f'''<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{data['code']} · {title} — Keep Learning Lab</title><meta name="description" content="{desc}">
<meta name="theme-color" content="#F4F2EC"><link rel="icon" href="../ai/assets/icon.svg" type="image/svg+xml">
{stylesheets}</head><body>
<div id="course-app"></div><noscript><main><h1>{title}</h1><p>{html.escape(data['description'])}</p><p>交互学习需要启用 JavaScript。原始资料仍可从 <a href="{html.escape(data['sourceUrl'],quote=True)}">官方课程站</a> 获取。</p><a href="sources.json">下载资料索引</a><ul>{links}</ul></main></noscript>
{reader_template(data)}
{scripts}
</body></html>''')
# Add courses to the existing catalog, preserving all other data and layout.
catalog['published']=[c for c in catalog['published'] if c['slug'] not in COURSES]
for existing in catalog['published']:
    existing.setdefault('zh',existing.get('zh_title',''))
    existing.setdefault('en',existing.get('en_title',''))
# Engineering chapters are standalone HTML. Keep their optional experiment
# links separate from the canonical chapter files used for progress and resume.
engineering = json.loads((ROOT/'content/engineering/experiments.json').read_text())
for course in catalog['published']:
    slug = course['slug']
    if slug not in engineering:
        continue
    for chapter in course['chapters']:
        file = chapter['file']
        if file not in engineering[slug]:
            continue
        question, anchor, *translated = engineering[slug][file]
        for language in ['zh'] + (['en', 'es'] if slug == 'emp' else []):
            path = ROOT/language/slug/file
            if f'id="{anchor}"' not in path.read_text():
                raise SystemExit(f'Missing experiment anchor #{anchor} in {path}')
        chapter['activity'] = question
        chapter['activityFile'] = file + '#' + anchor
        if translated:
            chapter['activityEn'] = translated[0]
for slug in COURSES:
    d=json.loads((ROOT/'content'/f'{slug}.json').read_text()); modules={v['id']:i+1 for i,v in enumerate(d['modules'])}
    chapters=[{'t':modules[l['module']],'code':'L'+l['id'],'mods':'L'+l['id'],'file':'index.html#lesson-'+l['id'],'es':l['originalTitle'],'zh':l['title'],'obj':'L'+l['id']+'.','n':len(l['objectives']),'scenes':sum(bool(l.get(field)) for field in ('activity','visual','lab')),
               **({'activity': l['activity']['title'], 'activityFile': 'index.html#lesson-'+l['id']+'/activity'} if l.get('activity') else {}),
               **({'motion':l['motion']['title'], 'motionFile':'index.html#lesson-'+l['id']+'/motion'} if l.get('motion') else {}),
               'quizzes':len(l['quiz']),'drills':int(bool(l.get('exercise')))} for l in d['lessons']]
    course={'code':d['code'],'slug':slug,'zh':d['title'],'en':d['subtitle'],'zh_title':d['title'],'en_title':d['subtitle'],'es':d['subtitle'],'subtitle':d['year']+' · 社区中文导学','category':d.get('category','AI / 人工智能'),'summary':d['description'],'en_summary':d['description'],'tags':[m['title'] for m in d['modules']],'key':slug+'-web-v1','has_en':False,'temas':[{'t':i+1,'es':v['title']} for i,v in enumerate(d['modules'])],'chapters':chapters,'capitulos':len(chapters),'total':sum(c['n'] for c in chapters),'scenes':sum(c['scenes'] for c in chapters),'quizzes':sum(c['quizzes'] for c in chapters),'drills':sum(c['drills'] for c in chapters),'prefijos':[c['obj'] for c in chapters]}
    if d.get('institution'):
        course['institution']=d['institution']
    catalog['published'].append(course)
index_chapters(catalog)
text=text[:m.start(2)]+json.dumps(catalog,ensure_ascii=False)+text[m.end(2):]
text=render_portal(text,catalog)
for relative in ('assets/home.js','assets/home.css','sync.js'):
    digest=hashlib.sha256((ROOT/relative).read_bytes()).hexdigest()[:12]
    text=re.sub(re.escape(relative)+r'(?:\?v=[a-f0-9]+)?(?=")',relative+'?v='+digest,text)
p.write_text(text)
print('Built courses:', ', '.join(COURSES))
# Join specific exercises across courses. Preserve all editorial text in
# version control and fail at build time if a lesson no longer exists.
courses = {slug: json.loads((ROOT/'content'/f'{slug}.json').read_text()) for slug in AI_PATH}
path_page = (ROOT/'content/ai/path.template.html').read_text()
for extension, name in [('css','STYLE'), ('js','SCRIPT')]:
    asset = ROOT/f'zh/ai/assets/path.{extension}'
    path_page = path_page.replace(f'__{name}__', hashlib.sha256(asset.read_bytes()).hexdigest()[:12])
routes = {
    'WORDS': [
        ('cs336', '01', '先拆开一句话', '给重复的字节编号。把 cat 换成 fox，新句子还能用上刚才学的规则吗？'),
        ('cme295', '01', '画出一个词能读到的上下文', '站在 teddy bear 的位置，挡住右边的词。刚才连向 reading 的线去哪了？'),
        ('cs230', '12', '留下第二个开头', '让 Jane 和 In 同时走到下一步，找出两条路线反超的时刻。'),
        ('cs336', '12', '只让答案参与评分', '把计分起点移到 1885 前面。擅长接上前半句话的模型，还能答对年份吗？'),
    ],
    'SCORES': [
        ('cs230', '07', '把最后一张图移到最前面', '走进存档代码的评估过程，定位选中错误检查点的那一步。'),
        ('cs229', '10', '把没见过的数据藏起来', '训练误差更低的曲线，能预测得更好吗？轮换十次验证集，看差距是否稳定。'),
        ('cs230', '16', '检查谁进过训练集', '按图片和按患者各分一次。两张不同的检查图，可能来自同一个人。'),
        ('cs329z', '13', '给两个智能体同样的预算', '看一次运行贵三倍的模型能尝试几次，再判断三个百分点的优势有多可靠。'),
    ],
    'SPEED': [
        ('cs336', '10', '把新请求排进空位', '再来第四位用户，重新排一次队。哪种安排能让更多人早些看到第一个词？'),
        ('cme295', '05', '算一算每个人占用的缓存', '让 24 个查询头共享键和值。改变分组数，给空位算出显存代价。'),
        ('cs336', '05', '把一行计算拆进小块', '后面一块突然出现更大的数，试着修正前一块的结果，省掉重新读取的开销。'),
        ('cs329z', '06', '试试同时查两份资料', '调慢一次外部查询。哪些步骤互相依赖，必须等到上一步给出答案？'),
    ],
}
for route, stops in routes.items():
    links = []
    for index,(slug,lid,heading,detail) in enumerate(stops, start=1):
        course = courses[slug]
        if not any(item['id']==lid and item.get('activity') for item in course['lessons']):
            raise SystemExit(f'Missing AI path activity: {slug}/{lid}')
        links.append(f'<a href="../{slug}/#lesson-{lid}/activity"><span class="num">{index}</span>'
                     f'<div><small>{html.escape(course["code"])} · 第 {lid} 讲</small><strong>{html.escape(heading)}</strong>'
                     f'<p>{html.escape(detail)}</p></div><span aria-hidden="true">↗</span></a>')
    path_page = path_page.replace(f'__{route}__', '\n'.join(links))
links = [f'<a href="../{slug}/"><span class="course-code">{html.escape(item["code"])}</span>'
         f'<strong>{html.escape(item["title"])}</strong><small>{html.escape(item["year"])} · {len(item["lessons"])} 讲</small>'
         f'<span aria-hidden="true">↗</span></a>' for slug,item in courses.items()]
(ROOT/'zh/ai/index.html').write_text(path_page.replace('__CATALOG__', '\n'.join(links)))
