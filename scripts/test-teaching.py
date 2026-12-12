#!/usr/bin/env python3
"""Exercise the published reader with Chromium, including real sandboxed code.

CHROMIUM_PATH=/usr/bin/chromium python scripts/test-teaching.py
Pass an optional list of course slugs. KLL_TEST_ORIGIN tests the same build
at a staging or deployment URL. Browser storage lives only in this test.
"""
import json
import math
import os
import sys
import threading
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
ALL_COURSES = ['cs229', 'cs230', 'cme295', 'cs336', 'cs329z', 'htmaa']


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def site():
    if os.getenv('KLL_TEST_ORIGIN'):
        yield os.environ['KLL_TEST_ORIGIN'].rstrip('/')
        return
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=ROOT)) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield 'http://127.0.0.1:' + str(server.server_port)
        finally:
            server.shutdown()


def overview(page, slug):
    root = page.locator('.course-opening')
    expect(root.locator('h2')).to_be_visible()
    if slug == 'cs229':
        root.locator('[data-fit=best]').click()
        expect(root.locator('#fit-slope')).to_have_value('165.1')
        expect(root.locator('.fit-feedback')).to_contain_text('35.4')
        root.locator('[data-fit=flat]').click()
        expect(root.locator('#fit-slope')).to_have_value('0')
    elif slug == 'cs230':
        root.locator('[data-run="1"]').click()
        expect(root.locator('h3')).to_contain_text('高偏差')
        root.locator('input').check()
        expect(root.locator('[data-human]')).to_have_text('15%')
        expect(root.locator('h3')).not_to_contain_text('高偏差')
        root.locator('[data-run="2"]').click()
        expect(root.locator('h3')).to_contain_text('泛化')
    elif slug == 'cme295':
        for temp, count in [(2, 3), (1, 2), (0.5, 1)]:
            root.locator(f'[data-temp="{temp}"]').click()
            expect(root.locator('.token-slices > :not(.dropped)')).to_have_count(count)
        root.locator('.sample-token').click()
        expect(root.locator('[data-completion]')).to_have_text('soft')
    elif slug == 'cs336':
        for efficiency in [50, 20, 32, 40, 64, 70]:
            root.locator('#mfu').fill(str(efficiency))
            root.locator('.cluster-fit').click()
            minimum = 6 * 70e9 * 15e12 / (90 * 86400 * 989.5e12 * efficiency / 100)
            expect(root.locator('#gpus')).to_have_value(str(128 * math.ceil(minimum / 128)))
            assert '提前 0.0 天' not in root.locator('[data-verdict]').inner_text()
        root.locator('.cluster-reset').click()
        expect(root.locator('#gpus')).to_have_value('1024')
    elif slug == 'cs329z':
        root.locator('[data-proof]').first.click()
        expect(root.locator('blockquote')).to_contain_text('我会选周四')
        root.locator('[data-proof=calendar]').click()
        expect(root.locator('blockquote')).to_contain_text('周四暂停')
        root.locator('.queue-undo').click()
        expect(root.locator('blockquote')).to_contain_text('我会选周四')
    elif slug == 'htmaa':
        root.locator('[data-layer="0"]').click()
        root.locator('.bench-cover').click()
        expect(root.locator('.bench-state')).to_contain_text('亮起')
        root.locator('.bench-cover').click()
        expect(root.locator('.bench-state')).to_contain_text('熄灭')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (slug, 'overview')


def navigate(page, slug, lesson, part):
    route = f"lesson-{lesson['id']}/{part}"
    page.evaluate("""h => {
        if (location.hash === '#' + h)
            document.querySelector('.lesson-index-menu a[href="#' + h + '"]').click();
        else location.hash = h;
    }""", route)
    page.wait_for_function("""h => {
        const panel = document.getElementById(h);
        return panel && panel.contains(document.activeElement);
    }""", arg=route)
    assert page.locator('.lesson-content').get_attribute('data-lesson-id') == lesson['id'], (slug, route)
    if part in ('activity', 'visual', 'code', 'motion', 'notes', 'quiz'):
        selected = page.locator('.jump-shortcuts a[aria-current=location]')
        expect(selected).to_have_attribute('href', '#' + route)
    return page.locator(f'[data-part="{part}"]')


def viewer(page, selector, diagram):
    trigger = page.locator(selector).first
    trigger.click()
    dialog = page.locator('dialog.reader-viewer')
    expect(dialog).to_be_visible()
    area = dialog.locator('.geometry-canvas' if diagram else '.viewer-image')
    dialog.locator('.viewer-fit').click()
    dialog.locator('.viewer-in').click()
    assert area.evaluate('el => el.scrollWidth > el.clientWidth'), 'No pan at 150%'
    if diagram:
        dialog.locator('[data-visual-action=next]').click()
        expect(dialog.locator('.geometry-counter')).to_contain_text('2 /')
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    expect(trigger).to_be_focused()
    if diagram:
        expect(page.locator('.geometry-counter')).to_contain_text('2 /')


def check_motion(page, slug, item):
    """Stop at a meaningful point in each model, then change one assumption."""
    block = navigate(page, slug, item, 'motion')
    expect(block).to_be_in_viewport()
    expect(block).to_have_attribute('aria-label', item['motion']['title'])
    prompt = block.get_by_role('heading', name=item['motion']['prompt'], exact=True)
    expect(prompt).to_be_in_viewport(ratio=1)
    nav = page.locator('.lesson-jumps').bounding_box()
    assert prompt.bounding_box()['y'] >= nav['y'] + nav['height'] - 2, (slug, 'question hidden under navigation')
    assert block.locator('button').count(), slug
    if slug == 'cs229':
        area = block.locator('[data-distortion]')
        expect(area).to_have_text('8')
        block.locator('[data-dist=mean]').click()
        expect(area).to_have_text('4')
        block.locator('[data-dist=cut]').click()
        expect(area).to_have_text('5')
    elif slug == 'cs230':
        follow = block.locator('[data-stride-action=trace]')
        for n in ('88','117'):
            follow.click()
            expect(block.locator('.csstride-note')).to_contain_text(n)
        block.locator('[data-stride="3"]').click()
        expect(block.locator('input')).to_have_attribute('max','4')
    elif slug == 'cme295':
        dot = block.locator('[data-rope-dot]')
        expect(dot).to_have_text('0.707')
        block.locator('[data-rope-action=shift]').click()
        expect(dot).to_have_text('0.707')
        block.locator('[data-rope-action=key]').click()
        expect(dot).to_have_text('0.500')
    elif slug == 'cs336':
        block.locator('[data-micro="1"]').click()
        expect(block.locator('.c336m-results strong').last).to_have_text('25%')
        block.locator('[data-micro="4"]').click()
        expect(block.locator('.c336m-results strong').last).to_have_text('57.1%')
        block.locator('[data-c336m=turn]').click()
        expect(block.locator('.c336m-stages strong').last).to_have_text('B3')
    elif slug == 'cs329z':
        block.locator('[data-zt-step="3"]').click()
        expect(block.locator('.zt-total')).to_have_text('16 / 30 ≈ 53.3%')
        block.locator('[data-zt-dissent="4"]').click()
        expect(block.locator('.zt-total')).to_have_text('12 / 20 = 60.0%')
    elif slug == 'htmaa':
        slider = block.locator('input')
        for side in ['up','down']:
            block.locator(f'[data-side={side}]').click()
            for layer in range(1,11):
                slider.fill(str(layer))
                expect(block.locator('.slice-air-front')).to_have_count(int(side=='down' and layer>=7))
                count = (2 * min(layer,6) + max(0, layer-6)) if side=='down' else (min(layer,4) + 2 * max(0,layer-4))
                expect(block.locator('.slice-front')).to_have_count(count)
        block.locator('.slice-target').click()
        expect(slider).to_have_value('7')
        block.locator('svg').press('End')
        expect(block.locator('svg')).to_have_attribute('aria-valuenow','55')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (slug, 'animation width')
    assert block.evaluate('''model => ![...model.querySelectorAll("svg")].some(svg => /NaN|Infinity|undefined/.test(svg.innerHTML))'''), slug


def check_examples(page, slug, item):
    if not any(section.get('interactiveTable') for section in item['sections']):
        return
    if slug == 'cs329z' and item['id'] == '19':
        box = page.locator('.z-replay')
        result = box.get_by_role('status')
        for mode, a, b in [('single', '0 / 1', '1 / 1'), ('all', '6 / 8', '3 / 8'), ('single', '0 / 1', '1 / 1')]:
            box.locator(f'[data-replay="{mode}"]').click()
            expect(result).to_contain_text('A ' + a)
            expect(result).to_contain_text('B ' + b)
        return
    if slug == 'cme295' and item['id'] == '08':
        chart = page.locator('.cm-budget')
        for metric, expected in enumerate([[3.0, 4.6, 6.3, 7.8], [4.2, 7.1, 9.8, 12.0]]):
            chart.locator('[data-cm-group="metric"] button').nth(metric).click()
            for block, cost in enumerate(expected):
                chart.locator('[data-cm-group="block"] button').nth(block).click()
                expect(chart.locator('[data-result="e2d2"]')).to_have_text(f'{cost:.1f}×')
        return
    if slug == 'cme295' and item['id'] == '09':
        chart = page.locator('.cm-calibrate')
        for temperature in [1, 2, 2.28, 3]:
            chart.get_by_role('slider').fill(str(temperature))
            confidence = 1 / (1 + math.exp(-2.5/temperature))
            expect(chart.locator('.cm-confidence')).to_have_text(f'{confidence:.1%}')
        chart.locator('[data-cm-fit]').click()
        expect(chart.locator('.cm-confidence')).to_have_text('75.0%')
        expect(chart.locator('.cm-hit')).to_have_text('15 / 20')
        chart.locator('[data-cm-group="split"] button').last.click()
        expect(chart.locator('.cm-hit')).to_have_text('12 / 20')
        expect(chart.locator('.cm-confidence')).to_have_text('75.0%')
        return
    if slug == 'cs336' and item['id'] == '17':
        picture = page.locator('.s-panorama')
        picture.locator('[data-framing=clip]').click()
        for center in (90, 168, 336, 504, 618):
            picture.locator('input').fill(str(center))
            covered = sum(168 <= x < 504 for x in range(center-54, center+54))
            expect(picture.get_by_role('status')).to_contain_text(f'{covered} / 108')
        picture.locator('[data-framing=pair]').click()
        expect(picture.get_by_role('status')).to_contain_text('右边')
        picture.locator('input').fill('336')
        expect(picture.get_by_role('status')).to_contain_text('分到两边')
        return
    example = page.locator('.d230-inline')
    result = example.get_by_role('status')
    if slug == 'cs230' and item['id'] == '05':
        for frozen in (False, True):
            example.get_by_role('checkbox').set_checked(frozen)
            for value in [-1, 7, 3]:
                example.locator(f'button[value="{value}"]').click()
                expected = '+1' if value < 1 and not frozen else '-3'
                expect(result).to_contain_text('得到 ' + expected)
    elif slug == 'cs230' and item['id'] == '09':
        costs = example.locator('.d230-cost-label span')
        for half in range(2, 21):
            weight = half / 2
            example.get_by_role('slider').fill(f"{weight:g}")
            expect(result).to_contain_text('模型 A' if weight < 3.5 else '模型 B' if weight > 3.5 else '都是 50 分')
            for pos, numerator in enumerate((22 + 8 * weight, 50)):
                fraction = numerator / (980 + 20 * weight)
                expect(costs.nth(pos)).to_contain_text(f'{fraction:.2%}')
        example.get_by_role('button', name='找交点').click()
        expect(costs.nth(1)).to_have_text(costs.first.inner_text())
    elif slug == 'cs230' and item['id'] == '16':
        expect(result).to_contain_text('高出 21 个百分点')
        example.get_by_role('button', name='两组各占一半').click()
        expect(result).to_contain_text('两院都得到 77.5%')
        for p in range(0, 101, 10):
            example.get_by_role('slider').first.fill(str(p))
            expect(example.locator('[data-rate]').first).to_contain_text(f'{60+0.35*p:g}%')
        example.get_by_role('button', name='恢复两院原始构成').click()
        expect(result).to_contain_text('高出 21 个百分点')
    else:
        raise AssertionError(('Missing interactive table test', slug, item['id']))


def lesson_check(page, slug, item, width):
    tag = (slug, item['id'], width)
    panel = navigate(page, slug, item, 'activity')
    expect(panel.locator('h2')).to_have_text(item['activity']['title'])
    assert panel.locator('.activity-body').evaluate('el => !!el.children.length && !el.textContent.includes("互动内容未加载")'), tag
    assert panel.locator('button, input, select, textarea, [role=button], [tabindex]').count(), tag
    if item.get('motion'):
        check_motion(page, slug, item)
        navigate(page, slug, item, 'activity')
    if width == 320:
        expect(page.locator('#note-prompt')).to_be_attached()
        check_examples(page, slug, item)
        if slug == 'cs336' and item['id'] == '17':
            panel.locator('[data-pick=layout][data-value="1"]').click()
            expect(panel.locator('.s-vision-seq i')).to_have_count(64)
            expect(panel.locator('.s-vision-seq b')).to_have_count(2)
            expect(panel).to_contain_text('1 + 64 + 1 = 66')
        expect(page.locator('.katex-error, .tex-fallback')).to_have_count(0)
        if item.get('visual'):
            navigate(page, slug, item, 'visual')
            viewer(page, '.view-diagram', True)
        if page.locator('.view-figure').count():
            await_size = '''async () => {
                const graphics = Array.from(document.querySelectorAll('.view-figure img'));
                return Promise.all(graphics.map(async image => {
                    image.loading = 'eager';
                    await image.decode();
                    return image.naturalWidth === Number(image.getAttribute('width')) &&
                           image.naturalHeight === Number(image.getAttribute('height'));
                }));
            }'''
            assert all(page.evaluate(await_size)), (tag, 'incorrect figure dimensions')
            viewer(page, '.view-figure', False)
        if item.get('codeDemo'):
            lab = navigate(page, slug, item, 'code')
            lab.locator('.run-code').click()
            expect(lab.locator('.code-state')).to_contain_text('运行完成')
            assert lab.locator('.code-output').inner_text().strip(), tag
            editor = lab.locator('textarea')
            editor.fill('console.log(42)')
            navigate(page, slug, item, 'notes')
            expect(page.locator('#lesson-note')).to_be_focused()
            navigate(page, slug, item, 'code')
            expect(editor).to_have_value('console.log(42)')
            lab.locator('.reset-code').click()
            expect(editor).not_to_have_value('console.log(42)')
        navigate(page, slug, item, 'activity')
    measures = page.evaluate('''() => {
        const rect = document.querySelector('.teaching-activity').getBoundingClientRect();
        const jumps = document.querySelector('.lesson-jumps').getBoundingClientRect();
        return [document.documentElement.scrollWidth - innerWidth, rect.y, jumps.bottom];
    }''')
    assert measures[0] <= 0, (tag, 'viewport overflow', measures)
    assert measures[1] >= measures[2]-2 and measures[1] <= measures[2]+100, (tag, 'misaligned activity link', measures)


def check(browser, base, slug):
    course = json.loads((ROOT / f'content/{slug}.json').read_text())
    context = browser.new_context(viewport={'width': 320, 'height': 820}, reduced_motion='reduce')
    page = context.new_page()
    page.set_default_timeout(7000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    url = f'{base}/zh/{slug}/'
    page.goto(url)
    assert page.evaluate('window.COURSE') == course, f'{slug} build and source diverge'
    overview(page, slug)
    page.locator('a[href="#overview/path"]').click()
    name = course['lessons'][-1]['activity']['title']
    page.locator('#lesson-search').fill(name)
    expect(page.locator('.lesson-card')).to_have_count(1)
    page.locator('#lesson-search').clear()
    page.locator('.lesson-card').first.click()
    page.locator('#lesson-note').fill('保留我的观察。')
    page.reload()
    expect(page.locator('#lesson-note')).to_have_value('保留我的观察。')
    for width in [320, 768, 1025, 1360]:
        page.set_viewport_size({'width':width, 'height':820})
        page.emulate_media(color_scheme='dark' if width in (320,1025) else 'light')
        # Render the theme chosen via matchMedia when loading a direct link.
        page.goto(url + '#lesson-01/activity')
        page.reload()
        page.evaluate('document.fonts.ready')
        for lesson in course['lessons']:
            lesson_check(page, slug, lesson, width)
            assert not errors, (slug, lesson['id'], errors[:3])
    page.locator('.lesson-index-menu summary').click()
    page.locator('.lesson-index-menu a[href$="/part-1"]').click()
    expect(page.locator('.lesson-index-menu')).not_to_have_attribute('open','')
    page.locator('.jump-shortcuts a[href$="/quiz"]').click()
    expect(page.locator('.quiz-panel')).to_be_in_viewport()
    assert not errors, errors[:3]
    context.close()
    print(f"PASS {slug} · {len(course['lessons'])} activities in four layouts, animated examples, diagram zoom, sandbox, search and notes.", flush=True)


def check_portal(browser, base):
    """Follow actual homepage links, then verify every searchable engineering anchor."""
    context = browser.new_context(viewport={'width': 375, 'height': 820}, reduced_motion='reduce')
    context.route('https://fonts.googleapis.com/**',
                  lambda route: route.fulfill(status=200, content_type='text/css', body=''))
    context.route('**/api/progress/**',
                  lambda route: route.fulfill(status=200, json={'configured': False}))
    errors = []
    home, reader = context.new_page(), context.new_page()
    for page in [home, reader]:
        page.set_default_timeout(12000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)

    def visit(href):
        reader.goto(href)
        reader.evaluate('document.fonts.ready')
        fragment = href.split('#')[-1]
        assert reader.url.endswith('#' + fragment), (href, reader.url)
        if 'spanish-grammar/' in href:
            target = reader.locator('.escena')
        elif fragment.startswith('lesson-'):
            target = reader.locator(f'[data-part="{fragment.split("/")[-1]}"]')
            expect(reader.locator('.lesson-content')).to_have_attribute('data-lesson-id', fragment[7:9])
        else:
            target = reader.locator(f'[id="{fragment}"]')
        expect(target).to_be_in_viewport(timeout=4000)
        expect(target).to_be_visible()
        assert reader.evaluate('document.documentElement.scrollWidth <= innerWidth'), href
        assert not errors, (href, errors[:4])

    home.goto(base + '/#labs')
    cards = home.locator('.lab-card:visible')
    seen = set()
    for group in range(4):
        expect(home.locator('#lab-page')).to_have_text(f'{group + 1} / 4')
        expect(cards).to_have_count(4)
        for href in cards.evaluate_all('links => links.map(el => el.href)'):
            assert href not in seen, href
            seen.add(href)
            visit(href)
        home.locator('#next-labs').click()
    expect(home.locator('#lab-page')).to_have_text('1 / 4')
    assert len({href.split('/zh/')[1].split('/')[0] for href in seen}) == 10
    home.locator('#search-toggle').click()
    home.locator('#global-search').fill('动画')
    matches = home.locator('#chapter-links a[href$="/motion"]')
    expect(matches).to_have_count(len(ALL_COURSES))
    opened = set()
    for href in matches.evaluate_all('links => links.map(el => el.href)'):
        slug = href.split('/zh/')[1].split('/')[0]
        course = json.loads((ROOT / f'content/{slug}.json').read_text())
        lesson = next(item for item in course['lessons'] if item.get('motion'))
        assert href.endswith(f"#lesson-{lesson['id']}/motion"), href
        visit(href)
        expect(reader.locator('.motion-prompt')).to_have_text(lesson['motion']['prompt'])
        expect(reader.locator('.motion-prompt')).to_be_in_viewport(ratio=1)
        selected = reader.locator('.jump-shortcuts [aria-current=location]')
        expect(selected).to_have_text('动画')
        opened.add(slug)
    assert opened == set(ALL_COURSES), opened
    print('PASS mobile search opens six models with visible questions and matching navigation.', flush=True)
    home.goto(base + '/zh/ai/#words')
    for track, initial, changed in [('words', '0.33', '0.38'), ('scores', '71.88%', '88.89%'), ('speed', '10 步', '6 步')]:
        home.locator(f'nav a[href="#{track}"]').click()
        example = home.locator(f'[data-track="{track}"]')
        status = example.get_by_role('status')
        expect(status).to_contain_text(initial)
        example.get_by_role('button').last.click()
        expect(status).to_contain_text(changed)
        assert home.evaluate('document.documentElement.scrollWidth <= innerWidth'), track
        if track == 'scores':
            expect(example.locator('.scores .winner')).to_contain_text('模型 A')
        if track == 'speed':
            expect(example.locator('.slots .job-C')).to_have_count(4)
        example.get_by_role('button').first.click()
        expect(status).to_contain_text(initial)
        stops = example.locator('.route a')
        expect(stops).to_have_count(4)
        for href in stops.evaluate_all('links => links.map(el => el.href)'):
            visit(href)
    print('PASS 16 homepage experiments, 3 interactive AI paths and 12 chapter shortcuts.', flush=True)
    total = math_pages = 0
    catalog = json.loads((ROOT / 'content/engineering/experiments.json').read_text())
    for slug, lessons in catalog.items():
        for lang in (['zh', 'en', 'es'] if slug == 'emp' else ['zh']):
            for filename, (_, fragment, *rest) in lessons.items():
                link = f'{base}/{lang}/{slug}/{filename}#{fragment}'
                visit(link)
                total += 1
                assert reader.locator('html').get_attribute('lang').startswith(lang), link
                formula_count = reader.locator('[data-tex]').count()
                if formula_count:
                    expect(reader.locator('script[src*="mathjax/"]')).to_have_count(1)
                    reader.evaluate('window.MathJax.startup.promise.then(() => true)')
                    expect(reader.locator('[data-tex] mjx-container > svg')).to_have_count(formula_count)
                    assert not reader.locator('[data-mml-node="merror"]').count(), link
                    expect(reader.locator(f'[id="{fragment}"]')).to_be_in_viewport()
                    math_pages += 1
    assert not errors, errors[:4]
    context.close()
    print(f'PASS {total} engineering links including three Linux locales, {math_pages} local MathJax pages.', flush=True)


def check_timers(page):
    timer = page.locator('#timerfd')
    def collect(total):
        expect(timer.locator('[data-unread]')).to_have_text(str(total))
        timer.locator('[data-take]').click()
        expect(timer.locator('[data-unread]')).to_have_text('0')
        expect(timer.locator('[data-fd]')).to_have_text(str(total) if total else 'EAGAIN')
        if total:
            expect(timer.locator('[data-sig]')).to_have_text(str(total - 1))
    collect(3)
    collect(0)
    timer.locator('[data-rewind]').click()
    for _ in range(4):
        timer.locator('[data-tick="10"]').click()
    collect(0)
    timer.locator('[data-tick="10"]').click()
    collect(1)
    for _ in range(5):
        timer.locator('[data-tick="50"]').click()
    expect(timer.locator('[data-now]')).to_have_text('300 ms')
    expect(timer.locator('[data-tick="10"]')).to_be_disabled()
    collect(5)
    timer.locator('[data-restore]').click()
    collect(3)
    assert timer.locator('a[download]').get_attribute('href').endswith('timerfd-count.c')


def check_feature(page, slug):
    if slug == 'cs229':
        panel = page.locator('[data-part="activity"]')
        panel.locator('[data-ml-do="cross"]').click()
        expect(panel.locator('[data-ml-range="gray"]')).to_have_value('0')
        expect(panel).to_contain_text('两条曲线一样高')
        panel.locator('[data-ml-range="gray"]').fill('0.45')
        expect(panel).to_contain_text('88.08%')
    elif slug == 'cs230':
        panel = page.locator('[data-study230="selection"]')
        expect(panel.locator('[data-chance]')).to_have_text('25.25%')
        panel.get_by_role('slider').fill('500')
        expect(panel.locator('[data-chance]')).to_have_text('76.66%')
        panel.locator('button[value="same"]').click()
        expect(panel.locator('[data-chance]')).to_have_text('0.29%')
    elif slug == 'cs336':
        panel = page.locator('[data-example="trace-audit"]')
        expect(panel).to_contain_text('占位')
        panel.locator('[data-pick="run"][data-value="1"]').click()
        expect(panel).to_contain_text('79.1%')
        panel.locator('[data-pick="metric"][data-value="1"]').click()
        expect(panel).to_contain_text('0.75 MiB')
    elif slug == 'cs329z':
        panel = page.locator('.z-replay')
        panel.locator('[data-replay="all"]').click()
        expect(panel.get_by_role('status')).to_contain_text('A 6 / 8')
        expect(panel.get_by_role('status')).to_contain_text('B 3 / 8')
    elif slug == 'cme295':
        panel = page.locator('.cm-calibrate')
        expect(panel.locator('.cm-confidence')).to_have_text('92.4%')
        panel.locator('[data-cm-fit]').click()
        expect(panel.locator('.cm-confidence')).to_have_text('75.0%')
        panel.locator('[data-cm-group="split"] button').last.click()
        expect(panel.locator('.cm-hit')).to_have_text('12 / 20')
    elif slug == 'htmaa':
        panel = page.locator('[data-part="part-4"]')
        expect(panel).to_contain_text('剩余 4 秒')
        panel.locator('[data-fab="delay"]').click()
        expect(panel).to_contain_text('超出 26 秒')
        panel.locator('[data-fab="short"][data-val="30"]').click()
        expect(panel).to_contain_text('正好用满 240 秒')
        with page.expect_download() as downloaded:
            panel.locator('[data-fab="plan"]').click()
        plan = downloaded.value.path().read_text()
        assert '总计 240 秒' in plan and '13:34:00' in plan and 'timing.html' in plan
    elif slug == 'ei':
        panel = page.locator('#matter-lux')
        for raw in [1, 10001, 20001, 24772, 24773, 30001]:
            panel.locator('#lux-raw').fill(str(raw))
            observed = float(panel.locator('#lux-value').inner_text().split()[0])
            assert abs(observed - 10 ** ((raw - 1) / 10000)) < .00051
            expect(panel.locator('[data-lamp]')).to_have_attribute('opacity', '1' if raw <= 24772 else '0')
        for raw, lit in [('null', '0'), ('0', '1'), ('null', '1')]:
            panel.locator(f'button[value="{raw}"]').click()
            expect(panel.locator('[data-lamp]')).to_have_attribute('opacity', lit)
            expect(panel.locator('#lux-count')).to_have_text(raw)
    elif slug == 'micro':
        panel = page.locator('#ledc')
        bits = panel.locator('#pwm-bits')
        for clock in (80, 40):
            panel.locator(f'[data-pwm-clock] button[value="{clock}"]').click()
            for frequency in (1000, 5000, 20000000, 40000000):
                panel.locator(f'[data-pwm-freq] button[value="{frequency}"]').click()
                states = bits.evaluate("""el => Array.from({length:14}, (_, i) => {
                    el.value = i + 1;
                    el.dispatchEvent(new Event('input'));
                    return el.closest('article').dataset.valid;
                })""")
                count = clock * 1000000 / frequency
                assert states == [str(1 <= count / 2**k < 1024).lower() for k in range(1, 15)]
                best = min(14, math.floor(math.log2(count)))
                expect(panel.locator('[data-pwm-best]')).to_have_attribute('data-limit', str(best))
        panel.locator('[data-pwm-best]').click()
        expect(bits).to_have_value('1')
        expect(panel.locator('[data-level]')).to_contain_text('50%')
    elif slug == 'emp':
        check_timers(page)
    elif slug == 'spanish-grammar':
        page.locator('.usage-choices button').last.click()
        expect(page.locator('.usage-line:visible')).to_have_count(3)
        expect(page.locator('.usage-line').last).to_contain_text('habían salido')
    else:
        raise AssertionError(slug)


def check_updates(browser, base):
    edition = json.loads((ROOT / 'content/updates/latest.json').read_text())
    context = browser.new_context(viewport={'width': 320, 'height': 820}, reduced_motion='reduce')
    context.route('https://fonts.googleapis.com/**',
                  lambda route: route.fulfill(status=200, content_type='text/css', body=''))
    context.route('**/api/progress/**',
                  lambda route: route.fulfill(status=200, json={'configured': False}))
    page = context.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    page.goto(base + '/')
    expect(page.locator('.update-link:visible')).to_have_count(0)
    page.locator('#updates summary').press('Enter')
    expect(page.locator('.update-link:visible')).to_have_count(len(edition['courses']))
    page.locator('#updates summary').press('Enter')
    opened = 0
    for width in [320, 1280]:
        page.set_viewport_size({'width':width, 'height':820})
        page.emulate_media(color_scheme='dark' if width == 320 else 'light')
        for slug, entry in edition['courses'].items():
            page.goto(base + '/#updates')
            link = page.locator(f'.update-link[href^="zh/{slug}/"]')
            expect(link).to_be_visible()
            expect(link).to_contain_text(entry['title']['zh'])
            expect(link.locator('..').locator('.update-source')).to_have_attribute('href',entry['source'])
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            link.click()
            fragment = entry['target'].split('#')[1]
            page.wait_for_url('**#' + fragment)
            page.evaluate('document.fonts.ready')
            target = page.locator(f'[id="{fragment}"]')
            expect(target).to_be_in_viewport(timeout=5000)
            check_feature(page, slug)
            opened += 1
            assert not errors, (slug, errors[:4])
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width, slug)
        print(f'PASS {width}px · all {len(edition["courses"])} published update links and examples.', flush=True)
    for lang in ['en', 'es']:
        page.goto(f'{base}/{lang}/emp/t3.html#timerfd')
        check_timers(page)
    page.goto(base + '/zh/ei/m36.html#meter-units')
    page.locator('#meter-units summary').click()
    expect(page.locator('#meter-units details p')).to_contain_text('0.006 kWh')
    shortcuts = 0
    for slug in ALL_COURSES:
        page.goto(f'{base}/zh/{slug}/')
        page.locator('.reader-update summary').click()
        readings = page.locator('.reader-update > div a')
        expected_links = sum(len(parts) for parts in edition['courses'][slug]['links'].values())
        expect(readings).to_have_count(expected_links)
        routes = readings.evaluate_all('a => a.map(item=>item.hash)')
        assert len(set(routes)) == len(routes)
        for route in routes:
            page.evaluate("hash => location.hash = hash",route)
            target = page.locator('[id="' + route[1:] + '"]')
            expect(target).to_be_in_viewport()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (slug, route)
            shortcuts += 1
    assert not errors, errors[:4]
    context.close()
    print(f'PASS {opened} homepage trials, {shortcuts} reader shortcuts, energy units and all timer locales.', flush=True)


if __name__ == '__main__':
    choices = ALL_COURSES + ["portal", "updates"]
    targets = sys.argv[1:] or choices
    assert set(targets) <= set(choices)
    with site() as origin, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
        try:
            for target in targets:
                if target == "updates":
                    check_updates(browser, origin)
                elif target == "portal":
                    check_portal(browser, origin)
                else:
                    check(browser, origin, target)
        finally:
            browser.close()
