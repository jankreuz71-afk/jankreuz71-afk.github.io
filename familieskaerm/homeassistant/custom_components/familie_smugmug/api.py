"""Klient til SmugMug API v2.

Bygget efter https://api.smugmug.com/api/v2/doc: OAuth 1.0a (PLAINTEXT over https),
sideinddeling med start/count og udvidelser med _expand.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable
import json
import logging
import re
from typing import Any
from urllib.parse import urljoin

from aiohttp import ClientError, ClientSession, ClientTimeout
from yarl import URL

from . import const

_LOGGER = logging.getLogger(__name__)

_MAX_REDIRECTS = 3


class SmugMugError(Exception):
    """Generel fejl. Teksten må aldrig indeholde loginoplysninger."""


class SmugMugAuthError(SmugMugError):
    """SmugMug afviste loginoplysningerne."""


class SmugMugNotFound(SmugMugError):
    """Objektet findes ikke (længere), eller adressen er udløbet."""


def validate_oauth_header(value: Any) -> str:
    """Tjek at headeren kan genbruges til alle kald.

    Kun PLAINTEXT-signaturen er ens for alle adresser. En HMAC-SHA1-signatur gælder
    ét bestemt kald og kan derfor ikke genbruges fra secrets.yaml.
    """
    header = str(value).strip()
    if not header.lower().startswith("oauth ") or "\n" in header or "\r" in header:
        raise ValueError("oauth_header skal være én linje og begynde med 'OAuth '")
    fields = dict(re.findall(r'(oauth_\w+)\s*=\s*"?([^",\s]*)"?', header))
    if fields.get("oauth_signature_method", "").upper() != "PLAINTEXT":
        raise ValueError("oauth_header skal bruge oauth_signature_method PLAINTEXT")
    missing = [
        name
        for name in ("oauth_consumer_key", "oauth_token", "oauth_signature")
        if not fields.get(name)
    ]
    if missing:
        raise ValueError(f"oauth_header mangler {', '.join(missing)}")
    return header


def is_smugmug_url(url: str) -> bool:
    """Loginoplysninger må kun sendes til SmugMug, og kun krypteret."""
    try:
        parsed = URL(url)
    except ValueError:
        return False
    host = (parsed.host or "").lower()
    return parsed.scheme == "https" and (
        host == const.MEDIA_DOMAIN or host.endswith(f".{const.MEDIA_DOMAIN}")
    )


class SmugMugClient:
    """Læser fra SmugMug. Skriver eller sletter aldrig noget på kontoen."""

    def __init__(self, session: ClientSession, oauth_header: Callable[[], str]) -> None:
        self._session = session
        self._oauth_header = oauth_header

    async def _request(self, url: str, accept: str, limit: int, *, patient: bool = False,
                       login: bool = True) -> bytes:
        """GET med kontrol af vært ved hver omdirigering og pause ved kvote.

        patient: synkroniseringen må vente længe på kvoten, en skærm der viser billeder må ikke.
        """
        max_retries, max_wait = (4, 900) if patient else (2, 3)
        redirects = attempt = 0
        while True:
            if not is_smugmug_url(url):
                raise SmugMugError("Adressen ligger uden for SmugMug")
            wait = 2.0**attempt
            try:
                async with self._session.get(
                    URL(url, encoded=True),
                    # Ny header ved hvert forsøg: SmugMug afviser brugte nonce og tidsstempler
                    headers={"Accept": accept} | ({"Authorization": self._oauth_header()} if login else {}),
                    allow_redirects=False,
                    timeout=ClientTimeout(total=90, connect=15),
                ) as resp:
                    if resp.status in (301, 302, 303, 307, 308):
                        redirects += 1
                        target = resp.headers.get("Location")
                        if redirects > _MAX_REDIRECTS or not target:
                            raise SmugMugError("For mange omdirigeringer")
                        url = urljoin(url, target)
                        continue
                    if resp.status == 401:
                        raise SmugMugAuthError("SmugMug afviste login (401)")
                    if resp.status in (403, 404, 410):
                        raise SmugMugNotFound(f"SmugMug svarede {resp.status}")
                    if resp.status == 429 or resp.status >= 500:
                        failure = f"SmugMug svarede {resp.status}"
                        retry_after = resp.headers.get("Retry-After", "")
                        if retry_after.isdigit():
                            wait = min(int(retry_after), max_wait)
                    elif resp.status != 200:
                        raise SmugMugError(f"SmugMug svarede {resp.status}")
                    else:
                        body = bytearray()
                        async for chunk in resp.content.iter_chunked(65536):
                            body += chunk
                            if len(body) > limit:
                                raise SmugMugError("Svaret er for stort")
                        return bytes(body)
            except (ClientError, TimeoutError) as err:
                # Kun fejltypen: aiohttps fejl kan indeholde de sendte headere
                failure = f"Ingen forbindelse til SmugMug ({type(err).__name__})"
            attempt += 1
            if attempt >= max_retries:
                raise SmugMugError(failure)
            _LOGGER.debug("%s, prøver igen om %s s", failure, wait)
            await asyncio.sleep(wait)

    async def get_json(self, path: str, *, patient: bool = False, **params: Any) -> dict[str, Any]:
        """Hent et API-objekt. path begynder med /api/v2/."""
        url = str(URL(const.API_ORIGIN + path, encoded=True).update_query(params))
        body = await self._request(url, "application/json", 64 * 1024 * 1024, patient=patient)
        try:
            data = await asyncio.to_thread(json.loads, body)
        except ValueError as err:
            raise SmugMugError("SmugMug sendte et ugyldigt svar") from err
        if not isinstance(data, dict) or not isinstance(data.get("Response"), dict):
            raise SmugMugError("SmugMug sendte et uventet svar")
        return data

    async def pages(self, path: str, locator: str, **params: Any):
        """Gennemløb alle sider: giver (objekter, udvidelser) pr. side.

        start/count sættes selv på hver side i stedet for at følge NextPage,
        så _expand også gælder efter side 1.
        """
        start = 1
        while True:
            data = await self.get_json(path, patient=True, start=start, count=const.PAGE_SIZE, **params)
            response = data["Response"]
            items = response.get(locator) or []
            yield items, data.get("Expansions") or {}
            start += len(items)
            if not items or start > int((response.get("Pages") or {}).get("Total") or 0):
                return

    async def get_media(self, url: str) -> bytes:
        """Hent en billedfil."""
        # Billedserveren svarer 400, når et billede hentes med OAuth-header fra dens lager. Adresserne
        # fra API'et er nok i sig selv, og login prøves kun, hvis de bliver afvist.
        try:
            return await self._request(url, "image/*", const.MAX_IMAGE_BYTES, login=False)
        except (SmugMugAuthError, SmugMugNotFound):
            pass
        try:
            return await self._request(url, "image/*", const.MAX_IMAGE_BYTES)
        except SmugMugError as err:
            raise SmugMugNotFound(str(err)) from None  # adressen kan være udløbet


def pick_sizes(details: dict[str, Any] | None) -> dict[str, str]:
    """Vælg adresser til thumb og screen ud fra ImageSizeDetails."""
    found: list[tuple[int, str]] = []
    original: list[tuple[int, str]] = []
    for name, size in (details or {}).items():
        if not name.startswith("ImageSize") or not isinstance(size, dict):
            continue
        url = size.get("Url")
        if not url or str(size.get("Ext", "jpg")).lower() not in ("jpg", "jpeg", "png", "gif", "webp"):
            continue
        side = max(int(size.get("Width") or 0), int(size.get("Height") or 0))
        (original if name == "ImageSizeOriginal" else found).append((side, url))
    found = sorted(found or original)
    if not found:
        return {}
    return {
        kind: next((url for side, url in found if side >= want), found[-1][1])
        for kind, want in const.SIZES.items()
    }
