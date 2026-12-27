"""
Fallback structlog compatibility module for PRALAY.
Wraps Python's standard logging library with structured keyword-argument formatting.
"""
import logging
import sys

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)]
)

class BoundLogger:
    def __init__(self, logger: logging.Logger, context: dict = None):
        self._logger = logger
        self._context = context or {}

    def bind(self, **kwargs):
        new_ctx = {**self._context, **kwargs}
        return BoundLogger(self._logger, new_ctx)

    def _fmt(self, event: str, **kwargs) -> str:
        all_kwargs = {**self._context, **kwargs}
        if all_kwargs:
            extra = " ".join(f"{k}={v!r}" for k, v in all_kwargs.items())
            return f"{event} | {extra}"
        return str(event)

    def info(self, event: str, *args, **kwargs):
        self._logger.info(self._fmt(event, **kwargs))

    def warning(self, event: str, *args, **kwargs):
        self._logger.warning(self._fmt(event, **kwargs))

    def error(self, event: str, *args, **kwargs):
        self._logger.error(self._fmt(event, **kwargs))

    def debug(self, event: str, *args, **kwargs):
        self._logger.debug(self._fmt(event, **kwargs))

    def critical(self, event: str, *args, **kwargs):
        self._logger.critical(self._fmt(event, **kwargs))

    def exception(self, event: str, *args, **kwargs):
        self._logger.exception(self._fmt(event, **kwargs))


def get_logger(name: str = "pralay") -> BoundLogger:
    return BoundLogger(logging.getLogger(name))
