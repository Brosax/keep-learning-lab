#!/usr/bin/env python3
"""Check content completeness, local source files and generated entrypoints."""
import hashlib, html, json, re, sys
from collections import defaultdict
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
errors=[]; totals={'courses':0,'lessons':0,'quizzes':0,'local_resources':0,'activities':0,'figures':0,'motions':0}
prompts=set()


def check_copy():
    """Catch recycled lead-ins and activity titles across all three readers.

    Flag identical long passages for review. A definition or reference may
    legitimately recur, so only missing/duplicated openings and titles fail.
    """
    examples = {}
    passages = defaultdict(set)
    for path in (ROOT / 'content').glob('*.json'):
        course = json.loads(path.read_text())
        for lesson in course['lessons']:
            key = f"{course['id']}/{lesson['id']}"
            examples[key] = (lesson.get('summary'), lesson.get('activity', {}).get('title'))
            for part in lesson['sections']:
                body = part.get('body', [])
                for text in body if isinstance(body, list) else body.split('\n'):
                    compact = re.sub(r'\s+', '', text)
                    if len(compact) >= 48:
                        passages[compact].add(key)
    for path in (ROOT / 'content/spanish-grammar/levels').glob('*.json'):
        level = json.loads(path.read_text())
        for module in level['modules']:
            for lesson in module['lessons']:
                scene = lesson['scene']
                examples['spanish-grammar/' + lesson['id']] = (scene['lead'], scene['title'])
    engineering = json.loads((ROOT / 'content/engineering/experiments.json').read_text())
    for slug, chapters in engineering.items():
        for filename, (prompt, *_) in chapters.items():
            raw = (ROOT / 'zh' / slug / filename).read_text()
            intro = re.search(r'<p class="lede">(.*?)</p>', raw, re.S)
            text = html.unescape(re.sub('<[^>]+>', '', intro[1])) if intro else ''
            examples[f'{slug}/{filename}'] = (text, prompt)

    for index, field in enumerate(('opening', 'activity title')):
        seen = {}
        for key, pair in examples.items():
            if pair[index] is None and index == 1:  # text-only lessons are allowed
                continue
            value = re.sub(r'[\s，。！？、,!.?]+', '', pair[index] or '').casefold()
            if not value:
                errors.append(f'{key} missing {field}')
            elif value in seen:
                errors.append(f'{key} repeats {field} from {seen[value]}')
            else:
                seen[value] = key
    for where in passages.values():
        if len(where) > 1:
            print('REVIEW repeated paragraph in ' + ', '.join(sorted(where)))
    print('Reviewed openings and activity titles across', len(examples), 'lessons.')


def verify_files(slug, published):
    """Check only files exposed by the course, not historical download records."""
    catalog = ROOT/'zh'/slug/'sources.json'
    if not catalog.is_file():
        return
    sources = json.loads(catalog.read_text())
    entries = {item['local']: item for item in sources['resources'] if item.get('local')}
    byte_count = 0
    for path in sorted(published):
        relative = path.relative_to(catalog.parent).as_posix()
        entry = entries.get(relative, {})
        if not path.is_file():
            errors.append(f'{slug} missing file {relative}')
            continue
        sha = hashlib.sha256()
        size = path.stat().st_size
        byte_count += size
        with path.open('rb') as handle:
            if path.suffix.lower() == '.pdf' and handle.read(5) != b'%PDF-':
                errors.append(f'{path} not PDF')
            handle.seek(0)
            for block in iter(lambda: handle.read(1024 * 1024), b''):
                sha.update(block)
        if entry.get('bytes') != size or entry.get('sha256') != sha.hexdigest():
            errors.append(f'{slug} size or SHA-256 disagrees with sources.json for {relative}')
    summary = sources.get('local_files_verification')
    if summary and (summary.get('published_files') != len(published) or summary.get('published_bytes') != byte_count):
        errors.append(f'{slug} published file totals disagree with sources.json')


for path in sorted((ROOT/'content').glob('*.json')):
    d=json.loads(path.read_text()); slug=d['id']; totals['courses']+=1
    modules={m['id'] for m in d['modules']}; ids=set(); local=set()
    for lesson in d['lessons']:
        tag=f'{slug}/{lesson["id"]}'; totals['lessons']+=1
        if lesson['id'] in ids:errors.append(tag+' duplicate ID')
        ids.add(lesson['id'])
        if lesson['module'] not in modules:errors.append(tag+' unknown module')
        # exercise is optional; resources may be empty only when sourceStatus explains the missing lecture material.
        for key in ['title','originalTitle','summary','objectives','quiz','sections']+([] if lesson.get('sourceStatus') else ['resources']):
            if not lesson.get(key):errors.append(tag+' missing '+key)
        if len(lesson.get('sections',[]))<2:errors.append(tag+' needs >=2 sections')
        if len(lesson.get('quiz',[]))<2:errors.append(tag+' needs >=2 quizzes')
        # A page may be text-only. If it declares an activity it must have its
        # own title, provenance, notebook prompt and a valid insertion point.
        activity = lesson.get('activity')
        if 'motion' in lesson:
            motion = lesson['motion']
            totals['motions'] += 1
            if not all(motion.get(k) for k in ('id', 'title', 'prompt')) or type(motion.get('section')) is not int or not 1 <= motion['section'] <= len(lesson['sections']):
                errors.append(tag+' invalid inline animation')
            if not (ROOT/'zh'/slug/'assets/motion.js').is_file():
                errors.append(tag+' missing animation script')
        if activity is not None:
            totals['activities'] += 1
            if not isinstance(activity, dict) or not all(isinstance(activity.get(k), str) and activity[k].strip() for k in ('title','source')):
                errors.append(tag+' requires an activity title and source')
                activity = {}
            prompt = lesson.get('notePrompt')
            if not isinstance(prompt, str) or not prompt.strip() or prompt in prompts:
                errors.append(tag+' missing or repeated note prompt')
            else:
                prompts.add(prompt)
            if not (ROOT/'zh'/slug/'assets/studio.js').is_file():
                errors.append(tag+' missing activity script')
        for field, marker in [('activity', (activity or {}).get('after',0)), ('visual', lesson.get('visualAfter',0)), ('codeDemo',lesson.get('codeAfter',0))]:
            if field in lesson and (type(marker) is not int or not 0 <= marker <= len(lesson.get('sections', []))):
                errors.append(f'{tag} invalid {field} position {marker!r}')
        readings = {v for r in lesson.get('resources', []) for v in (r.get('local'), r.get('url')) if v}
        for item in [*lesson.get('sections', []), activity or {}]:
            if 'sourceRef' not in item:
                continue
            ref = item['sourceRef']
            if not isinstance(ref, dict) or not item.get('source') or not isinstance(ref.get('ref'), str) or ref['ref'] not in readings:
                errors.append(f'{tag} sourceRef must name an exact reading listed in this lesson: {ref}')
                continue
            if 'page' in ref and (type(ref['page']) is not int or ref['page'] < 1):
                errors.append(f'{tag} invalid sourceRef page {ref}')
            if 'label' in ref and (not isinstance(ref['label'], str) or not ref['label'].strip()):
                errors.append(f'{tag} invalid sourceRef label {ref}')
        for section in lesson.get('sections', []):
            for fig in section.get('figures', [section.get('figure')]):
                if not fig:
                    continue
                totals['figures'] += 1
                source = (ROOT/'zh'/slug/fig['src']).resolve()
                if not source.is_relative_to(ROOT/'zh'/slug) or not source.is_file():
                    errors.append(tag+' missing local figure '+fig['src'])
                if not fig.get('source') or not fig.get('alt'):
                    errors.append(tag+' missing figure credit or alternative text')
                if not all(type(fig.get(k)) is int and fig[k] > 0 for k in ('width', 'height')):
                    errors.append(tag+' missing figure dimensions '+fig['src'])
        for q in lesson.get('quiz',[]):
            totals['quizzes']+=1
            if not isinstance(q['answer'],int) or not 0<=q['answer']<len(q['options']):errors.append(tag+' invalid answer')
            if not q.get('explanation'):errors.append(tag+' missing explanation')
    for r in d.get('resources',[])+[r for l in d['lessons'] for r in l.get('resources',[])]:
        if r.get('url') and not r['url'].startswith(('https://','http://')):errors.append(slug+' invalid source '+r['url'])
        if r.get('local'):
            file=(ROOT/'zh'/slug/r['local']).resolve()
            if file.is_relative_to(ROOT/'zh'/slug):
                local.add(file)
            else:
                errors.append(slug+' resource escapes course')
    verify_files(slug, local)
    totals['local_resources']+=len(local)
    for name in ['index.html','data.js','sources.json']:
        if not (ROOT/'zh'/slug/name).is_file():errors.append(slug+' missing generated '+name)
if totals['courses']!=6:errors.append(f'expected 6 courses, got {totals["courses"]}')
check_copy()
if errors:
    print('\n'.join(errors));sys.exit(1)
print('PASS',json.dumps(totals,ensure_ascii=False))
