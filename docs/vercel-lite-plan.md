# FORMA Vercel Lite — Implementation Brief (approved by Master 2026-12-12)

Goal: deploy FORMA fully on Vercel as a light version. Frontend Next.js +
backend FastAPI Python in ONE Vercel project via Vercel Services
(root vercel.json, service roots frontend/ and backend/, backend
entrypoint app.main:app, rewrites /api/* to backend, same origin,
Root Directory = repo root). Function maxDuration 300.

## Hard constraints (Vercel)
- Request body max 4.5 MB -> converter upload limit 4 MB, enforced in
  backend AND frontend with a clear Indonesian/English error message.
- No persistent processes: no Celery/Redis/worker/beat in lite path,
  no job polling, no shared filesystem. All lite operations synchronous
  within one request; temp files only in a per-request TemporaryDirectory.
- Python bundle max 500 MB: trim requirements, excludeFiles for tests,
  workers, Docker files, frontend from backend bundle where schema allows.
- System binaries unavailable except ffmpeg via imageio-ffmpeg pip wheel.
  No LibreOffice, Pandoc, ImageMagick, 7-Zip, aria2, libmagic.

## Keep (lite)
- QR generator: already client-side, keep as-is. Backend /qr endpoints keep.
- Downloader: GET /download/search, POST /download/probe,
  POST /download/detect, GET /download/platforms keep.
  NEW synchronous POST /download/file {url, mode, quality, audio_bitrate}
  downloads via yt-dlp into TemporaryDirectory and returns FileResponse
  attachment. Cap file size 150 MB (yt-dlp max_filesize + post-check),
  clear error if exceeded. Photo/gallery mode: hide in frontend lite UI,
  backend returns 400 for mode=photo in lite mode.
- Converter: NEW synchronous POST /convert (multipart file+target_format)
  returns converted file as attachment. Upload max 4 MB.
  Lite matrix only:
  - image (png/jpg/webp/bmp/tiff/ico/gif/heic input) -> png/jpg/webp/bmp/tiff/ico/gif/pdf via Pillow/pillow-heif
  - data (json/yaml/toml/csv/tsv/txt/md) -> json/yaml/toml/csv/tsv/txt/md/html (pure python, reuse data_engine if suitable, else write lite logic)
  - archive (zip/tar/tar.gz) -> zip/tar/tar.gz via stdlib zipfile/tarfile (repack), NOT 7z
  - font (ttf/otf/woff/woff2) -> ttf/otf/woff/woff2 via fontTools (+brotli)
  - audio/video small input (mp4/mov/webm/mkv/mp3/wav/flac/ogg/m4a/aac) -> mp3/wav/flac/ogg/m4a/aac/mp4/webm/gif via imageio-ffmpeg binary, subprocess timeout <=240s
  Everything else (office docs, presentation, ebook, cad, 7z/rar) -> 400
  with message that it is not available in Vercel Lite, use Docker full.
- Health endpoint keep.

## Preserve full Docker version
- Do NOT delete backend/app/workers, jobs router, gallery service,
  doc/ebook/cad/archive engines, Dockerfiles, docker-compose.yml.
- Lite mode flag: settings.LITE_MODE from env FORMA_LITE, default True
  when VERCEL env present. In lite mode: jobs router and old async
  /download/start + /convert/start endpoints are NOT registered, and
  nothing imports celery/redis/gallery_dl/magic at startup.
  In full mode (Docker) old behavior remains.
- backend/requirements.txt becomes LITE requirements (Vercel reads it):
  fastapi, pydantic, pydantic-settings, python-multipart, yt-dlp,
  imageio-ffmpeg, Pillow, pillow-heif, pyyaml, fonttools, brotli,
  qrcode[pil], httpx, uvicorn[standard] (local dev).
  Move old full list to backend/requirements-full.txt (add brotli there too)
  and point backend/Dockerfile at requirements-full.txt.
- docker-compose: leave as-is (full version), README explains both modes.

## Frontend changes
- src/lib/api.ts: API_BASE default "/api/v1" (same origin);
  NEXT_PUBLIC_API_URL still overrides for local/full mode.
  Replace startDownload/startConversion/getJobStatus/cancelJob usage with
  synchronous downloadMediaFile() and convertFile() that POST and return
  a Blob + filename from Content-Disposition; trigger browser download.
  Keep search/probe functions. Remove job polling from DownloaderView
  and ConverterView; show indeterminate processing state + error from
  backend detail. Keep existing visual design/components as much as possible.
- Converter UI: only offer lite target formats (filter in formats.ts or
  view), validate file size <=4 MB before upload with clear message,
  remove/disable unsupported categories in UI copy where feasible without
  redesign. Batch queue: convert sequentially one by one is fine.
- Downloader UI: hide photo mode option in lite; note max 150 MB.
- next.config.ts: keep standalone output; add dev rewrite /api/:path* ->
  http://localhost:8000/api/:path* only when NODE_ENV=development so local
  dev works same-origin. Do not break Vercel build.
- Update page copy/README claims that contradict lite limits
  (500 MB, 90+ formats) to describe Vercel Lite vs Docker Full honestly.
  README: add deployment section (Vercel Services, root directory,
  env vars FORMA_LITE=1, limits) and keep Docker instructions.

## vercel.json (repo root)
Services schema (verify against current Vercel docs if you can; main agent
will spike-deploy and fix schema if rejected):
{
  "services": {
    "frontend": { "root": "frontend/", "framework": "nextjs" },
    "backend": {
      "root": "backend/",
      "framework": "fastapi",
      "entrypoint": "app.main:app",
      "functions": { "app/main.py": { "maxDuration": 300,
        "excludeFiles": "{tests/**,app/workers/**,Dockerfile,pytest.ini,**/__pycache__/**}" } }
    }
  },
  "rewrites": [
    { "source": "/api/(.*)", "destination": { "service": "backend" } },
    { "source": "/(.*)", "destination": { "service": "frontend" } }
  ]
}
Adjust destination syntax to the real Services schema if different;
document any deviation in your final report. Backend routes already
include /api/v1 prefix, so rewrite must preserve full /api/... path.

## Security
- Keep validate_safe_url SSRF checks on probe and download.
- Sanitize output filenames; no path traversal from archive repack
  (reject absolute/.. entries, cap extracted total size 50 MB, file count).
- No secrets in code. CORS: same-origin default; keep CORS_ORIGINS env.

## Verification (must run, report exact commands + exit codes)
- Backend: create venv if needed, pip install lite requirements + pytest
  httpx; run pytest backend/tests (update/add lite tests: convert image
  png->jpg, data json->yaml, archive zip->tar.gz, upload >4MB rejected,
  unsupported docx rejected in lite, download photo mode rejected,
  health, qr). Existing tests that assume full mode: gate with env or update.
- Frontend: npm install, npm run lint, npm run build.
- Local smoke: start uvicorn lite backend, curl /health, /api/v1/qr/raw,
  convert a small png and json via curl, check file outputs.
- Do NOT commit, push, or deploy. Leave working tree changes only.
- Final report: files changed, commands+exit codes, what passed,
  what remains unverified (live Vercel, real platform downloads).
