"""Run python tests/pwa.py. Serve a temporary Pages subpath without Firebase."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from shutil import copy, which
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, folder):
    site = Path(folder) / 'PakKom-PlayArena'
    for name in ('index.html', 'src/core/pwa.js', 'sw.js', 'manifest.json',
                 'assets/playarena.svg', 'assets/icon-192.png', 'assets/icon-512.png'):
        target = site / name
        target.parent.mkdir(parents=True, exist_ok=True)
        copy(ROOT / name, target)
    (site / 'app.js').write_text('document.title = "Online";')
    (site / 'style.css').touch()
    with ThreadingHTTPServer(('127.0.0.1', 0), lambda *args: Handler(*args, directory=folder)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}/PakKom-PlayArena/'
        context = browser.new_context()
        page = context.new_page()
        page.set_default_timeout(8000)
        page.goto(base)
        assert page.evaluate('(async()=> (await navigator.serviceWorker.ready).scope)()') == base
        page.evaluate("caches.open('other-app').then(()=>true)")
        page.reload()
        page.wait_for_function("!!navigator.serviceWorker.controller")
        assert page.evaluate("""async () => {
          const keys = await caches.keys();
          const cache = await caches.open(keys.find(k => k.startsWith('playarena:')));
          return (await cache.keys()).map(r=>r.url)
        }""") == [base + 'assets/playarena.svg']
        context.set_offline(True)
        target = base + '?room=ABC123'
        page.goto(target)
        expect(page.locator('h1')).to_have_text('Koneksi terputus')
        assert page.evaluate("document.querySelector('main img').naturalWidth > 0")
        context.set_offline(False)
        page.click('a')
        expect(page).to_have_title('Online')
        assert page.url == target

        worker = site / 'sw.js'
        worker.write_text(worker.read_text().replace('"v1"', '"v2"'))
        page.evaluate('(async()=>{await (await navigator.serviceWorker.ready).update()})()')
        page.wait_for_function('async()=>!!(await navigator.serviceWorker.ready).waiting')
        expect(page).to_have_title('Online')
        page.close()
        new = context.new_page()
        new.goto(base)
        new.wait_for_function("async()=> (await caches.keys()).some(k=>k.endsWith(':v2'))")
        new.wait_for_function("async()=> !(await caches.keys()).some(k=>k.endsWith(':v1'))")
        assert 'other-app' in new.evaluate('caches.keys()')
        context.close()
        server.shutdown()


if __name__ == '__main__':
    with TemporaryDirectory() as folder, sync_playwright() as runtime:
        browser = runtime.chromium.launch(executable_path=which('chromium'))
        exercise(browser, folder)
        browser.close()
        print('PASS Chromium PWA • scoped cache, offline retry, deferred update, cleanup')
