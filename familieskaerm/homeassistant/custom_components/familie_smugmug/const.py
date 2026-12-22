"""Konstanter for Familieskærm SmugMug."""

from typing import Final

DOMAIN: Final = "familie_smugmug"

CONF_OAUTH_HEADER: Final = "oauth_header"
CONF_NICKNAME: Final = "nickname"
CONF_CACHE_MB: Final = "cache_mb"
CONF_CACHE_DAYS: Final = "cache_days"
CONF_SCAN_MINUTES: Final = "scan_minutes"

API_ORIGIN: Final = "https://api.smugmug.com"
MEDIA_DOMAIN: Final = "smugmug.com"

# Ønsket længste side i pixels. "thumb" bruges i biblioteket, "screen" i fotorammen.
SIZES: Final = {"thumb": 600, "screen": 2048}

PAGE_SIZE: Final = 100
MAX_IMAGE_BYTES: Final = 40 * 1024 * 1024
MIN_FREE_DISK: Final = 1024 * 1024 * 1024

DEFAULT_SETTINGS: Final = {
    "interval": 15,
    "shuffle": True,
    "kenburns": True,
    "info": True,
    "saver": False,
    "source": "all",
    "albums": [],
}
SOURCES: Final = ("all", "albums", "favourites", "day")
