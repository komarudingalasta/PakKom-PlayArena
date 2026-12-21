"""Chromium + Firebase Database SDK. Start a dedicated RTDB emulator on 127.0.0.1:9912.
The test loads local rules in namespace demo-pq. Auth is simulated, no real users.
SDK files can be preloaded as /tmp/pakkom-firebase-{app,database}.js from SDK_URL.
"""
from argparse import ArgumentParser
from hashlib import sha256
from http.client import HTTPConnection
from pathlib import Path
from shutil import which
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:9912/PakKom-PlayArena/'
SDK_URL = 'https://www.gstatic.com/firebasejs/12.3.0/'
RULES = ROOT / 'database.rules.json'
HASHES = {
    'firebase-app.js': '0f9de02ed29db92404c40cb2d5a34d30189f252370f53a16f528251075801e41',
    'firebase-database.js': '868cb1df74d5ee9a2fcabfa1b7b76334d92b41774e230ca2ac9c87cd4353c97f',
}


GAMES = {
    'round-robin': 'Round Robin',
    'throwing-question': 'Throwing Question',
    'speed-quiz': 'Speed Quiz',
    'jeopardy': 'Jeopardy',
    'elimination-quiz': 'Elimination Quiz',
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


def exercise(browser, selected):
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
            window.disconnectRTDB = () => sdk.goOffline(db);
            window.reconnectRTDB = () => sdk.goOnline(db);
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
        if route.request.resource_type == 'script': print('Blocked', url)
        route.abort()

    errors = []

    def client(uid, code=None):
        context = browser.new_context(service_workers='block')
        context.grant_permissions(["local-network-access"], origin=URL)
        context.route('**/*', intercept)
        context.route_web_socket('**/*', lambda ws: ws.connect_to_server()
                                 if ws.url.startswith('ws://127.0.0.1:9912/') else ws.close())
        context.add_init_script(f'window.testUid = "{uid}"')
        page = context.new_page()
        page.set_default_timeout(8000)
        context.on('weberror', lambda event: print(event.error) or errors.append(str(event.error)))
        page.on('console', lambda msg: print(uid, msg.text) if msg.type == 'warning' and 'Service Worker registration blocked' not in msg.text else None)
        page.goto(URL + ('?room='+code if code else ''))
        return page

    if not selected or 'buzzer' in selected:
        print('Testing buzzer')
        host = client('host')
        host.click('#make')
        host.click('[data-game=buzzer]')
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
        for page in [host, second, player]:
            page.context.close()
        print('PASS buzzer')

    def press(label):
        h.get_by_role('button', name=label, exact=True).click()

    for game, title in GAMES.items():
        if selected and game not in selected:
            continue
        print('Testing', game)
        h = client(game+'host')
        h.click('#competitionArena')
        h.click(f'[data-game="{game}"]')
        h.fill('#ctitle', game)
        if game == 'speed-quiz':
            h.fill('#duration', '60')
        h.click('#go')
        code = h.inner_text('.room-title strong')
        a = client(game+'alpha',code)
        b = client(game+'beta',code)
        for page, name in [(a, 'Alpha'), (b, 'Beta')]:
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
        h.click('#startbuzz')
        for viewer in (a, b, projector):
            expect(viewer.locator('.pearl-live-display h2')).to_have_text(title)
            expect(viewer.locator('#finish')).to_have_count(0)
        expect(projector.locator('#app button')).to_have_count(0)
        h.reload()
        press('Matematika · 100' if game == 'jeopardy' else 'Buka soal')
        winners = ['Alpha']
        if game == 'speed-quiz':
            expect(h.locator('#app')).to_contain_text('Soal 1 · Berlangsung')
            for page in [h,a,projector]:
                expect(page.locator('.pearl-timer')).to_be_visible()
            expect(h.locator('#finish')).to_have_count(0)
            for page, answer in [(a, '42'), (b, '41')]:
                page.get_by_placeholder('Jawaban Anda').fill(answer)
                if page is a:
                    page.evaluate('disconnectRTDB()')
                    expect(page.locator('#net')).to_contain_text('MENGHUBUNGKAN')
                    page.get_by_role('button', name='Kirim jawaban').click()
                    expect(page.locator('#toast')).to_contain_text('Tunggu koneksi')
                    page.evaluate('reconnectRTDB()')
                    expect(page.locator('#net')).to_contain_text('ONLINE')
                    expect(page.get_by_placeholder('Jawaban Anda')).to_have_value(answer)
                page.get_by_role('button', name='Kirim jawaban').click()
                expect(page.get_by_role('status')).to_have_text('Jawaban diterima.')
            a.reload()
            expect(a.get_by_role('status')).to_have_text('Jawaban sudah diterima.')
            expect(projector.get_by_placeholder('Jawaban Anda')).to_have_count(0)
            press('Tutup soal')
            h.get_by_placeholder('Kunci jawaban').fill('42')
            expect(h.locator('#finish')).to_have_count(0)
            press('Selesaikan penilaian')
            expect(a.locator('.pearl-own-score')).to_have_text('Skor Anda: 15')
            expect(b.locator('.pearl-own-score')).to_have_text('Skor Anda: -5')
        elif game == 'elimination-quiz':
            press('Eliminasi Beta')
        elif game == 'throwing-question':
            press('Alpha · Salah')
            press('Beta · Benar')
            expect(b.locator('.pearl-own-score')).to_have_text('Skor Anda: 10')
            winners = ['Beta']
        else:
            a.evaluate('disconnectRTDB()')
            press('Alpha · Benar')
            points = '100' if game == 'jeopardy' else '10'
            expect(projector.locator('.pearl-live-ranking li').first).to_contain_text(points)
            a.evaluate('reconnectRTDB()')
            expect(a.locator('.pearl-own-score')).to_have_text('Skor Anda: '+points)
        if game != 'elimination-quiz':
            h.reload()
            press('Soal berikutnya')
            expect(projector.locator('.pearl-live-display')).to_contain_text('Soal 2')
            if game == 'speed-quiz':
                expect(h.get_by_role('button', name='Buka soal', exact=True)).to_be_visible()
            if game == 'round-robin':
                press('Buka soal')
                press('Beta · Benar')
                expect(b.locator('.pearl-own-score')).to_have_text('Skor Anda: 10')
                winners.append('Beta')
            h.click('#finish')
            h.click('.confirm-ok')
        for page in [h,a,b,projector]:
            expect(page.locator('.podium')).to_be_visible()
            champions = page.locator('.pearl-champions')
            expect(champions).to_contain_text('Juara bersama' if len(winners)>1 else 'Juara')
            for name in winners:
                expect(champions).to_contain_text(name)
            if len(winners)==1:
                expect(champions).not_to_contain_text('Beta' if winners==['Alpha'] else 'Alpha')
        # Reload the popup first while its original opener can authorize its new identity.
        for page in [projector,a,h]:
            page.reload()
            expect(page.locator('.podium')).to_be_visible()
            expect(page.locator('#finish, #startbuzz')).to_have_count(0)
        for page in [a,b,h]:
            page.context.close()
        print('PASS', game)
    assert not errors, errors


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--game', action='append', choices=['buzzer', *GAMES])
    args = parser.parse_args()
    load_rules()
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(executable_path=which('chromium'))
        exercise(browser, args.game)
        browser.close()
        print('PASS RTDB SDK:', ', '.join(args.game or ['buzzer', *GAMES]))
