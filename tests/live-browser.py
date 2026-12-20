"""Chromium + Firebase Database SDK. Start a dedicated RTDB emulator on 127.0.0.1:9912.
The test loads local rules in namespace demo-pq. Auth is simulated, no real users.
SDK files can be preloaded as /tmp/pakkom-firebase-{app,database}.js from SDK_URL.
"""
from hashlib import sha256
from http.client import HTTPConnection
from pathlib import Path
from shutil import which
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:9912/pakkom-quizbuzz/'
SDK_URL = 'https://www.gstatic.com/firebasejs/12.3.0/'
RULES = ROOT / 'database.rules.json'
HASHES = {
    'firebase-app.js': '0f9de02ed29db92404c40cb2d5a34d30189f252370f53a16f528251075801e41',
    'firebase-database.js': '868cb1df74d5ee9a2fcabfa1b7b76334d92b41774e230ca2ac9c87cd4353c97f',
}


def load_rules():
    connection = HTTPConnection('127.0.0.1', 9912, timeout=10)
    try:
        connection.request('PUT', '/.settings/rules.json?ns=demo-pq', RULES.read_bytes(),
                           {'Authorization': 'Bearer owner', 'Content-Type': 'application/json'})
        result = connection.getresponse()
        assert result.status == 200, result.read()
    finally:
        connection.close()


def sdk_file(name):
    path = Path('/tmp') / ('pakkom-' + name)
    if path.is_file():
        data = path.read_bytes()
    else:
        with urlopen(SDK_URL + name, timeout=20) as response:
            data = response.read()
    if sha256(data).hexdigest() != HASHES[name]:
        raise ValueError('Unexpected SDK content: ' + name)
    return data


def exercise(browser):
    modules = {
        SDK_URL + 'firebase-app.js': sdk_file('firebase-app.js'),
        SDK_URL + 'rtdb.js': sdk_file('firebase-database.js'),
        SDK_URL + 'firebase-auth.js': """
          export const getAuth = app => ({app}), inMemoryPersistence = {};
          export async function setPersistence(auth, persistence) {
            if (auth.app.name !== '[DEFAULT]' && persistence === inMemoryPersistence)
              window.testUid = window.viewerUid ||= crypto.randomUUID();
            auth.currentUser = {uid: window.testUid};
          }
          export const browserLocalPersistence = {}, signInAnonymously = async () => {};
          export const onAuthStateChanged = (_, callback) => callback({uid: window.testUid});
        """,
        SDK_URL + 'firebase-database.js': """
          import * as sdk from './rtdb.js';
          export * from './rtdb.js';
          export function getDatabase(app) {
            sdk.forceWebSockets();
            const db = sdk.getDatabase(app);
            const uid = app.name === '[DEFAULT]' ? window.testUid : (window.viewerUid ||= crypto.randomUUID());
            sdk.connectDatabaseEmulator(db, '127.0.0.1', 9912,
              {mockUserToken: {sub: uid}});
            return db;
          }
        """,
        URL + 'firebase-config.js': """
          export const firebaseConfig = {projectId:'demo-pq', databaseURL:'https://demo-pq.firebaseio.com'};
        """,
    }

    def intercept(route):
        url = route.request.url.split('?')[0]
        if url in modules:
            return route.fulfill(body=modules[url], content_type='application/javascript',
                                 headers={'Access-Control-Allow-Origin': '*'})
        if url.startswith(URL):
            target = (ROOT / (url[len(URL):] or 'index.html')).resolve()
            if ROOT in target.parents and target.is_file():
                return route.fulfill(path=target)
        route.abort()

    errors = []

    def client(uid):
        context = browser.new_context(service_workers='block')
        context.grant_permissions(["local-network-access"], origin=URL)
        context.route('**/*', intercept)
        context.route_web_socket('**/*', lambda ws: ws.connect_to_server()
                                 if ws.url.startswith('ws://127.0.0.1:9912/') else ws.close())
        context.add_init_script(f'window.testUid = "{uid}"')
        page = context.new_page()
        page.set_default_timeout(8000)
        page.on('pageerror', lambda error: print(error) or errors.append(str(error)))
        page.on('console', lambda msg: print(uid, msg.text) if msg.type == 'warning' else None)
        page.goto(URL)
        return page

    host = client('host')
    host.click('#make')
    host.fill('#ctitle', 'Piala Sains')
    host.click('#go')
    code = host.inner_text('.room-title strong')
    host.reload()
    expect(host.locator('.room-title strong')).to_have_text(code)
    host.click('#lock')
    expect(host.locator('#lock')).to_have_text('Buka Room')
    player = client('alpha')
    player.fill('#homeCode', code)
    player.click('#homeJoin')
    expect(player.locator('#toast')).to_contain_text('dikunci')
    host.click('#lock')
    expect(host.locator('#lock')).to_have_text('Kunci Room')
    player.click('#homeJoin')
    player.fill('#name', 'Elang')
    player.click('#go')
    expect(host.locator('.team-card b')).to_have_text('Elang')
    player.reload()
    expect(player.locator('.score')).to_have_text('0 poin')
    second = client('beta')
    second.goto(URL + '?room=' + code)
    second.fill('#name', 'Harimau')
    second.click('#go')
    expect(second.locator('.score')).to_have_text('0 poin')
    expect(host.locator('.team-card')).to_have_count(2)
    with host.expect_popup() as popup:
        host.click('#display')
    display = popup.value
    expect(display.locator('.projector-ready')).to_be_visible()
    assert not display.locator('#app button').count()
    prior = display.evaluate('window.testUid')
    display.reload()
    expect(display.locator('.projector-ready')).to_be_visible()
    assert prior != 'host' and display.evaluate('window.testUid') != prior
    host.click('#startbuzz')
    expect(display.locator('.projector-count')).to_be_visible()
    player.click('#buzz')
    host.locator('#cancelbuzz').first.click()
    player.click('#buzz')
    expect(display.locator('.projector-winner h1')).to_have_text('Elang')
    host.click('#correct')
    expect(player.locator('.score')).to_have_text('10 poin')
    host.click('#undo')
    expect(player.locator('.score')).to_have_text('0 poin')
    host.click('#startbuzz')
    player.click('#buzz')
    host.click('#wrongrebuzz')
    expect(player.locator('.score')).to_have_text('-5 poin')
    expect(player.locator('#buzz')).to_have_count(0)
    second.click('#buzz')
    expect(display.locator('.projector-winner h1')).to_have_text('Harimau')
    host.click('#wrong')
    expect(second.locator('.score')).to_have_text('-5 poin')
    host.locator('#cancelquestion').first.click()
    host.click('#roundBtn')
    host.click('#start')
    expect(player.locator('.pill')).to_have_text('Babak 2')
    expect(second.locator('.pill')).to_have_text('Babak 2')
    expect(player.locator('.score')).to_have_text('-5 poin')
    expect(second.locator('.score')).to_have_text('-5 poin')
    host.locator('.team-card', has_text='Elang').locator('.mini-kick').click()
    host.click('.confirm-ok')
    expect(player.locator('#make')).to_be_visible()
    expect(host.locator('.team-card')).to_have_count(1)
    second.click('#leave')
    second.click('.confirm-ok')
    expect(second.locator('#make')).to_be_visible()
    second.goto(URL + '?room=' + code)
    second.fill('#name','Harimau')
    second.click('#go')
    expect(second.locator('.score')).to_have_text('-5 poin')
    host.click('#startbuzz')
    expect(display.locator('.projector-count')).to_be_visible()
    host.click('#finish')
    host.click('.confirm-ok')
    expect(display.locator('.podium')).to_be_visible()
    expect(second.locator('.podium')).to_be_visible()
    expect(host.locator('.podium')).to_be_visible()
    assert second.locator('#buzz').count() == 0
    second.reload()
    expect(second.locator('.podium')).to_be_visible()
    # New room: exercise online speed quiz with real RTDB SDK and rules.
    h = client('speedhost')
    h.click('#make')
    h.fill('#ctitle', 'Speed Challenge')
    h.click('#go')
    speed_code = h.inner_text('.room-title strong')
    a = client('speedalpha')
    b = client('speedbeta')
    for page, name in [(a, 'Alpha'), (b, 'Beta')]:
        page.goto(URL + '?room=' + speed_code)
        page.fill('#name', name)
        page.click('#go')
        expect(page.locator('.score')).to_have_text('0 poin')
    expect(h.locator('.team-card')).to_have_count(2)
    h.click('#lock')
    expect(h.locator('#lock')).to_have_text('Buka Room')
    h.get_by_label('Jenis pertandingan online').select_option('speed-quiz')
    h.get_by_role('button', name='Mulai permainan pilihan').click()
    h.get_by_role('button', name='Buka soal', exact=True).click()
    try:
        expect(h.locator('#app')).to_contain_text('Soal 1 · open')
        expect(a.get_by_placeholder('Jawaban Anda')).to_be_visible()
    except Exception:
        print('HOST:', h.locator('#app').inner_text(), 'TOAST:', h.locator('#toast').inner_text())
        print('PLAYER:', a.locator('#app').inner_text(), 'TOAST:', a.locator('#toast').inner_text())
        raise
    for page, answer in [(a, '42'), (b, '41')]:
        page.get_by_placeholder('Jawaban Anda').fill(answer)
        page.get_by_role('button', name='Kirim jawaban').click()
        expect(page.get_by_role('status')).to_have_text('Jawaban diterima.')
    a.reload()
    expect(a.get_by_role('status')).to_have_text('Jawaban sudah diterima.')
    h.get_by_role('button', name='Tutup soal').click()
    h.get_by_placeholder('Kunci jawaban').fill('42')
    h.get_by_role('button', name='Selesaikan penilaian').click()
    expect(a.locator('.pearl-own-score')).to_contain_text('15')
    expect(b.locator('.pearl-own-score')).to_contain_text('-5')
    h.get_by_role('button', name='Soal berikutnya').click()
    expect(h.get_by_role('button', name='Buka soal', exact=True)).to_be_visible()
    for game in ['round-robin', 'throwing-question', 'jeopardy', 'elimination-quiz']:
        h = client(game+'host')
        h.click('#make')
        h.fill('#ctitle', game)
        h.click('#go')
        code = h.inner_text('.room-title strong')
        a = client(game+'alpha')
        b = client(game+'beta')
        for page, name in [(a, 'Alpha'), (b, 'Beta')]:
            page.goto(URL + '?room=' + code)
            page.fill('#name', name)
            page.click('#go')
            expect(page.locator('.score')).to_have_text('0 poin')
        expect(h.locator('.team-card')).to_have_count(2)
        with h.expect_popup() as popup:
            h.click('#display')
        projector = popup.value
        expect(projector.locator('.projector-ready')).to_be_visible()
        h.click('#lock')
        expect(h.locator('#lock')).to_have_text('Buka Room')
        h.get_by_label('Jenis pertandingan online').select_option(game)
        h.get_by_role('button', name='Mulai permainan pilihan').click()
        expect(projector.locator('.pearl-live-display h2')).to_have_text({'round-robin':'Round Robin','throwing-question':'Throwing Question','jeopardy':'Jeopardy','elimination-quiz':'Elimination Quiz'}[game])
        if game == 'jeopardy':
            h.get_by_role('button', name='Matematika · 100', exact=True).click()
        else:
            h.get_by_role('button', name='Buka soal', exact=True).click()
        if game == 'elimination-quiz':
            h.get_by_role('button', name='Eliminasi Beta', exact=True).click()
            expect(projector.locator('.pearl-live-display')).to_contain_text('Juara: Alpha')
        else:
            if game == 'throwing-question':
                h.get_by_role('button', name='Alpha · Salah', exact=True).click()
                h.get_by_role('button', name='Beta · Benar', exact=True).click()
                expect(b.locator('.pearl-own-score')).to_have_text('Skor Anda: 10')
            else:
                h.get_by_role('button', name='Alpha · Benar', exact=True).click()
                expect(a.locator('.pearl-own-score')).to_have_text('Skor Anda: '+('100' if game == 'jeopardy' else '10'))
            h.reload()
            h.get_by_role('button', name='Soal berikutnya', exact=True).click()
            expect(projector.locator('.pearl-live-display')).to_contain_text('Soal 2')
        for page in [h,a,b]:
            page.context.close()
    assert not errors, errors


if __name__ == '__main__':
    load_rules()
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(executable_path=which('chromium'))
        exercise(browser)
        browser.close()
        print('PASS RTDB SDK • create, lock, join, reload, cancel, buzz, judge, undo, round, kick')
