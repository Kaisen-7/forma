import logging
import os
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Dict, Optional

from app.services.downloader.ytdlp_service import get_ffmpeg_binary

logger = logging.getLogger(__name__)


class MediaEngine:
    """
    Handles Video and Audio transcoding via FFmpeg.
    """

    def __init__(self):
        self.ffmpeg_path = get_ffmpeg_binary()
        self.ffprobe_path = shutil.which("ffprobe")

    def _get_duration_seconds(self, input_file: Path) -> Optional[float]:
        """Use ffprobe to determine duration of input media."""
        if not self.ffprobe_path:
            return None

        cmd = [
            self.ffprobe_path,
            "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(input_file),
        ]
        try:
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=10)
            if res.returncode == 0 and res.stdout.strip():
                return float(res.stdout.strip())
        except Exception:
            pass
        return None

    def convert(
        self,
        input_file: Path,
        output_file: Path,
        target_format: str,
        options: Optional[Dict[str, Any]] = None,
        progress_callback: Optional[Callable[[int, str], None]] = None,
    ) -> Path:
        """
        Convert media file to target_format with live progress parsing.
        """
        if not self.ffmpeg_path:
            raise RuntimeError(
                "FFmpeg is not installed on the system path. "
                "Please run inside the Docker container or install ffmpeg."
            )

        opts = options or {}
        timeout_seconds = int(opts.get("timeout_seconds", 600))
        duration = self._get_duration_seconds(input_file) or 0.0

        target_ext = target_format.lower().lstrip(".")
        cmd = [self.ffmpeg_path, "-y", "-threads", "0", "-i", str(input_file)]

        # Determine codec flags based on target extension
        if target_ext == "mp4":
            cmd += ["-c:v", "libx264", "-preset", "fast", "-crf", "23", "-c:a", "aac", "-b:a", "192k"]
        elif target_ext == "webm":
            cmd += ["-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0", "-c:a", "libopus"]
        elif target_ext == "mkv":
            cmd += ["-c:v", "copy", "-c:a", "copy"]
        elif target_ext == "gif":
            cmd += ["-vf", "fps=12,scale=480:-1:flags=lanczos"]
        elif target_ext == "mp3":
            bitrate = str(opts.get("audio_bitrate", "320k"))
            cmd += ["-vn", "-c:a", "libmp3lame", "-b:a", bitrate]
        elif target_ext == "wav":
            cmd += ["-vn", "-c:a", "pcm_s16le"]
        elif target_ext == "flac":
            cmd += ["-vn", "-c:a", "flac"]
        elif target_ext == "ogg":
            cmd += ["-vn", "-c:a", "libvorbis", "-q:a", "5"]
        elif target_ext == "m4a":
            cmd += ["-vn", "-c:a", "aac", "-b:a", "256k"]
        elif target_ext == "aac":
            cmd += ["-vn", "-c:a", "aac", "-b:a", "192k"]
        else:
            # General fallback
            pass

        if progress_callback is None:
            cmd += [str(output_file)]
            logger.info(f"Running synchronous FFmpeg command (timeout={timeout_seconds}s): {' '.join(cmd)}")
            try:
                res = subprocess.run(
                    cmd,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                    timeout=timeout_seconds,
                )
            except subprocess.TimeoutExpired:
                raise RuntimeError(f"Media conversion timed out after {timeout_seconds}s.")
            if res.returncode != 0:
                raise RuntimeError(f"FFmpeg failed with exit code {res.returncode}: {res.stderr[:300]}")
            return output_file

        # Add progress pipe flag
        cmd += ["-progress", "pipe:1", str(output_file)]

        logger.info(f"Running FFmpeg command: {' '.join(cmd)}")

        progress_callback(5, f"Initializing FFmpeg transcoding to {target_ext.upper()}...")

        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            bufsize=1,
            universal_newlines=True,
        )

        out_time_re = re.compile(r"out_time_ms=(\d+)")

        try:
            if proc.stdout:
                for line in proc.stdout:
                    match = out_time_re.search(line)
                    if match and duration > 0:
                        out_ms = int(match.group(1))
                        current_sec = out_ms / 1_000_000.0
                        pct = int(min(98, max(5, (current_sec / duration) * 100)))
                        progress_callback(pct, f"Encoding stream: {pct}% ({current_sec:.1f}s / {duration:.1f}s)")

            stdout, stderr = proc.communicate(timeout=timeout_seconds)
            if proc.returncode != 0:
                raise RuntimeError(f"FFmpeg failed with exit code {proc.returncode}: {stderr[:300]}")

        except Exception as e:
            proc.kill()
            raise RuntimeError(f"Media conversion error: {str(e)}")

        progress_callback(100, "Media conversion complete.")

        return output_file


media_engine = MediaEngine()
