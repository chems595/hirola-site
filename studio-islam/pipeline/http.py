"""Petit client HTTP sans dépendance (urllib), avec reprises et messages d'erreur lisibles.

Les clés ne sont jamais écrites dans les journaux. Si une clé est enregistrée comme « secret réseau »
de l'environnement cloud, le proxy l'injecte lui-même : la variable d'environnement peut alors être
absente et une valeur factice est envoyée à sa place (elle est remplacée par le proxy).
"""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request

PLACEHOLDER = "injected-by-proxy"


def key(name: str) -> str:
    return os.environ.get(name) or PLACEHOLDER


def post(url: str, headers: dict, payload: dict, timeout: int = 300, retries: int = 3) -> bytes:
    body = json.dumps(payload).encode()
    last = None
    for attempt in range(retries):
        req = urllib.request.Request(url, data=body, method="POST",
                                     headers={"Content-Type": "application/json", **headers})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            detail = e.read()[:600].decode("utf-8", "replace")
            if e.code in (401, 403):
                raise RuntimeError(f"{url.split('/')[2]} : accès refusé ({e.code}). Clé absente ou invalide. {detail}")
            if e.code in (429, 500, 502, 503, 504) and attempt < retries - 1:
                time.sleep(5 * (attempt + 1))
                last = e
                continue
            raise RuntimeError(f"{url.split('/')[2]} : erreur {e.code} : {detail}")
        except urllib.error.URLError as e:
            last = e
            if attempt < retries - 1:
                time.sleep(3)
                continue
            raise RuntimeError(f"{url.split('/')[2]} injoignable : {e.reason} (hôte autorisé par le réseau ?)")
    raise RuntimeError(str(last))
