# FORMA — All-in-One Media Downloader, File Converter & QR Utility

> **Swiss Industrial Utility** untuk mengunduh media, mengonversi berkas, dan membuat kode QR presisi tinggi. Tersedia dalam dua mode deployment: **Vercel Lite (Serverless)** dan **Docker Full (Self-Hosted)**.

---

## 1. Perbandingan Mode: Vercel Lite vs Docker Full

| Fitur | Vercel Lite (`FORMA_LITE=1`) | Docker Full (`FORMA_LITE=0`) |
| :--- | :--- | :--- |
| **Arsitektur** | Sinkron dalam 1 request (`TemporaryDirectory` per request), tanpa Redis/Celery | Asinkron via Redis + Celery Worker + Celery Beat + shared storage |
| **Batas Upload Converter** | **Maks 4 MB** (batas body request Vercel 4.5 MB) | **Maks 500 MB** (`MAX_FILE_SIZE_MB`) |
| **Format Converter** | 6 kategori ringan: Image (`png/jpg/webp/bmp/tiff/ico/gif/heic` → `.../pdf`), Data/Text (`json/yaml/toml/csv/tsv/txt/md` → `.../html`), Archive (`zip/tar/tar.gz`), Font (`ttf/otf/woff/woff2`), Audio/Video kecil (`imageio-ffmpeg`, timeout ≤240s) | 10 kategori penuh (90+ format) termasuk Office Docs (`docx/xlsx/pptx`), PDF, E-Book, 3D/CAD, 7z/RAR (LibreOffice, Pandoc, 7-Zip, ImageMagick) |
| **Media Downloader** | Video MP4 & Audio MP3 via `yt-dlp`, **maks 150 MB** (`POST /api/v1/download/file`). Mode Photo/Gallery nonaktif | Video, Audio, & Photo/Gallery Carousel (`yt-dlp` + `gallery-dl` + `aria2c`), hingga batas server |
| **YouTube Search & Probe** | Aktif (`GET /download/search`, `POST /download/probe`, `POST /download/detect`, `GET /download/platforms`) | Aktif penuh |
| **QR Code Generator** | Aktif penuh (client-side + `POST /qr/generate`, `GET /qr/raw`) | Aktif penuh |

---

## 2. Fitur Utama

### A. Multi-Platform Media Downloader
- **Katalog 29 Platform dengan Auto-Detect Real-Time:** YouTube, TikTok, Instagram, Facebook, X (Twitter), Threads, SoundCloud, Spotify, Bilibili, Twitch, Vimeo, Douyin, dan lainnya.
- **Pencarian YouTube Langsung (YouTube Keyword Search):** Cari berdasarkan kata kunci langsung di kolom pencarian dengan hasil thumbnail, durasi, serta tombol **1-Click MP3** dan **1-Click MP4**.
- **Safe Media Probe & Phone Pairing QR:** Inspeksi metadata sebelum mengunduh dan tampilkan kode QR untuk membuka tautan di ponsel.
- **Batas Vercel Lite:** Pengunduhan sinkron `POST /api/v1/download/file` dibatasi maksimal **150 MB** dan mendukung mode Video (`video_mp4`) serta Audio (`audio_mp3`). Untuk unduhan foto/gallery carousel (`gallery-dl`), gunakan mode Docker Full.

### B. File Converter
- **Vercel Lite (6 Kategori Sinkron, Maks 4 MB):**
  1. **Image:** `png`, `jpg`, `webp`, `bmp`, `tiff`, `ico`, `gif`, `heic` → `png`, `jpg`, `webp`, `bmp`, `tiff`, `ico`, `gif`, `pdf` (Pillow + `pillow-heif`).
  2. **Data & Text:** `json`, `yaml`, `toml`, `csv`, `tsv`, `txt`, `md` → `json`, `yaml`, `toml`, `csv`, `tsv`, `txt`, `md`, `html` (pure Python + PyYAML).
  3. **Archive:** `zip`, `tar`, `tar.gz` → `zip`, `tar`, `tar.gz` (stdlib `zipfile`/`tarfile` dengan validasi path traversal dan batas ekstraksi 50 MB).
  4. **Font:** `ttf`, `otf`, `woff`, `woff2` → `ttf`, `otf`, `woff`, `woff2` (`fontTools` + `brotli`).
  5. **Audio & Video (berkas kecil ≤4 MB):** `mp4`, `mov`, `webm`, `mkv`, `mp3`, `wav`, `flac`, `ogg`, `m4a`, `aac` → `mp3`, `wav`, `flac`, `ogg`, `m4a`, `aac`, `mp4`, `webm`, `gif` (`imageio-ffmpeg`, timeout ≤240 detik).
- **Docker Full (10 Kategori, 90+ Format, Maks 500 MB):** Menambahkan konversi dokumen (`docx`, `odt`, `rtf`, `pdf`), spreadsheet (`xlsx`, `ods`), presentasi (`pptx`, `odp`), e-book (`epub`, `mobi`, `azw3`), `7z`/`rar`, dan model 3D/CAD (`obj`, `stl`, `gltf`, `glb`).

### C. Link to QR (QR Code Generator)
- **4 Mode Konten:** URL, Teks Bebas, Wi-Fi, dan Templat Email.
- **Kustomisasi & Ekspor:** Resolusi `256px`/`512px`/`1024px`, ECC `L/M/Q/H`, preset warna industri, ekspor `SVG` / `PNG` / *Copy Image*.

---

## 3. Keamanan & Kebijakan Data

1. **Anti-SSRF Guard:** Seluruh URL target divalidasi ketat melalui pengecekan DNS dan IP (`validate_safe_url`), memblokir IP loopback (`127.0.0.1`), subnet privat (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), metadata cloud (`169.254.169.254`), serta skema non-HTTP(S).
2. **Path Traversal & Archive Safety:** Sanitasi nama berkas (`sanitize_filename`) serta penolakan entri arsip absolut, `..`, dan symlink saat repack arsip.
3. **Penyimpanan Ephemeral:** Mode Lite memproses berkas hanya di `TemporaryDirectory` per-request yang langsung dihapus setelah respons terkirim; mode Docker Full membersihkan workspace sementara setiap 30 menit (`FILE_TTL_SECONDS=1800`).

---

## 4. Panduan Deployment & Menjalankan

### A. Deploy ke Vercel (Vercel Lite — Satu Proyek via Vercel Services)

Konfigurasi root [`vercel.json`](./vercel.json) menggabungkan **frontend Next.js** (`frontend/`) dan **backend FastAPI** (`backend/`, entrypoint `app.main:app`) dalam satu proyek Vercel same-origin (`/api/*` → backend, `/*` → frontend).

1. **Root Directory:** Set ke root repository (`.`), jangan `frontend/`.
2. **Environment Variables (Vercel Project Settings):**
   - `FORMA_LITE=1` *(otomatis bernilai `True` saat variabel `VERCEL` terdeteksi, namun direkomendasikan eksplisit `FORMA_LITE=1`)*
   - `CORS_ORIGINS` *(opsional bila memanggil dari origin eksternal)*
   - `YTDLP_PROXY_URL` *(opsional)*
3. **Dependensi Python:** Vercel membaca `backend/requirements.txt` (paket ringan tanpa Celery/Redis/gallery-dl/python-magic agar bundle tetap di bawah 500 MB).
4. **Batasan Vercel Lite:**
   - Maksimal durasi fungsi backend: `300` detik (`maxDuration: 300`).
   - Maksimal upload converter: `4 MB` (dibatasi di frontend & backend sebelum melebihi batas payload Vercel 4.5 MB).
   - Maksimal unduhan media: `150 MB`.

---

### B. Menjalankan Mode Full dengan Docker Compose

Untuk mengaktifkan seluruh 90+ format konversi (LibreOffice, Pandoc, 7-Zip, ImageMagick), unduhan foto/gallery (`gallery-dl`), antrean Redis/Celery, dan batas upload 500 MB:

```bash
# 1. Salin konfigurasi environment
cp .env.example .env

# 2. Build dan jalankan seluruh container (Redis, Backend, Worker, Beat, Frontend)
docker compose up --build
```

`backend/Dockerfile` menggunakan `backend/requirements-full.txt` untuk memasang seluruh dependensi mode penuh.

Layanan siap diakses:
- **Frontend App:** [http://localhost:3000](http://localhost:3000)
- **Backend API Docs (Swagger):** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Healthcheck:** [http://localhost:8000/health](http://localhost:8000/health)

---

### C. Pengembangan Lokal (Tanpa Docker)

#### Backend (Python 3.11+)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Di Windows: .venv\Scripts\activate

# Untuk mode Lite (Vercel):
pip install -r requirements.txt
FORMA_LITE=1 uvicorn app.main:app --reload --port 8000

# Atau untuk mode Full:
pip install -r requirements-full.txt
uvicorn app.main:app --reload --port 8000
```

Menjalankan test backend (mode Lite):

```bash
FORMA_LITE=1 pytest backend/tests -v
```

#### Frontend (Next.js 15)

`frontend/next.config.ts` otomatis meneruskan `/api/:path*` ke `http://localhost:8000/api/:path*` saat `NODE_ENV=development`, sehingga frontend berjalan same-origin tanpa konfigurasi tambahan.

```bash
cd frontend
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000).

---

## 5. Ringkasan API Endpoints (v1)

| Method | Endpoint | Mode | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Lite & Full | Status server, nama layanan, mode (`lite`/`full`), & versi |
| `GET` | `/api/v1/download/search` | Lite & Full | Mencari video/audio YouTube via keyword |
| `GET` | `/api/v1/download/platforms` | Lite & Full | Mengambil katalog 29 platform yang didukung |
| `POST` | `/api/v1/download/detect` | Lite & Full | Mendeteksi platform & rekomendasi engine dari URL |
| `POST` | `/api/v1/download/probe` | Lite & Full | Mengambil metadata media tanpa mengunduh penuh |
| `POST` | `/api/v1/download/file` | Lite & Full | Mengunduh video/audio sinkron via `yt-dlp` (maks 150 MB) |
| `POST` | `/api/v1/convert` | Lite & Full | Konversi berkas sinkron dan mengembalikan berkas lampiran |
| `POST` | `/api/v1/qr/generate` | Lite & Full | Menghasilkan kode QR DataURL (PNG/SVG) |
| `GET` | `/api/v1/qr/raw` | Lite & Full | Streaming langsung gambar kode QR (PNG atau SVG) |
| `POST` | `/api/v1/download/start` | Full Only | Mengantrekan task unduhan media asinkron |
| `POST` | `/api/v1/convert/start` | Full Only | Mengantrekan konversi berkas asinkron |
| `GET` | `/api/v1/jobs/{job_id}` | Full Only | Memeriksa status progres job asinkron |
| `GET` | `/api/v1/files/{job_id}` | Full Only | Mengunduh hasil job asinkron |
| `DELETE` | `/api/v1/jobs/{job_id}` | Full Only | Membatalkan job & menghapus berkas sementara |

---

## 6. Variabel Lingkungan (.env)

| Variabel | Default | Keterangan |
| :--- | :--- | :--- |
| `FORMA_LITE` | `False` (`True` jika `VERCEL` ada) | Aktifkan mode Vercel Lite (`1`/`true`) atau Docker Full (`0`/`false`) |
| `ENVIRONMENT` | `production` | Mode lingkungan (`development` / `production`) |
| `REDIS_URL` | `redis://redis:6379/0` | URL Redis (hanya dipakai pada mode Full) |
| `STORAGE_DIR` | `/tmp/forma_storage` | Direktori workspace (hanya dipakai pada mode Full) |
| `MAX_FILE_SIZE_MB` | `500` | Batas maksimum upload pada mode Full (mode Lite tetap 4 MB) |
| `FILE_TTL_SECONDS` | `1800` | Masa berlaku berkas mode Full sebelum auto-cleanup (detik) |
| `CORS_ORIGINS` | `http://localhost:3000` | Daftar origin yang diizinkan |
| `YTDLP_PROXY_URL` | *(Opsional)* | Proxy HTTP/SOCKS5 untuk `yt-dlp` |
| `YTDLP_COOKIES_FILE` | *(Opsional)* | Path berkas `cookies.txt` |
| `NEXT_PUBLIC_API_URL` | `/api/v1` | Override base URL API backend (default same-origin `/api/v1`) |
