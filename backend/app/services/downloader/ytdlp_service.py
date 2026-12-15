import logging
import os
import re
import shutil
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional
import yt_dlp

from app.core.config import settings

logger = logging.getLogger(__name__)

# YouTube client sets tried in order when YouTube answers with a bot
# check ("Sign in to confirm you're not a bot") from a datacenter IP.
# Different Innertube clients are challenged at different rates.
YOUTUBE_CLIENT_FALLBACKS = [
    ["android_vr"],
    ["android_vr", "tv", "mweb", "web"],
    ["tv", "mweb", "web"],
    ["tv_embedded", "web_embedded"],
    ["ios", "mweb"],
    ["web_safari", "web"],
]


def _is_youtube_url(url: str) -> bool:
    return any(h in url for h in ("youtube.com", "youtu.be", "music.youtube.com"))


def _is_bot_check(error: Exception) -> bool:
    msg = str(error).lower()
    return "not a bot" in msg or "sign in to confirm" in msg


def _is_retryable_client_error(error: Exception) -> bool:
    """Errors another Innertube client may not hit: bot check, or a
    client that returns no downloadable formats (PO-token gated)."""
    msg = str(error).lower()
    return (
        _is_bot_check(error)
        or "requested format is not available" in msg
        or "no video formats found" in msg
        or "only images are available" in msg
    )


def friendly_media_error(error: Exception) -> str:
    """Short user-facing message; raw yt-dlp errors are unreadable."""
    if _is_bot_check(error):
        return (
            "YouTube memblokir permintaan dari server ini (cek bot). "
            "Coba lagi beberapa saat, gunakan platform lain, atau pasang "
            "cookies YouTube di server (YTDLP_COOKIES_B64)."
        )
    msg = str(error)
    if "requested format is not available" in msg.lower():
        return "YouTube tidak memberikan format unduhan untuk video ini dari server (gerbang PO token). Coba lagi nanti atau gunakan platform lain."
    if "private video" in msg.lower():
        return "Video ini privat dan tidak bisa diakses."
    if "video unavailable" in msg.lower() or "removed" in msg.lower():
        return "Video tidak tersedia atau sudah dihapus."
    if "age" in msg.lower() and "confirm" in msg.lower():
        return "Video ini dibatasi umur dan butuh login YouTube."
    return msg[:300]


def get_ffmpeg_binary() -> Optional[str]:
    """
    Locate ffmpeg executable from PATH, or fallback to imageio_ffmpeg bundled binary.
    """
    sys_ffmpeg = shutil.which("ffmpeg")
    if sys_ffmpeg:
        return sys_ffmpeg
    try:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
        if exe and os.path.exists(exe):
            return exe
    except (ImportError, Exception):
        pass
    return None


def get_aria2c_binary() -> Optional[str]:
    """
    Locate aria2c multi-connection downloader executable from PATH if available.
    """
    return shutil.which("aria2c")


_POT_CACHE: Dict[str, Any] = {"token": None, "visitor_data": None, "expires_at": 0.0}


def _fetch_po_token(pot_base: str):
    """Fetch a PO token + visitor data from the frontend minter.

    The bgutil plugin only supplies tokens to web-family clients, but
    android_vr is the client that opens full formats with a token, so
    the backend injects one manually for that client.
    """
    import time
    if _POT_CACHE["token"] and time.time() < _POT_CACHE["expires_at"]:
        return _POT_CACHE["token"], _POT_CACHE["visitor_data"]
    try:
        import json as _json
        import urllib.request
        req = urllib.request.Request(
            f"{pot_base}/get_pot",
            data=b"{}",
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = _json.loads(resp.read().decode())
        token, visitor = data.get("poToken"), data.get("visitorData")
        if token and visitor:
            _POT_CACHE.update(
                token=token, visitor_data=visitor,
                expires_at=time.time() + 3600,
            )
            logger.info("Fetched PO token from frontend minter")
            return token, visitor
    except Exception as e:
        logger.warning(f"Could not fetch PO token: {e}")
    return None, None


def _pot_base_url() -> Optional[str]:
    secret = os.getenv("YTDLP_COOKIES") or os.getenv("YTDLP_COOKIES_B64")
    pot_base = os.getenv("POT_PROVIDER_URL")
    if not pot_base and secret:
        import hashlib
        key = hashlib.sha256(secret.encode()).hexdigest()[:32]
        pot_base = f"https://forma-xi-lemon.vercel.app/pot-provider/{key}"
    return pot_base


def _yt_frontend_base() -> Optional[str]:
    pot_base = _pot_base_url()
    if not pot_base:
        return None
    return pot_base.replace("/pot-provider/", "/yt/")


def _yt_frontend_probe(url: str) -> Optional[Dict[str, Any]]:
    base = _yt_frontend_base()
    if not base:
        return None
    try:
        import json as _json
        import urllib.request
        req = urllib.request.Request(
            f"{base}/probe",
            data=_json.dumps({"url": url}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = _json.loads(resp.read().decode())
        if data.get("formats"):
            return data
        logger.warning(f"Frontend YouTube probe returned no formats: status={data.get('playability_status')} reason={data.get('playability_reason')}")
    except Exception as e:
        logger.warning(f"Frontend YouTube probe failed: {e}")
    return None


def _yt_frontend_download(url: str, itag: int, dest: Path) -> bool:
    base = _yt_frontend_base()
    if not base:
        return False
    try:
        import json as _json
        import urllib.request
        req = urllib.request.Request(
            f"{base}/download",
            data=_json.dumps({"url": url, "itag": itag}).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=280) as resp, open(dest, "wb") as fh:
            while True:
                chunk = resp.read(1024 * 256)
                if not chunk:
                    break
                fh.write(chunk)
        return dest.exists() and dest.stat().st_size > 0
    except Exception as e:
        logger.warning(f"Frontend YouTube download itag={itag} failed: {e}")
        dest.unlink(missing_ok=True)
        return False


class YtDlpService:
    """
    Wrapper for yt-dlp to inspect and download video and audio media safely.
    Includes maximum bandwidth acceleration, parallel chunking, and multi-platform bypasses.
    """

    def __init__(self):
        self.proxy = settings.YTDLP_PROXY_URL
        self.cookies_file = settings.YTDLP_COOKIES_FILE
        # Serverless-friendly cookies: YTDLP_COOKIES_B64 holds a base64
        # Netscape cookies.txt exported from a logged-in browser.
        cookies_b64 = os.getenv("YTDLP_COOKIES_B64")
        cookies_raw = os.getenv("YTDLP_COOKIES")
        if (cookies_b64 or cookies_raw) and not self.cookies_file:
            try:
                import base64, tempfile
                raw = base64.b64decode(cookies_b64) if cookies_b64 else cookies_raw.encode()
                fd, path = tempfile.mkstemp(prefix="yt-cookies-", suffix=".txt")
                with os.fdopen(fd, "wb") as fh:
                    fh.write(raw)
                self.cookies_file = path
                logger.info("YouTube cookies loaded from environment")
            except Exception as e:
                logger.warning(f"Could not load cookies from environment: {e}")

    def _get_base_opts(self) -> Dict[str, Any]:
        ffmpeg_bin = get_ffmpeg_binary()
        opts: Dict[str, Any] = {
            "quiet": True,
            "no_warnings": True,
            "extract_flat": False,
            "nocheckcertificate": False,
            "geo_bypass": True,
            "socket_timeout": 15,
            # Network & Speed optimizations:
            "buffersize": 1024 * 1024,  # 1MB buffer to prevent disk/pipe bottleneck
            "http_chunk_size": 10485760,  # 10MB chunking bypasses YouTube & CDN bandwidth throttling
            "concurrent_fragment_downloads": 8,  # Download 8 DASH/HLS segments concurrently
            "retries": 10,
            "fragment_retries": 10,
            "skip_unavailable_fragments": True,
            # Extractor client speed optimization (Android/iOS clients bypass SABR web throttling)
            # NOTE: do not add player_skip webpage/configs here; with
            # yt-dlp 2026.12 it crashes extraction with
            # "cannot access local variable 'new_player_ytcfg'"
            # (verified live on Vercel 2026-12-12, probe + download).
            "extractor_args": {
                "youtube": {
                    "player_client": ["tv", "mweb", "web"],
                }
            },
        }

        if ffmpeg_bin:
            opts["ffmpeg_location"] = ffmpeg_bin

        # Use aria2c for parallel connections if present
        aria2c_bin = get_aria2c_binary()
        if aria2c_bin:
            opts["external_downloader"] = {"default": "aria2c"}
            opts["external_downloader_args"] = {
                "default": [
                    "-x16",
                    "-s16",
                    "-j16",
                    "-k1M",
                    "--file-allocation=none",
                    "--min-split-size=1M",
                ]
            }

        if self.proxy:
            opts["proxy"] = self.proxy
        if self.cookies_file and os.path.exists(self.cookies_file):
            opts["cookiefile"] = self.cookies_file

        # PO-token provider (frontend Node service) unlocks YouTube
        # formats gated for datacenter IPs. The path key is derived
        # from the cookies env var shared by both Vercel services.
        pot_base = _pot_base_url()
        if pot_base:
            opts["extractor_args"]["youtubepot-bgutilhttp"] = {
                "base_url": [pot_base]
            }
            token, visitor = _fetch_po_token(pot_base)
            if token and visitor:
                opts["extractor_args"]["youtube"]["visitor_data"] = [visitor]
                opts["extractor_args"]["youtube"]["po_token"] = [
                    f"android_vr.gvs+{token}"
                ]
        return opts

    def _opts_with_clients(self, opts: Dict[str, Any], clients) -> Dict[str, Any]:
        import copy
        cloned = copy.deepcopy({k: v for k, v in opts.items() if k != "progress_hooks"})
        if "progress_hooks" in opts:
            cloned["progress_hooks"] = opts["progress_hooks"]
        extractor_args = dict(cloned.get("extractor_args") or {})
        youtube_args = dict(extractor_args.get("youtube") or {})
        youtube_args["player_client"] = clients
        extractor_args["youtube"] = youtube_args
        cloned["extractor_args"] = extractor_args
        return cloned

    def probe_url(self, url: str) -> Dict[str, Any]:
        """
        Probe URL metadata without downloading the full payload.
        """
        if _is_youtube_url(url):
            yt = _yt_frontend_probe(url)
            if yt:
                heights = sorted(
                    {f["height"] for f in yt["formats"] if f.get("height")},
                    reverse=True,
                )
                label = {
                    2160: "4K (2160p)", 1440: "1440p QHD", 1080: "1080p FHD",
                    720: "720p HD", 480: "480p", 360: "360p",
                }
                qualities = [label[h] for h in heights if h in label]
                return {
                    "platform": "youtube",
                    "media_type": "video",
                    "title": yt.get("title") or "Unknown Title",
                    "uploader": yt.get("uploader") or "Unknown Creator",
                    "duration_seconds": yt.get("duration_seconds"),
                    "thumbnail_url": yt.get("thumbnail_url"),
                    "available_qualities": qualities or ["Best Available"],
                    "item_count": 1,
                }
        opts = self._get_base_opts()
        opts["skip_download"] = True
        # Keep probe lightweight
        opts.pop("external_downloader", None)
        opts.pop("external_downloader_args", None)

        attempts = YOUTUBE_CLIENT_FALLBACKS if _is_youtube_url(url) else [None]
        info = None
        last_error = None
        for clients in attempts:
            attempt_opts = self._opts_with_clients(opts, clients) if clients else opts
            if clients == ["android_vr"]:
                attempt_opts.pop("cookiefile", None)
            try:
                with yt_dlp.YoutubeDL(attempt_opts) as ydl:
                    info = ydl.extract_info(url, download=False)
                break
            except Exception as e:
                last_error = e
                logger.warning(f"yt-dlp probe attempt clients={clients} failed: {e}")
                if not _is_retryable_client_error(e):
                    break
        if info is None and last_error is not None and "format" in str(last_error).lower():
            # Metadata is still useful even if every client gates formats.
            try:
                meta_opts = dict(opts)
                meta_opts["ignore_no_formats_error"] = True
                with yt_dlp.YoutubeDL(meta_opts) as ydl:
                    info = ydl.extract_info(url, download=False)
            except Exception:
                pass
        if info is None:
            logger.error(f"yt-dlp probe failed for URL {url}: {last_error}")
            raise ValueError(friendly_media_error(last_error))

        if not info:
            raise ValueError("No metadata returned by extractor.")

        # In case of playlist/entries, take the first entry or primary item
        if "entries" in info and info["entries"]:
            first_entry = next((e for e in info["entries"] if e), None)
            if first_entry:
                item_count = len(list(info["entries"]))
                info = first_entry
                info["item_count"] = item_count
            else:
                info["item_count"] = 1
        else:
            info["item_count"] = 1

        title = info.get("title", "Unknown Title")
        uploader = (
            info.get("uploader")
            or info.get("channel")
            or info.get("creator")
            or info.get("artist")
            or "Unknown Creator"
        )
        duration = info.get("duration")
        thumbnail = info.get("thumbnail")
        extractor = info.get("extractor", "").lower()
        extractor_key = info.get("extractor_key", "").lower()
        platform = extractor_key or extractor or "web"

        # Determine media type and available qualities
        formats = info.get("formats", [])
        qualities: List[str] = []

        has_video = any(f.get("vcodec") != "none" for f in formats) if formats else True
        media_type = "video" if has_video else "audio"

        heights = set()
        for f in formats:
            h = f.get("height")
            if h and isinstance(h, int) and h >= 144:
                heights.add(h)

        if heights:
            for h in sorted(heights, reverse=True):
                if h >= 2160:
                    qualities.append("4K (2160p)")
                elif h >= 1440:
                    qualities.append("1440p QHD")
                elif h >= 1080:
                    qualities.append("1080p FHD")
                elif h >= 720:
                    qualities.append("720p HD")
                elif h >= 480:
                    qualities.append("480p")
                elif h >= 360:
                    qualities.append("360p")
        else:
            qualities = ["Best Available", "1080p", "720p", "audio_only"]

        # Deduplicate preserving order
        dedup_qualities = list(dict.fromkeys(qualities))

        return {
            "platform": platform,
            "media_type": media_type,
            "title": title,
            "uploader": uploader,
            "duration_seconds": int(duration) if duration else None,
            "thumbnail_url": thumbnail,
            "available_qualities": dedup_qualities,
            "item_count": info.get("item_count", 1),
        }

    def _download_youtube_frontend(
        self, url, output_dir, mode, quality, audio_bitrate,
        progress_callback, max_filesize_bytes,
    ) -> Optional[Path]:
        yt = _yt_frontend_probe(url)
        if not yt:
            return None
        formats = yt["formats"]
        title = re.sub(r"[^A-Za-z0-9 _.-]+", "", yt.get("title") or "youtube")[:50].strip() or "youtube"
        ffmpeg_bin = get_ffmpeg_binary()
        audios = [f for f in formats if f["has_audio"] and not f["has_video"]]
        # Prefer m4a (mp4a) for clean merging/conversion.
        audios.sort(key=lambda f: ("mp4a" in f["mime_type"], f.get("bitrate") or 0), reverse=True)
        if not audios:
            return None
        audio = audios[0]

        def run_ffmpeg(args):
            import subprocess
            proc = subprocess.run(
                [ffmpeg_bin, "-y", *args],
                capture_output=True, text=True, timeout=240,
            )
            if proc.returncode != 0:
                logger.warning(f"ffmpeg failed: {proc.stderr[-500:]}")
                return False
            return True

        if progress_callback:
            progress_callback(10, "Downloading from YouTube...")

        if mode == "audio_mp3":
            src = output_dir / "audio_src"
            if not _yt_frontend_download(url, audio["itag"], src):
                return None
            out = output_dir / f"result_{title}.mp3"
            if ffmpeg_bin and run_ffmpeg([
                "-i", str(src), "-vn", "-codec:a", "libmp3lame",
                "-b:a", audio_bitrate, str(out),
            ]):
                src.unlink(missing_ok=True)
                return out
            src.unlink(missing_ok=True)
            return None

        match = re.search(r"\d+", quality or "")
        target_height = int(match.group()) if match else 1080
        videos = [
            f for f in formats
            if f["has_video"] and not f["has_audio"]
            and (f.get("height") or 0) <= target_height
        ]
        # Prefer avc1 mp4 for compatibility, then highest height/bitrate.
        videos.sort(
            key=lambda f: ("avc1" in f["mime_type"], f.get("height") or 0, f.get("bitrate") or 0),
            reverse=True,
        )
        if not videos:
            return None
        video = videos[0]
        total = (video.get("content_length") or 0) + (audio.get("content_length") or 0)
        if max_filesize_bytes and total > max_filesize_bytes:
            raise ValueError("File exceeds the maximum download size for this mode.")
        vsrc = output_dir / "video_src"
        asrc = output_dir / "audio_src"
        if not _yt_frontend_download(url, video["itag"], vsrc):
            return None
        if progress_callback:
            progress_callback(60, "Downloading audio track...")
        if not _yt_frontend_download(url, audio["itag"], asrc):
            vsrc.unlink(missing_ok=True)
            return None
        out = output_dir / f"result_{title}.mp4"
        if ffmpeg_bin and run_ffmpeg([
            "-i", str(vsrc), "-i", str(asrc),
            "-c:v", "copy", "-c:a", "aac", "-movflags", "+faststart", str(out),
        ]):
            vsrc.unlink(missing_ok=True)
            asrc.unlink(missing_ok=True)
            if progress_callback:
                progress_callback(100, "Done")
            return out
        vsrc.unlink(missing_ok=True)
        asrc.unlink(missing_ok=True)
        return None

    def download_media(
        self,
        url: str,
        output_dir: Path,
        mode: str = "video_mp4",
        quality: str = "1080p",
        audio_bitrate: str = "320k",
        progress_callback: Optional[Callable[[int, str], None]] = None,
        max_filesize_bytes: Optional[int] = None,
    ) -> Path:
        """
        Download media with progress tracking and safe format conversion.
        """
        if _is_youtube_url(url):
            result = self._download_youtube_frontend(
                url, output_dir, mode, quality, audio_bitrate,
                progress_callback, max_filesize_bytes,
            )
            if result is not None:
                return result
            logger.warning("Frontend YouTube download failed; falling back to yt-dlp")
        output_template = str(output_dir / "result_%(title).50s.%(ext)s")
        opts = self._get_base_opts()
        opts["outtmpl"] = output_template
        if max_filesize_bytes is not None:
            opts["max_filesize"] = max_filesize_bytes

        def ydl_hook(d: Dict[str, Any]):
            status = d.get("status")
            if status == "downloading":
                total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                downloaded = d.get("downloaded_bytes", 0)
                if total > 0:
                    pct = int(min(99, (downloaded / total) * 100))
                else:
                    # Parse percent str fallback
                    p_str = d.get("_percent_str", "0%").strip("%")
                    try:
                        pct = int(float(p_str))
                    except ValueError:
                        pct = 50

                speed = d.get("_speed_str", "")
                eta = d.get("_eta_str", "")
                msg = f"Downloading: {pct}%"
                if speed:
                    msg += f" • {speed}"
                if eta:
                    msg += f" • ETA {eta}"

                if progress_callback:
                    progress_callback(pct, msg)

            elif status == "finished":
                if progress_callback:
                    progress_callback(95, "Processing & remuxing stream...")

        opts["progress_hooks"] = [ydl_hook]

        # Extract numeric height from quality parameter (e.g. '1080p' -> 1080)
        target_height = 1080
        match = re.search(r"\d+", quality or "")
        if match:
            target_height = int(match.group())

        ffmpeg_bin = get_ffmpeg_binary()

        if mode == "audio_mp3":
            opts["format"] = "bestaudio[ext=m4a]/bestaudio[ext=mp3]/bestaudio/best"
            if ffmpeg_bin:
                opts["postprocessors"] = [
                    {
                        "key": "FFmpegExtractAudio",
                        "preferredcodec": "mp3",
                        "preferredquality": audio_bitrate.replace("k", ""),
                    }
                ]
                opts["postprocessor_args"] = {
                    "ffmpeg": ["-threads", "0"],
                }
        else:
            # Video MP4 (H.264 + AAC compatibility)
            if ffmpeg_bin:
                opts["format"] = (
                    f"bestvideo[height<={target_height}][ext=mp4]+bestaudio[ext=m4a]/"
                    f"bestvideo[height<={target_height}]+bestaudio/"
                    f"best[height<={target_height}][ext=mp4]/"
                    f"best[height<={target_height}]/best"
                )
                opts["merge_output_format"] = "mp4"
                opts["postprocessors"] = [
                    {
                        "key": "FFmpegVideoRemuxer",
                        "preferedformat": "mp4",
                    }
                ]
                opts["postprocessor_args"] = {
                    "ffmpeg": ["-threads", "0"],
                }
            else:
                # Fallback: single pre-muxed stream if FFmpeg is not found
                opts["format"] = (
                    f"best[height<={target_height}][ext=mp4]/"
                    f"best[height<={target_height}]/"
                    f"best[ext=mp4]/best"
                )

        attempts = YOUTUBE_CLIENT_FALLBACKS if _is_youtube_url(url) else [None]
        last_error = None
        for clients in attempts:
            attempt_opts = self._opts_with_clients(opts, clients) if clients else opts
            if clients == ["android_vr"]:
                attempt_opts.pop("cookiefile", None)
            try:
                with yt_dlp.YoutubeDL(attempt_opts) as ydl:
                    ydl.download([url])
                last_error = None
                break
            except Exception as e:
                last_error = e
                logger.warning(f"yt-dlp download attempt clients={clients} failed: {e}")
                for partial in output_dir.iterdir():
                    if partial.is_file():
                        partial.unlink(missing_ok=True)
                if not _is_retryable_client_error(e):
                    break
        if last_error is not None:
            raise ValueError(friendly_media_error(last_error))

        # Find output file
        candidates = [
            f for f in output_dir.iterdir()
            if f.is_file() and not f.name.endswith(".part") and not f.name.endswith(".ytdl")
        ]
        if not candidates:
            raise FileNotFoundError("Downloader completed but output file was not found.")

        # Return latest modified file
        candidates.sort(key=lambda x: x.stat().st_mtime, reverse=True)
        return candidates[0]


    def search_youtube(self, query: str, limit: int = 10) -> List[Dict[str, Any]]:
        """
        Perform fast flat search on YouTube using yt-dlp's ytsearch extractor.
        """
        opts = self._get_base_opts()
        opts["extract_flat"] = True
        opts["skip_download"] = True
        opts.pop("external_downloader", None)
        opts.pop("external_downloader_args", None)

        clean_limit = max(1, min(limit, 25))
        search_query = f"ytsearch{clean_limit}:{query.strip()}"

        with yt_dlp.YoutubeDL(opts) as ydl:
            try:
                info = ydl.extract_info(search_query, download=False)
            except Exception as e:
                logger.error(f"YouTube search failed for query '{query}': {e}")
                raise ValueError(f"Failed to search YouTube: {str(e)}")

        if not info or "entries" not in info:
            return []

        results = []
        for entry in info.get("entries", []):
            if not entry:
                continue
            video_id = entry.get("id") or ""
            title = entry.get("title", "Untitled")
            uploader = entry.get("uploader") or entry.get("channel") or "Unknown"
            duration = entry.get("duration")
            url = entry.get("url") or f"https://www.youtube.com/watch?v={video_id}"

            # Extract thumbnail
            thumbnail = entry.get("thumbnail")
            if not thumbnail and entry.get("thumbnails"):
                thumbnail = entry["thumbnails"][-1].get("url")
            if not thumbnail and video_id:
                thumbnail = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"

            results.append({
                "id": video_id,
                "title": title,
                "uploader": uploader,
                "duration_seconds": duration,
                "thumbnail_url": thumbnail,
                "url": url,
                "view_count": entry.get("view_count"),
            })

        return results


ytdlp_service = YtDlpService()
