"""Run python tests/browser.py with Playwright and system Chromium. Offline only."""
from pathlib import Path
from shutil import which
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://localhost/PakKom-PlayArena/'


def offline(route):
    url = route.request.url
    if url.startswith(URL):
        relative = unquote(urlsplit(url).path[len('/PakKom-PlayArena/'):])
        target = (ROOT / (relative or 'index.html')).resolve()
        if ROOT in target.parents and target.is_file():
            return route.fulfill(path=target)
    if url.startswith('https://www.gstatic.com/firebasejs/'):
        return route.fulfill(path=ROOT / 'tests/mock-firebase.js',
                             headers={'Access-Control-Allow-Origin': '*'})
    route.abort()


WIDTHS = (320, 360, 390, 430, 768, 1280, 1920)


def responsive(page):
    original = page.viewport_size
    for width in WIDTHS:
        page.set_viewport_size({'width': width, 'height': width * 9 // 16 if width >= 1280 else 844})
        fit(page)
    page.set_viewport_size(original)


def fit(page):
    overflow = page.evaluate("""() => Array.from(document.querySelectorAll('#app *, body > header'))
        .filter(el => !el.closest('.hero-art, .pearl-track, [aria-hidden="true"]'))
        .filter(el => el.getBoundingClientRect().right > innerWidth + 1)
        .map(el => el.className || el.tagName).slice(0, 5)""")
    assert not overflow and page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (
        page.url, page.viewport_size, overflow)


def exercise(browser):
    context = browser.new_context(service_workers='block')
    context.route('**/*', offline)
    errors = []
    context.on('weberror', lambda error: errors.append(str(error.error)))
    context.set_default_timeout(6000)
    host = context.new_page()
    scripts = []
    host.on('request', lambda req: scripts.append(req.url) if req.resource_type == 'script' else None)
    host.goto(URL)
    for width in WIDTHS:
        host.set_viewport_size({'width': width, 'height': 800})
        expect(host.locator('#homeJoin')).to_be_visible()
        fit(host)
        expect(host.locator('.dashboard-version')).to_have_text('V6.0.5')
        expect(host.locator('.dashboard-game:enabled')).to_have_count(6)
        expect(host.locator('.dashboard-hero h1')).to_have_text('Think. Play. Win.')
        assert host.locator('#homeJoin').bounding_box()['y'] < host.locator('.dashboard-games').bounding_box()['y']
        assert host.evaluate("getComputedStyle(document.querySelector('.pearl-home')).backgroundColor") == 'rgb(244, 247, 252)'
    expect(host.locator('.dashboard-game')).to_have_count(6)
    expect(host.locator('[data-game=buzzer]')).to_be_enabled()
    assert len(set(host.locator('.dashboard-game').evaluate_all("(cards) => cards.map(c => getComputedStyle(c).getPropertyValue('--game-accent').trim())"))) == 6
    assert len(set(host.locator('.dashboard-game .game-tag').all_text_contents())) == 6
    assert len(set(host.locator('.dashboard-game svg').evaluate_all("(icons) => icons.map(i => i.innerHTML)"))) == 6
    responsive(host)
    setup_icons = set()
    for game, title in [('buzzer','Buzzer Battle'), ('round-robin','Round Robin'), ('throwing-question','Throwing Question'), ('speed-quiz','Speed Quiz'), ('jeopardy','Jeopardy'), ('elimination-quiz','Elimination Quiz')]:
        host.click(f'[data-game={game}]')
        expect(host.locator('#ctitle')).to_be_visible()
        expect(host.locator('#gameSetupTitle')).to_have_text(title)
        expect(host.locator('#app')).to_have_attribute('data-game-identity', game)
        setup_icons.add(host.locator('.setup-game-icon svg').inner_html())
        expect(host.locator('#ctitle')).to_have_attribute('required', '')
        expect(host.locator('.title-field em')).to_have_text('*')
        expect(host.locator('.competition-preview')).not_to_have_attribute('open', '')
        expect(host.locator('#titlePreview')).not_to_be_visible()
        if game == 'elimination-quiz':
            expect(host.locator('#mode')).not_to_be_visible()
        else:
            expect(host.locator('#mode')).to_be_visible()
            assert host.locator('#mode option').count() == (4 if game == 'buzzer' else 3)
            host.select_option('#mode', 'nominus')
            expect(host.locator('#mode')).to_have_value('nominus')
            host.select_option('#mode', 'classic')
        if game in ('jeopardy', 'elimination-quiz'):
            expect(host.locator('#yes, #no')).to_have_count(0)
        else:
            expect(host.locator('#yes')).to_have_value('10')
            expect(host.locator('#no')).to_have_value('5')
        if game == 'speed-quiz':
            expect(host.locator('#duration')).to_be_visible()
            expect(host.locator('#duration')).to_have_value('20')
        if game == 'jeopardy':
            expect(host.locator('#categories')).to_be_visible()
            expect(host.locator('#values')).to_be_visible()
        responsive(host)
        host.set_viewport_size({'width':390,'height':844})
        host.evaluate('window.scrollTo(0,0)')
        assert host.locator('#go').bounding_box()['y'] + host.locator('#go').bounding_box()['height'] <= 844, game
        assert host.locator('#ctitle').bounding_box()['height'] >= 44
        host.click('#go')
        expect(host.locator('#toast')).to_contain_text('Nama kompetisi wajib diisi')
        expect(host.locator('#ctitle')).to_be_focused()
        expect(host.locator('#ctitle')).to_have_attribute('aria-invalid', 'true')
        host.fill('#ctitle', 'Kompetisi ' + 'X' * 39)
        host.fill('#rn', 'Babak ' + 'X' * 24)
        expect(host.locator('#ctitle')).not_to_have_attribute('aria-invalid', 'true')
        host.locator('.competition-preview summary').press('Enter')
        expect(host.locator('#titlePreview')).to_be_visible()
        expect(host.locator('#titlePreview')).to_have_text('KOMPETISI ' + 'X' * 39)
        expect(host.locator('#roundPreview')).to_have_text('Babak ' + 'X' * 24)
        responsive(host)
        host.locator('.competition-preview summary').press('Enter')
        expect(host.locator('#titlePreview')).not_to_be_visible()
        for width,height in [(320,568),(360,640),(430,932),(768,1024),(1280,720)]:
            host.set_viewport_size({'width':width,'height':height})
            fit(host)
            expect(host.locator('#gameSetupTitle')).to_be_visible()
            expect(host.locator('#go')).to_be_visible()
        print('PASS compact setup', game, 'across responsive viewports')
        host.click('#back')
        expect(host.locator('.dashboard-game:enabled')).to_have_count(6)
        assert host.locator('#app').get_attribute('data-game-identity') is None
    assert len(setup_icons) == 6
    assert not any('/src/games/' in url for url in scripts)
    host.click('.dashboard-help summary')
    host.click('#competitionLabLink')
    host.select_option('#labGame', 'round-robin')
    host.click('#labStart')
    host.get_by_role('button', name='Buka soal', exact=True).click()
    host.get_by_role('button', name='Tim 1 · Benar', exact=True).click()
    expect(host.locator('#labConsole li').first).to_have_text('Tim 1: 10')
    host.get_by_role('button', name='Soal berikutnya', exact=True).click()
    expect(host.locator('#labConsole')).to_contain_text('Giliran: Tim 2')
    host.select_option('#labGame', 'throwing-question')
    host.click('#labStart')
    host.get_by_role('button', name='Buka soal', exact=True).click()
    host.get_by_role('button', name='Tim 1 · Salah', exact=True).click()
    expect(host.locator('#labConsole li').first).to_have_text('Tim 1: -5')
    host.select_option('#labGame', 'jeopardy')
    host.click('#labStart')
    host.get_by_role('button', name='Matematika · 100', exact=True).click()
    host.get_by_role('button', name='Tim 1 · Benar', exact=True).click()
    expect(host.locator('#labConsole li').first).to_have_text('Tim 1: 100')
    host.select_option('#labGame', 'elimination-quiz')
    host.fill('#labTeams', '2')
    host.click('#labStart')
    host.get_by_role('button', name='Buka soal', exact=True).click()
    host.get_by_role('button', name='Eliminasi Tim 1', exact=True).click()
    expect(host.locator('#labConsole')).to_contain_text('finished')
    host.select_option('#labGame', 'speed-quiz')
    host.click('#labStart')
    host.get_by_role('button', name='Buka soal', exact=True).click()
    host.locator('#labConsole input').first.fill('42')
    host.get_by_role('button', name='Kirim Tim 1', exact=True).click()
    expect(host.locator('#labConsole')).to_contain_text('Jawaban masuk: 1 / 2')
    host.get_by_role('button', name='Tutup soal', exact=True).click()
    host.locator('#labConsole input').fill('42')
    host.get_by_role('button', name='Selesaikan penilaian', exact=True).click()
    expect(host.locator('#labConsole li').first).to_have_text('Tim 1: 15')
    host.get_by_role('button', name='Soal berikutnya', exact=True).click()
    expect(host.locator('#labConsole')).to_contain_text('Soal 2')
    responsive(host)
    host.click('#labBack')
    host.click('#arenaBack')
    host.evaluate("localStorage.setItem('pq_team', '{')")
    host.reload()
    host.click('[data-game=buzzer]')
    host.click('#go')
    expect(host.locator('#go')).to_be_enabled()
    host.fill('#ctitle', 'Piala Sains')
    host.click('#go')
    code = host.inner_text('.room-title strong')
    assert len(code) == 6
    host.reload()
    expect(host.locator('.room-title strong')).to_have_text(code)
    responsive(host)
    host.click('#lock')
    expect(host.locator('#lock')).to_have_text('Buka Room')
    host.click('#lock')
    expect(host.locator('#lock')).to_have_text('Kunci Room')

    player = context.new_page()
    player.set_viewport_size({'width': 390, 'height': 844})
    # Simulate separate device session while keeping the shared mock database.
    host.evaluate("localStorage.removeItem('pq_host')")
    player.goto(URL + '?room=' + code)
    expect(player.locator('#name')).to_be_visible()
    player.goto(URL)
    player.fill('#homeCode', code.lower())
    player.click('#homeJoin')
    player.fill('#name', 'Elang')
    expect(player.locator('.animal-avatar')).to_have_count(30)
    expect(player.locator('.sound')).to_have_count(30)
    responsive(player)
    player.click('#go')
    expect(host.locator('.team-card b')).to_have_text('Elang')
    player.goto(URL + '?room=' + code)
    expect(player.locator('.score')).to_have_text('0 poin')
    player.reload()
    expect(player.locator('.score')).to_have_text('0 poin')
    responsive(player)
    with host.expect_popup() as popup:
        host.click('#display')
    display = popup.value
    expect(display.locator('.projector-ready')).to_be_visible()
    responsive(display)
    first_uid = display.evaluate("window.authUid")
    assert first_uid != host.evaluate("window.authUid")
    display.reload()
    expect(display.locator('.projector-ready')).to_be_visible()
    second_uid = display.evaluate("window.authUid")
    assert second_uid != first_uid
    host.evaluate("""code => window.postMessage(
      {type:"quizbuzz:display-request", room:code, uid:"other"}, location.origin)""", code)
    assert host.evaluate("code => JSON.parse(localStorage.fixture).viewers[code]", code) == {second_uid: True}
    assert not display.locator('#app button').count()
    host.click('#startbuzz')
    expect(display.locator('.projector-count')).to_be_visible()
    host.evaluate("localStorage.removeItem('pq_team')")
    host.evaluate("code => localStorage.setItem('pq_host', JSON.stringify({room: code}))", code)
    host.reload()
    player.click('#buzz')
    expect(display.locator('.projector-winner h1')).to_have_text('Elang')
    responsive(display)
    host.click('#correct')
    expect(player.locator('.score')).to_have_text('10 poin')
    assert any('/src/games/competition/buzzer.js' in url for url in scripts)
    host.click('#undo')
    expect(player.locator('.score')).to_have_text('0 poin')
    for tab in (host, player, display):
        paths = tab.evaluate('Array.from(subscriptions.values())')
        assert len(paths) == len(set(paths)) and paths, paths
    host.click('#finish')
    host.click('.confirm-ok')
    for tab in (host, player, display):
        expect(tab.locator('.podium')).to_be_visible()
        responsive(tab)
    for tab, button in ((host, '#homeEnd'), (player, '#playerEnd')):
        tab.click(button)
        tab.click('.confirm-ok')
        expect(tab.locator('.dashboard-games')).to_be_visible()
        assert not tab.evaluate("Array.from(subscriptions.values()).some(p => p.startsWith('rooms/'))")
    assert not errors, errors
    context.close()


if __name__ == '__main__':
    with sync_playwright() as runtime:
        import sys
        name = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
        options = {'executable_path': which('chromium')} if name == 'chromium' else {}
        if name == 'firefox':
            options['firefox_user_prefs'] = {'media.cubeb.backend': 'dummy'}
        browser = getattr(runtime, name).launch(**options)
        exercise(browser)
        browser.close()
        print(f'PASS {name} offline • home, room, lock, join, recovery, projector, buzzer, score, undo, podium, cleanup')
