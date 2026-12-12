"""Build the dated reading index and the exact search destinations from one edition."""
import json
import re
from datetime import date
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EDITION = json.loads((ROOT / 'content/updates/latest.json').read_text())
DAY = date.fromisoformat(EDITION['date']).isoformat()
ENTRIES = EDITION['courses']


def bilingual(copy):
    zh, en = escape(copy['zh']), escape(copy['en'])
    return f'<span data-zh="{zh}" data-en="{en}">{zh}</span>'


def homepage():
    items = []
    for slug, item in ENTRIES.items():
        name = escape(item['label'])
        target, source = escape(item['target']), escape(item['source'])
        if not source.startswith('https://'):
            raise ValueError(f'Expected an HTTPS source for {slug}')
        items.append(
            f'<li><a class="update-link" href="zh/{slug}/{target}"><small>{name}</small>'
            f'<strong>{bilingual(item["title"])}</strong><span aria-hidden="true">→</span></a>'
            f'<a class="update-source" href="{source}" target="_blank" rel="noopener noreferrer">'
            f'{bilingual(item["edition"])} <span aria-hidden="true">↗</span></a></li>')
    heading = bilingual({'zh': '课程更新', 'en': 'Course updates'})
    source_note = bilingual({
        'zh': '点问题直接试一试，点下方的版本查看原始资料。日期为本站更新时间。',
        'en': 'Open a question to try it, or use the edition link below for the original source. The date marks this site update.'
    })
    return (
        '<details class="updates" id="updates"><summary>'
        f'<strong>{heading}</strong><time datetime="{DAY}">{DAY}</time>{bilingual(EDITION["summary"])}'
        '<span class="update-toggle" aria-hidden="true"></span></summary>'
        f'<div class="update-list"><p>{source_note}</p><ul>\n' +
        '\n'.join(items) + '\n</ul></div></details>')


def reader_links(course):
    """Expand authored section numbers against actual lesson titles, rejecting dead routes."""
    slug = course['id']
    entry = ENTRIES.get(slug)
    if not entry:
        return []
    lessons = {lesson['id']: lesson for lesson in course['lessons']}
    links = []
    for lid, targets in entry['links'].items():
        lesson = lessons[lid]
        for target in targets:
            if target == 'activity' and lesson.get('activity'):
                part, title = 'activity', lesson['title']
            elif isinstance(target, int) and 1 <= target <= len(lesson['sections']):
                part, title = 'part-' + str(target), lesson['sections'][target - 1]['title']
            else:
                raise ValueError(f'Unknown section {slug} {lid} {target}')
            links.append({'target': f'index.html#lesson-{lid}/{part}', 'title': {'zh': title}})
    if not links or links[0]['target'] != entry['target']:
        raise ValueError(f'Featured reading must be the first link for {slug}')
    return links


def reader_template(course):
    links = reader_links(course)
    if not links:
        return ''
    entry = ENTRIES[course['id']]
    index = []
    for link in links:
        route = link['target'].removeprefix('index.html')
        number = route.split('/')[0].removeprefix('#lesson-')
        index.append(f'<a href="{route}"><span>{number}</span>{escape(link["title"]["zh"])}</a>')
    return (
        '<template id="update-index"><details class="reader-update"><summary>'
        f'<span>课程更新</span>{escape(entry["edition"]["zh"])}</summary>'
        f'<p>{escape(entry["intro"])}</p><div>{"".join(index)}</div>'
        f'<footer><time datetime="{DAY}">{DAY}</time>'
        f'<a href="{escape(entry["source"])}" target="_blank" rel="noopener noreferrer">查看原始资料 ↗</a>'
        '<a href="../../#updates">全站更新 ↗</a></footer>'
        '</details></template>')


def search_entries(slug, entry):
    if 'links' in entry:
        links = reader_links(json.loads((ROOT / 'content' / f'{slug}.json').read_text()))
    elif slug == 'spanish-grammar':
        data = json.loads((ROOT / 'zh/spanish-grammar/materials/course.json').read_text())
        links = [
            {'target': f'index.html#lesson-{lesson["id"]}/dpd',
             'title': {'zh': lesson['usage']['title'], 'en': lesson['usage']['topic'].replace(' 和 ', ' / ').replace('、', ' / ')},
             'keywords': f'DPD RAE ASALE 词典 辨析 {lesson["usage"]["topic"]} {lesson["usage"]["reference"]}'}
            for module in data['modules'] for lesson in module['lessons'] if lesson.get('usage')]
    else:
        links = [{'target': entry['target'], 'title': entry['title']}, *entry.get('more', [])]
        for link in links:
            file, anchor = link['target'].split('#')
            for lang in (['zh', 'en', 'es'] if slug == 'emp' else ['zh']):
                if f'id="{anchor}"' not in (ROOT / lang / slug / file).read_text():
                    raise ValueError(f'Missing section {lang}/{slug}/{file}#{anchor}')
    featured = next((link for link in links if link['target'] == entry['target']), None)
    if not featured:
        raise ValueError(f'Missing target {entry["target"]} in {slug}')
    featured['keywords'] = ' '.join([featured.get('keywords', ''), entry['keywords'],
                                     *entry['edition'].values(), *entry['title'].values()]).strip()
    featured['title']['en'] = entry['title']['en']
    return links


def index_chapters(catalog):
    published = {course['slug']: course for course in catalog['published']}
    for course in published.values():
        for chapter in course['chapters']:
            chapter.pop('readings', None)
    for slug, entry in ENTRIES.items():
        chapters = {chapter['file']: chapter for chapter in published[slug]['chapters']}
        seen = set()
        for reading in search_entries(slug, entry):
            target = reading['target']
            file = target.split('/')[0] if '#lesson-' in target else target.split('#')[0]
            if target in seen or file not in chapters:
                raise ValueError(f'Duplicate or missing reading {slug}/{target}')
            seen.add(target)
            chapters[file].setdefault('readings', []).append(reading)


def render_portal(text, catalog):
    text, count = re.subn(r'<!-- updates:start -->.*?<!-- updates:end -->',
                          lambda _: '<!-- updates:start -->\n' + homepage() + '\n<!-- updates:end -->',
                          text, flags=re.S)
    if count != 1:
        raise ValueError('Expected exactly one homepage updates slot')
    for course in catalog['published']:
        pattern = (r'(<a class="course-card" [^>]*data-course="' + re.escape(course['slug']) +
                   r'"[^>]*>.*?<div class="card-bottom"><span><span>)\d+(</span>)')
        text, count = re.subn(pattern, lambda m: m[1] + str(len(course['chapters'])) + m[2], text)
        if count != 1:
            raise ValueError(f'Missing or duplicate home card for {course["slug"]}')
    return text
