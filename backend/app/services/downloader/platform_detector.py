import json
import logging
import re
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

logger = logging.getLogger(__name__)

PLATFORMS_FILE = Path(__file__).resolve().parent.parent.parent / "core" / "downloader_platforms.json"


class PlatformDetector:
    """
    Regex and domain-based platform detector and engine router
    for the multi-platform downloader engine.
    """

    def __init__(self, data_path: Path = PLATFORMS_FILE):
        self.categories: List[Dict[str, Any]] = []
        self.platforms: List[Dict[str, Any]] = []
        self.compiled_rules: List[Dict[str, Any]] = []
        self._load_catalog(data_path)

    def _load_catalog(self, path: Path):
        if not path.exists():
            logger.warning(f"Downloader platforms file not found at {path}")
            return

        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)

            self.categories = data.get("categories", [])
            for cat in self.categories:
                cat_id = cat.get("id")
                cat_label = cat.get("label")
                for plat in cat.get("platforms", []):
                    entry = {**plat, "category_id": cat_id, "category_label": cat_label}
                    self.platforms.append(entry)

                    # Compile regex
                    raw_regex = plat.get("url_regex")
                    compiled = None
                    if raw_regex:
                        try:
                            compiled = re.compile(raw_regex, re.IGNORECASE)
                        except re.error as e:
                            logger.error(f"Failed to compile regex for platform {plat.get('id')}: {e}")

                    self.compiled_rules.append({
                        "platform": entry,
                        "compiled_regex": compiled,
                        "domains": [d.lower() for d in plat.get("domains", [])],
                    })
        except Exception as e:
            logger.error(f"Error loading downloader platforms catalog: {e}")

    def detect(self, url: str) -> Optional[Dict[str, Any]]:
        """
        Detect platform details, recommended engine, and supported formats from URL.
        """
        if not url or not isinstance(url, str):
            return None

        clean_url = url.strip()
        # Add scheme if missing for regex / parsing
        parsed_url = clean_url if clean_url.startswith(("http://", "https://")) else f"https://{clean_url}"

        # 1. Primary pass: Regex pattern matching
        for rule in self.compiled_rules:
            pattern = rule["compiled_regex"]
            if pattern and (pattern.match(clean_url) or pattern.match(parsed_url)):
                plat = rule["platform"].copy()
                plat["default_mode"] = self._compute_default_mode(plat)
                return plat

        # 2. Secondary fallback pass: Domain matching
        try:
            domain = urlparse(parsed_url).netloc.lower()
            if domain:
                for rule in self.compiled_rules:
                    for d in rule["domains"]:
                        if domain == d or domain.endswith("." + d):
                            plat = rule["platform"].copy()
                            plat["default_mode"] = self._compute_default_mode(plat)
                            return plat
        except Exception:
            pass

        return None

    def _compute_default_mode(self, platform_data: Dict[str, Any]) -> str:
        """
        Determine default download mode ('video_mp4', 'audio_mp3', or 'photo')
        based on platform category and supported outputs.
        """
        cat_id = platform_data.get("category_id")
        outputs = platform_data.get("supported_outputs", [])

        if cat_id == "music_audio" or (outputs and "mp3" in outputs and "mp4" not in outputs):
            return "audio_mp3"

        if platform_data.get("id") in {"pinterest", "flickr", "deviantart", "imgur", "pixiv", "artstation"}:
            return "photo"

        return "video_mp4"

    def get_all_categories(self) -> List[Dict[str, Any]]:
        return self.categories

    def get_all_platforms(self) -> List[Dict[str, Any]]:
        return self.platforms


# Singleton detector instance
platform_detector = PlatformDetector()
