# FORMA — All-in-One Media Downloader, Universal File Converter & QR Utility

> **Swiss Industrial Utility** untuk mengunduh media dari 1.000+ platform, pencarian instan YouTube, konversi batch 90+ format berkas dalam 10 kategori, dan generator kode QR presisi tinggi.

---

## 1. Fitur Utama

### A. Multi-Platform Media Downloader
- **Katalog 29 Platform dengan Auto-Detect Real-Time:**
  - **Media Sosial & Video Pendek:** TikTok, Instagram, Facebook, X (Twitter), Threads, YouTube, Snapchat, Kwai / SnackVideo, Likee.
  - **Streaming & Video Panjang:** Bilibili / Bstation, Twitch, Vimeo, Dailymotion, Rumble, OK.ru, VK, Kick.
  - **Musik & Audio:** SoundCloud, Spotify, Bandcamp, Mixcloud, Audiomack.
  - **Gambar, Desain & Forum:** Pinterest, Reddit, Flickr, DeviantArt, Imgur, Tumblr.
  - **Asia & China:** Douyin, Xiaohongshu (RED), Kuaishou, Bilibili CN, Weibo.
- **Pencarian YouTube Langsung (YouTube Keyword Search):**
  - Ketik kata kunci biasa (contoh: `evaluasi hindia`) langsung di kolom pencarian tanpa perlu mencari tautan terlebih dahulu.
  - Hasil pencarian menampilkan thumbnail, durasi, dan nama artis/channel secara instan.
  - Tombol **1-Click MP3** (audio 320 kbps) dan **1-Click MP4** (video Full HD 1080p).
- **Phone Pairing QR Code:**
  - Tombol `[Phone QR]` pada kartu pratinjau media untuk memunculkan kode QR yang dapat di-scan langsung menggunakan kamera ponsel, memungkinkan streaming atau unduhan instan di smartphone.
- **Safe Media Probe:** Inspeksi metadata URL, resolusi video yang tersedia, dan durasi tanpa membebani bandwidth sebelum pengguna mengonfirmasi unduhan.

---

### B. Universal File Converter (10 Kategori, 90+ Format)
- **Pemrosesan Paralel & Batch Upload:** Drag-and-drop banyak berkas sekaligus dan tentukan format target per berkas atau secara massal (*batch convert all*).
- **10 Kategori Format Didukung:**
  1. **Video:** `mp4`, `webm`, `mkv`, `mov`, `avi`, `gif` (Engine: FFmpeg).
  2. **Audio:** `mp3`, `wav`, `flac`, `aac`, `ogg`, `m4a`, `opus`, `aiff` (Engine: FFmpeg).
  3. **Dokumen:** `pdf`, `docx`, `odt`, `rtf`, `html`, `md`, `txt` (Engine: LibreOffice Headless).
  4. **Spreadsheet:** `xlsx`, `csv`, `pdf`, `ods`, `tsv` (Engine: LibreOffice & Python Data Engine).
  5. **Presentasi:** `pdf`, `pptx`, `odp`, `html` (Engine: LibreOffice Headless).
  6. **Gambar & Vektor:** `webp`, `png`, `jpg`, `avif`, `heic`, `ico`, `bmp`, `tiff`, `svg` (Engine: Pillow & pillow-heif).
  7. **Arsip:** `zip`, `7z`, `tar.gz`, `tar` (Engine: 7-Zip dengan proteksi anti zip-bomb).
  8. **E-Book:** `epub`, `mobi`, `azw3`, `pdf`, `txt` (Engine: Ebook Engine).
  9. **Font:** `woff2`, `woff`, `ttf`, `otf`, `eot` (Engine: FontTools).
  10. **3D / CAD & Data:** `obj`, `stl`, `gltf`, `glb` & `json`, `yaml`, `toml`.

---

### C. Link to QR (QR Code Generator)
- **4 Mode Konten:** Tautan Web (URL), Teks Bebas, Jaringan Wi-Fi (SSID + Password auto-connect), dan Templat Email.
- **Kustomisasi Presisi:**
  - Pilihan resolusi tajam: `256px`, `512px`, `1024px`.
  - Error Correction Redundancy (ECC): `L (7%)`, `M (15%)`, `Q (25%)`, `H (30% Max)`.
  - Preset palet warna industri (Classic Black, Signal Orange, Carbon Dark, Swiss Blue, serta Transparent Background).
  - Lencana emblem huruf `F` khas FORMA di tengah kode QR.
- **Format Ekspor:** Unduh vektor murni `SVG` lossless, berkas raster resolusi tinggi `PNG`, atau tombol *Copy Image* langsung ke clipboard.

---

### D. Sistem Desain & Responsivitas
- **Swiss Industrial Aesthetic:** Terinspirasi oleh prinsip fungsional Dieter Rams, Linear, dan Cobalt.tools.
- **Tipografi Bersih:** `Geist Sans` untuk elemen teks antarmuka dan `JetBrains Mono` untuk spesifikasi teknis.
- **Bebas Objek AI Slop:** Menghilangkan ikon bintang/sparkle buatan dan jargon robotik klise agar tampilan terlihat bersih, berwibawa, dan fungsional.
- **100% Responsif:** Tata letak otomatis menyesuaikan smartphone (320px–480px), tablet, dan layar desktop dengan target sentuh ergonomis.

---

## 2. Arsitektur Sistem

```text
[ Browser Client (Next.js 15 + Tailwind CSS) ]
        │
        ├──▶ REST API / Polling / Download
        ▼
[ FastAPI Backend (Python 3.11+) ] ──▶ Validasi SSRF, MIME Type, Rate Limit
        │
        ├──▶ Enqueue Task ke Redis
        ▼
[ Redis 7 (Message Broker & Job State) ]
        │
        ├──▶ Consume Task oleh Worker
        ▼
[ Celery Worker Container ]
   ├── yt-dlp        (Downloader Video, Audio, & YouTube Search)
   ├── gallery-dl    (Downloader Foto & Album Carousel)
   ├── FFmpeg        (Transcoder Video & Audio)
   ├── Pillow        (Image Engine & Raster Converter)
   ├── LibreOffice   (Document Engine - Isolated Profiles)
   ├── 7-Zip         (Archive Engine dengan Anti-Zip-Bomb)
   └── qrcode[pil]   (Vector & Raster QR Code Engine)
        │
        ▼
[ Shared Volume: /tmp/forma_storage ] ──▶ Celery Beat Auto-Cleanup (Setiap 5 menit)
```

---

## 3. Keamanan & Kebijakan Data

1. **Anti-SSRF Guard:** Seluruh URL target divalidasi ketat melalui pengecekan DNS dan IP. Memblokir otomatis akses ke IP loopback (`127.0.0.1`), subnet privat (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), AWS metadata (`169.254.169.254`), dan protokol berbahaya.
2. **Path Traversal Defense:** Sanitasi nama berkas untuk mencegah injeksi path direktori (`../`).
3. **Penyimpanan Ephemeral (TTL 30 Menit):** Seluruh berkas hasil unduhan dan konversi akan otomatis dibersihkan dan dihapus permanen setelah 30 menit (`FILE_TTL_SECONDS=1800`).

---

## 4. Panduan Menjalankan

### Cara 1: Menggunakan Docker Compose (Direkomendasikan)

Jalankan seluruh ekosistem (Redis, Backend, Worker, Beat, dan Frontend) dalam satu perintah:

```bash
# 1. Salin konfigurasi environment
cp .env.example .env

# 2. Build dan jalankan seluruh container
docker compose up --build
```

Layanan siap diakses:
- **Frontend App:** [http://localhost:3000](http://localhost:3000)
- **Backend API Docs (Swagger):** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Healthcheck:** [http://localhost:8000/health](http://localhost:8000/health)

---

### Cara 2: Pengembangan Lokal (Tanpa Docker)

#### A. Backend (Python 3.11+)

```bash
cd backend

# Buat virtual environment menggunakan uv atau venv
uv venv
# Di Windows:
.venv\Scripts\activate
# Di Linux/macOS:
source .venv/bin/activate

# Install dependensi
uv pip install -r requirements.txt

# Jalankan server API
uvicorn app.main:app --reload --port 8000
```

Jalankan rangkaian pengujian otomatis backend:

```bash
cd backend
.venv\Scripts\pytest -v
```

#### B. Frontend (Next.js 15)

```bash
cd frontend

# Install packages
npm install

# Jalankan development server
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) pada browser Anda.

---

## 5. Ringkasan API Endpoints (v1)

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/health` | Diagnostic status server, service name, & version |
| `GET` | `/api/v1/download/search` | Mencari video/audio YouTube via keyword (*sub-second*) |
| `GET` | `/api/v1/download/platforms` | Mengambil katalog lengkap 29 platform yang didukung |
| `POST` | `/api/v1/download/detect` | Mendeteksi platform & rekomendasi engine dari URL |
| `POST` | `/api/v1/download/probe` | Mengambil metadata media aman tanpa unduh berkas penuh |
| `POST` | `/api/v1/download/start` | Mengantrekan task unduhan media (Video, Audio, atau Foto) |
| `POST` | `/api/v1/convert/start` | Mengunggah berkas multipart & mengantrekan konversi |
| `POST` | `/api/v1/qr/generate` | Menghasilkan kode QR dalam format DataURL (PNG/SVG) |
| `GET` | `/api/v1/qr/raw` | Streaming langsung gambar kode QR (PNG atau SVG) |
| `GET` | `/api/v1/jobs/{job_id}` | Memeriksa status progres real-time sebuah tugas |
| `GET` | `/api/v1/files/{job_id}` | Mengunduh berkas hasil akhir keluaran tugas |
| `GET` | `/api/v1/jobs/{job_id}/download` | Alias endpoint untuk mengunduh hasil tugas |
| `DELETE` | `/api/v1/jobs/{job_id}` | Membatalkan tugas & segera menghapus berkas sementara |

---

## 6. Variabel Lingkungan (.env)

| Variabel | Default | Keterangan |
| :--- | :--- | :--- |
| `ENVIRONMENT` | `production` | Mode lingkungan (`development` / `production`) |
| `REDIS_URL` | `redis://redis:6379/0` | URL koneksi ke Redis broker & state storage |
| `STORAGE_DIR` | `/tmp/forma_storage` | Direktori berkas sementara di server |
| `MAX_FILE_SIZE_MB` | `500` | Batas maksimum ukuran berkas unggahan (MB) |
| `FILE_TTL_SECONDS` | `1800` | Masa berlaku berkas sebelum dihapus otomatis (detik) |
| `CORS_ORIGINS` | `http://localhost:3000` | Daftar origin web yang diizinkan |
| `YTDLP_PROXY_URL` | *(Opsional)* | Proxy HTTP/SOCKS5 untuk bypass restriksi IP |
| `YTDLP_COOKIES_FILE` | *(Opsional)* | Path berkas `cookies.txt` untuk situs berotentikasi |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000/api/v1` | URL basis API backend untuk frontend Next.js |
