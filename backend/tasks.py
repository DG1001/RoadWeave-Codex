from concurrent.futures import ThreadPoolExecutor
from typing import Callable, Any

_executor: ThreadPoolExecutor | None = None
_app = None


def init_app(app):
    global _executor, _app
    _app = app
    if _executor is None:
        # Lightweight background worker pool
        _executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="tasks")


def submit(func: Callable[..., Any], *args, **kwargs):
    if _executor is None or _app is None:
        # Fallback: run inline if not initialized (tests)
        return func(*args, **kwargs)

    def run():
        from flask import current_app
        try:
            with _app.app_context():
                func(*args, **kwargs)
        except Exception as exc:
            _app.logger.exception("Task failed: %s", exc)

    _executor.submit(run)

