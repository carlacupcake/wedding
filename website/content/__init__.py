"""Loads the copy for each language from content/<lang>.py."""
import importlib
import warnings

LANGUAGES = ("en", "es")


def load(lang):
    """Return the copy for `lang` as a dict (keys lowercased, e.g. t["venue"]["heading"]).

    Until content/es.py exists, /es/ falls back to the English copy (with a warning)
    so the Español button never leads to a 404.
    """
    try:
        module = importlib.import_module(f"content.{lang}")
    except ModuleNotFoundError:
        warnings.warn(f"content/{lang}.py not found; using English copy for /{lang}/")
        module = importlib.import_module("content.en")
    return {name.lower(): getattr(module, name) for name in dir(module) if name.isupper()}
