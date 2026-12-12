#!/usr/bin/env python3
"""Browser integration checks. Requires Python playwright and Chromium.

Run: python scripts/test-spanish-course.py  (set CHROMIUM_PATH to use a system Chromium)
The server binds to localhost only and exits after the test.
"""
import json
import os
import tempfile
import threading
import zipfile
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def check_scene(page, lesson):
    """Try every state of the exercise and compare it with the edited text."""
    lid, scene = lesson['id'], lesson['scene']
    page.goto(origin + '/zh/spanish-grammar/#lesson-' + lid)
    root = page.locator('.escena')
    expect(root.locator('h3')).to_have_text(scene['title'])
    assert root.get_attribute('data-scene') == scene['kind'], lid
    if scene['kind'] == 'order':
        words, pool = scene['words'], root.locator('.escena-words')
        pool.get_by_role('button', name=words[-1], exact=True).click()
        expect(root.locator('.escena-note')).to_contain_text(scene['hint'])
        root.get_by_text('撤回一块').click()
        expect(pool.get_by_role('button', name=words[-1], exact=True)).to_be_focused()
        for word in words:
            pool.get_by_role('button', name=word, exact=True).press('Enter')
        expect(root.locator('.assembled .escena-word')).to_have_text(words)
        expect(root.locator('.escena-note')).to_have_text(scene['cases'][0]['note'])
        root.get_by_text('重新拼').click()
        assert not root.locator('.escena-word').count(), lid
        assert not pool.locator('button:disabled').count(), lid
    else:
        groups = root.locator('.escena-select .escena-options')
        for index, row in enumerate(scene['cases']):
            if scene['kind'] == 'grid':
                a, b = divmod(index, len(scene['axes'][1]))
                groups.nth(0).locator('button').nth(a).click()
                groups.nth(1).locator('button').nth(b).click()
            elif scene['kind'] == 'time':
                slider = root.get_by_role('slider')
                if index:
                    slider.press('ArrowRight')
                expect(slider).to_have_attribute('aria-valuetext', row['label'])
                expect(root.locator('.escena-time-art svg')).to_be_visible()
            else:
                groups.locator('button').nth(index).click()
            sentence = row['es'].replace('[', '').replace(']', '')
            expect(root.locator('.escena-view .escena-es')).to_have_text(sentence)
            expect(root.locator('.escena-zh')).to_have_text(row['zh'])
            expect(root.locator('.escena-note')).to_have_text(row['note'])
            if row.get('reply'):
                expect(root.locator('.escena-reply .escena-es')).to_have_text(row['reply'].replace('[','').replace(']',''))
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), (lid, index)
        marks = root.locator('.escena-view mark')
        initial = marks.count()
        root.get_by_text('隐藏重点').click()
        expect(marks).to_have_count(0)
        expect(root.get_by_text('标出变化')).to_be_focused()
        page.keyboard.press('Enter')
        expect(marks).to_have_count(initial)
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), lid
    return len(scene['cases'])


def check_usage(page, lesson):
    source = lesson['usage']
    page.goto(origin + '/zh/spanish-grammar/#lesson-' + lesson['id'] + '/dpd')
    panel = page.locator('.usage')
    expect(panel).to_be_focused()
    expect(panel.locator('h3')).to_have_text(source['title'])
    expect(panel.locator('.usage-credit a')).to_have_attribute('href', source['url'])
    buttons = panel.locator('.usage-choices button')
    visible = panel.locator('.usage-line:visible')
    for i, example in enumerate(source['cases']):
        buttons.nth(i).press('Enter')
        expect(buttons.nth(i)).to_have_attribute('aria-pressed', 'true')
        expect(visible).to_have_count(1)
        expect(visible.locator('.escena-es')).to_have_text(example['es'].replace('[','').replace(']',''))
        expect(visible.locator('.usage-note')).to_have_text(example['note'])
        expect(visible.locator('mark').first).to_be_visible()
    buttons.last.click()
    expect(visible).to_have_count(len(source['cases']))
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    return len(source['cases'])


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}'

try:
    with sync_playwright() as p:
        # CHROMIUM_PATH points at a system Chromium (e.g. /usr/bin/chromium); unset, Playwright's own download is used.
        launch = {'headless': True, 'args': ['--no-sandbox']}
        if os.environ.get('CHROMIUM_PATH'):
            launch['executable_path'] = os.environ['CHROMIUM_PATH']
        browser = p.chromium.launch(**launch)
        shots = Path(tempfile.gettempdir())
        context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce')
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        source = json.loads((ROOT/'content/spanish-grammar/course.json').read_text(encoding='utf-8'))
        total = sum(len(q['questions']) for level in source['levels']
                    for module in json.loads((ROOT/'content/spanish-grammar'/level['file']).read_text(encoding='utf-8'))['modules']
                    for q in module['lessons'])
        page.goto(origin + '/zh/spanish-grammar/#lesson-m6-l2')
        expect(page.locator('.level-nav[data-level=A1]')).to_have_attribute('open', '')
        expect(page.locator('.level-nav')).to_have_count(len(source['levels']))
        expect(page.locator('#lesson-heading')).to_contain_text('谁喜欢')
        q = page.locator('[data-question-id="m6-l2-q4"]')
        q.locator('input[type=text]').fill('nos')
        q.locator('[data-action=check]').click()
        expect(q.locator('.feedback')).to_contain_text('回答正确')
        stored = page.evaluate("JSON.parse(localStorage.getItem('spanish-grammar-course-v1'))")
        assert stored['obj']['m6-l2.m6-l2-q4'] is True
        assert stored['resume'] == 'm6-l2'
        assert 0 <= page.evaluate('Date.now()') - stored['resumeAt'] < 60000
        page.reload()
        expect(page.locator('#solved-metric')).to_have_text(f'1 / {total}')
        # Accent-only misses get a dedicated hint instead of the generic one.
        page.goto(origin + '/zh/spanish-grammar/#lesson-m8-l1')
        accent = page.locator('[data-question-id="m8-l1-q5"]')
        accent.locator('input[type=text]').fill('estan')
        accent.locator('[data-action=check]').click()
        expect(accent.locator('.feedback')).to_contain_text('重音符号')
        accent.locator('.accent-keys button[aria-label="插入 á"]').click()
        assert accent.locator('input[type=text]').input_value() == 'estaná'
        # A C1 lesson renders a conjugation table and is reachable by deep link.
        page.goto(origin + '/zh/spanish-grammar/#lesson-m27-l1')
        expect(page.locator('.level-nav[data-level=C1]')).to_have_attribute('open', '')
        expect(page.locator('table.conj').first).to_be_visible()
        page.goto(origin + '/zh/spanish-grammar/#lesson-m6-l2')
        page.get_by_role('link', name='← Keep Learning Lab 首页').click()
        page.locator('[data-filter=language]').click()
        expect(page.locator('.course-card:visible')).to_have_count(1)
        card = page.locator('[data-course=spanish-grammar]')
        page.locator('#progress-open').click()
        expect(page.locator('#learning-list')).to_contain_text(f'1 / {total}')
        page.locator('#progress-close').click()
        expect(page.locator('#resume-link')).to_have_attribute('href', 'zh/spanish-grammar/index.html#lesson-m6-l2')
        page.screenshot(path=str(shots / 'openseei-spanish-home.png'), full_page=False)
        page.locator('#resume-link').click()
        expect(page.locator('#lesson-heading')).to_contain_text('谁喜欢')
        page.locator('[data-lesson-id=m1-l1]').click()
        assert page.url.endswith('#lesson-m1-l1')
        page.set_viewport_size({'width': 390, 'height': 844})
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        page.screenshot(path=str(shots / 'openseei-spanish-mobile.png'))
        for file in ['teacher-guide.docx','course-package.zip','course.json','exercises.csv']:
            response = context.request.get(origin + '/zh/spanish-grammar/materials/' + file)
            assert response.status == 200, file
            if file.endswith(('.docx','.zip')):
                assert response.body().startswith(b'PK'), file
        embedded = json.loads(page.locator('#course-data').text_content())
        assert embedded['title'] == source['title'] and sum(len(l['questions']) for m in embedded['modules'] for l in m['lessons']) == total

        mc = embedded['modules'][0]['lessons'][0]['questions'][0]
        question = page.locator('#' + mc['id'])
        page.evaluate('Math.random = () => 0')
        question.locator('[data-action=retry]').click()
        assert question.locator('label.option span').all_text_contents() == mc['options'][1:] + mc['options'][:1]
        wrong = next(option for option in mc['options'] if option != mc['answer'])
        question.get_by_role('radio', name=wrong, exact=True).check()
        question.locator('[data-action=check]').click()
        expect(question.locator('.feedback')).to_contain_text(mc['hint'])
        page.evaluate('Math.random = () => 0.999')
        question.locator('[data-action=retry]').click()
        assert question.locator('label.option span').all_text_contents() == mc['options']
        question.get_by_role('radio', name=mc['answer'], exact=True).check()
        question.locator('[data-action=check]').click()
        expect(question.locator('.feedback')).to_contain_text('回答正确')
        assert page.evaluate("JSON.parse(localStorage.getItem('spanish-grammar-course-v1')).questions['m1-l1-q1'].firstCorrect") is False

        page.get_by_role('button', name='下一课 →').click()
        assert page.url.endswith('#lesson-m1-l2')
        page.locator('#review-button').click()
        assert page.url.endswith('#review')
        page.reload()
        expect(page.locator('#review-heading')).to_be_visible()
        page.go_back()
        expect(page.locator('.lesson-link.active')).to_have_attribute('data-lesson-id', 'm1-l2')
        page.go_back()
        expect(page.locator('.lesson-link.active')).to_have_attribute('data-lesson-id', 'm1-l1')
        page.go_forward()
        expect(page.locator('.lesson-link.active')).to_have_attribute('data-lesson-id', 'm1-l2')
        page.once('dialog', lambda dialog: dialog.accept())
        page.locator('#reset-button').click()
        assert page.url.endswith('#lesson-m1-l1')
        assert 'resumeAt' not in page.evaluate("JSON.parse(localStorage.getItem('spanish-grammar-course-v1'))")
        page.reload()
        expect(page.locator('.lesson-link.active')).to_have_attribute('data-lesson-id', 'm1-l1')
        expect(page.locator('#solved-metric')).to_have_text(f'0 / {total}')

        page.set_viewport_size({'width': 320, 'height': 812})
        page.emulate_media(color_scheme='dark')
        lessons = [lesson for module in embedded['modules'] for lesson in module['lessons']]
        cases = sum(check_scene(page, lesson) for lesson in lessons)
        comparisons = [lesson for lesson in lessons if lesson.get('usage')]
        assert len(comparisons) >= 10
        expect(page.locator('.usage-index a')).to_have_count(len(comparisons))
        contrasts = sum(check_usage(page, lesson) for lesson in comparisons)
        print(f'PASS Spanish usage: {len(comparisons)} DPD entries, {contrasts} examples and deep links.')
        expect(page.locator('#solved-metric')).to_have_text(f'0 / {total}')
        print(f'PASS Spanish scenes: {len(lessons)} lessons, {cases} branches, wrong orders, keyboard, dark mode and 320px layout.')

        offline = browser.new_context(offline=True)
        offline_page = offline.new_page()
        with zipfile.ZipFile(ROOT / 'zh/spanish-grammar/materials/course-package.zip') as package:
            offline_page.set_content(package.read('互动课程.html').decode('utf-8'))
            links = offline_page.locator('.downloads a').evaluate_all('(links) => links.map(a => a.getAttribute("href"))')
            assert set(links) == {'教师用书与完整课程.docx', 'course.json', '互动题库.csv'}
            assert all(href in package.namelist() for href in links)
            offline_q = offline_page.locator('#' + mc['id'])
            offline_q.get_by_role('radio', name=mc['answer'], exact=True).check()
            offline_q.locator('[data-action=check]').click()
            expect(offline_q.locator('.feedback')).to_contain_text('回答正确')
            offline_page.locator('.usage-index summary').click()
            offline_page.locator('.usage-index a[href="#lesson-m18-l1/dpd"]').click()
            offline_page.locator('.usage-choices button').nth(2).click()
            expect(offline_page.locator('.usage-line:visible .escena-es')).to_contain_text('habían salido')
        offline.close()
        assert not errors, errors
        browser.close()
        print('PASS Spanish integration: lesson history, review reload, reset, shuffled retries, progress, mobile layout and offline materials.')
finally:
    server.shutdown()
