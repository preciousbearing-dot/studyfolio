"""Getting past the start of the app in a test: the splash, then (on a first run) the welcome tour.
Usage: from sfenter import enter, until; enter(pg)"""
import time


def until(pg, js, timeout=15000):
    """Polls a JavaScript expression until it is true. (The app's content policy forbids page.wait_for_function.)"""
    end = time.monotonic() + timeout / 1000
    while True:
        try:
            if pg.evaluate(js):
                return
        except Exception:
            pass  # the page may be reloading
        if time.monotonic() > end:
            raise TimeoutError(f'still false after {timeout} ms: {js}')
        pg.wait_for_timeout(50)


def enter(pg, timeout=15000, guide=False):
    """Waits for the splash to finish, skips the welcome tour if it shows, and waits for the library."""
    until(pg, "!!window.SHELL && SHELL.phase() !== 'splash'", timeout)
    if pg.evaluate("SHELL.phase()") == 'tour':
        pg.click('#shell .sh-skip')
    until(pg, "SHELL.phase() === 'app' && !document.querySelector('#shell .sh-splash')", timeout)
    if not guide:
        pg.evaluate("DATA.guide && (DATA.guide = 2)")  # the guided tour of the first notebook has a suite of its own (test_guide.py)
