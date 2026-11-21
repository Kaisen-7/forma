import pytest
from app.services.downloader.platform_detector import platform_detector


def test_platform_detector_catalog_loaded():
    categories = platform_detector.get_all_categories()
    platforms = platform_detector.get_all_platforms()

    assert len(categories) >= 5
    assert len(platforms) >= 28


@pytest.mark.parametrize(
    "url,expected_id,expected_name,expected_engine",
    [
        ("https://www.tiktok.com/@creator/video/7123456789012345678", "tiktok", "TikTok", "yt-dlp"),
        ("https://vt.tiktok.com/ZS1234567/", "tiktok", "TikTok", "yt-dlp"),
        ("https://www.instagram.com/reel/C3abc123xyz/", "instagram", "Instagram", "yt-dlp / gallery-dl"),
        ("https://instagram.com/p/C3abc123xyz/", "instagram", "Instagram", "yt-dlp / gallery-dl"),
        ("https://www.youtube.com/watch?v=dQw4w9WgXcQ", "youtube", "YouTube", "yt-dlp"),
        ("https://youtu.be/dQw4w9WgXcQ", "youtube", "YouTube", "yt-dlp"),
        ("https://youtube.com/shorts/abcdefghijk", "youtube", "YouTube", "yt-dlp"),
        ("https://x.com/username/status/1234567890123456789", "x_twitter", "X / Twitter", "yt-dlp / gallery-dl"),
        ("https://twitter.com/user/status/9876543210987654321", "x_twitter", "X / Twitter", "yt-dlp / gallery-dl"),
        ("https://threads.net/@user/post/DA123456789", "threads", "Threads", "yt-dlp / gallery-dl"),
        ("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT", "spotify", "Spotify", "spotDL / yt-dlp (metadata match)"),
        ("https://soundcloud.com/artist/song-title", "soundcloud", "SoundCloud", "yt-dlp"),
        ("https://pin.it/7xYz123", "pinterest", "Pinterest", "yt-dlp / gallery-dl"),
        ("https://id.pinterest.com/pin/123456789012345678/", "pinterest", "Pinterest", "yt-dlp / gallery-dl"),
        ("https://www.bilibili.com/video/BV1xx411c7mD", "bilibili", "Bilibili / Bstation", "yt-dlp"),
        ("https://b23.tv/abc1234", "bilibili", "Bilibili / Bstation", "yt-dlp"),
        ("https://www.douyin.com/video/7123456789012345678", "douyin", "Douyin", "yt-dlp"),
        ("https://v.douyin.com/iJabcdef/", "douyin", "Douyin", "yt-dlp"),
    ],
)
def test_detect_url_accuracy(url, expected_id, expected_name, expected_engine):
    result = platform_detector.detect(url)
    assert result is not None
    assert result["id"] == expected_id
    assert result["name"] == expected_name
    assert result["recommended_engine"] == expected_engine


def test_default_mode_computation():
    # Music platform defaults to audio_mp3
    spotify = platform_detector.detect("https://open.spotify.com/track/123")
    assert spotify is not None
    assert spotify["default_mode"] == "audio_mp3"

    soundcloud = platform_detector.detect("https://soundcloud.com/artist/track")
    assert soundcloud is not None
    assert soundcloud["default_mode"] == "audio_mp3"

    # Photo / Art platform defaults to photo
    pin = platform_detector.detect("https://pin.it/abc")
    assert pin is not None
    assert pin["default_mode"] == "photo"

    # Video platforms default to video_mp4
    yt = platform_detector.detect("https://youtu.be/dQw4w9WgXcQ")
    assert yt is not None
    assert yt["default_mode"] == "video_mp4"


def test_unknown_url():
    result = platform_detector.detect("https://random-unknown-site-999.org/page.html")
    assert result is None
