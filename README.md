FORMA — All-in-One Media Downloader, Universal File Converter & QR Utility

> **Swiss Industrial Utility** for downloading media from 1,000+ sources and batch-converting files across video, audio, image, document, and archive formats.

---

## 1. Ikhtisar & Fitur Utama

- **Multi-Platform Media Downloader:**
  - Unduh konten dari YouTube, TikTok, Instagram, X (Twitter), Facebook, Reddit, Pinterest, SoundCloud, dan 1.000+ platform lainnya.
  - Pilihan format: **MP4 (Video FHD/4K)**, **MP3 (Audio High-Fidelity 320kbps)**, atau **Foto & Album/Carousel (JPG / ZIP otomatis)**.
  - Safe probe metadata URL instan tanpa mengunduh file utuh sebelum dikonfirmasi.
- **Universal File Converter (Batch & Parallel):**
  - **Video & Audio:** Transcoding FFmpeg presisi tinggi (`mp4`, `webm`, `mkv`, `gif`, `mp3`, `wav`, `flac`, `ogg`, `m4a`).
  - **Image:** Konversi format modern via Pillow & pillow-heif (`webp`, `png`, `jpg`, `avif`, `heic`, `ico`, `pdf`).
  - **Document:** Rendering headless LibreOffice terisolasi (`docx`, `xlsx`, `pptx`, `odt`, `rtf`, `txt`, `md`, `html`, `pdf`).
  - **Archive:** Repacking aman dengan proteksi anti zip-bomb (`zip`, `7z`, `tar.gz`).
- **Sistem Desain Swiss Industrial Utility:**
  - Terinspirasi estetika Dieter Rams, Linear, dan Cobalt.tools.
  - Tipografi fungsional: `Geist` (UI & Label) dan `JetBrains Mono` (spesifikasi teknis, durasi, bitrate, persentase).
  - Mode ganda: **Light Mode** (`#F6F6F3`) dan **Matte Studio Dark Mode** (`#0D0D0E`).
- **Keamanan & Kebijakan Data:**
  - **Anti-SSRF Guard:** Memblokir akses ke IP internal/privat, link-local, loopback, dan DNS rebinding.
  - **Ephemeral TTL:** File sementara otomatis dihapus setelah **30 menit** (`FILE_TTL_SECONDS=1800`) via Celery Beat background scheduler.
  - **Isolasi Worker:** Task Celery berjalan sebagai non-root user dalam kontainer terisolasi.

---

## 2. Arsitektur Sistem

```text
[ Browser (Next.js 15 + Tailwind CSS) ]
        │  REST API + Polling / Download
        ▼
[ FastAPI Backend (Python 3.11+) ] ──▶ Validasi SSRF, MIME Type, Rate Limit
        │  Enqueue Task
        ▼
[ Redis 7 (Message Broker & State) ]
        │  Consume Task
        ▼
[ Celery Worker Container ]
   ├── yt-dlp        (Video & Audio Downloader)
   ├── gallery-dl    (Photo & Carousel Downloader)
   ├── FFmpeg        (Video & Audio Transcoding)
   ├── Pillow        (Raster & Vector Image Engine)
   ├── LibreOffice   (Document Engine - Isolated Profile)
   └── 7-Zip         (Archive Repacking Engine)
        │
        ▼
[ Shared Volume: /tmp/modul_storage ] ──▶ Celery Beat Auto-Cleanup (Setiap 5 menit)
```

---

## 3. Menjalankan dengan Docker Compose (Rekomendasi)

Jalankan seluruh sistem (Redis, Backend FastAPI, Celery Worker, Celery Beat, dan Frontend Next.js) dengan satu perintah:

```bash
# Salin konfigurasi environment
cp .env.example .env

# Build dan jalankan seluruh container
docker compose up --build
```

Setelah container berjalan:

- **Frontend App:** [http://localhost:3000](http://localhost:3000)
- **Backend API & Swagger Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Healthcheck:** [http://localhost:8000/health](http://localhost:8000/health)

---

## 4. Pengembangan Lokal (Tanpa Docker)

### Backend (Python 3.11+)

```bash
cd backend

# Buat virtual environment dan install dependencies
uv venv
source .venv/bin/activate  # Di Windows: .venv\Scripts\activate
uv pip install -r requirements.txt

# Jalankan server FastAPI
uvicorn app.main:app --reload --port 8000
```

Jalankan pengujian unit test keamanan dan registry:

```bash
cd backend
uv run pytest
```

### Frontend (Next.js 15)

```bash
cd frontend

# Install packages
npm install

# Jalankan development server
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

---

## 5. Ringkasan API Endpoints

| Method     | Endpoint                   | Deskripsi                                  |
| :--------- | :------------------------- | :----------------------------------------- |
| `GET`    | `/health`                | Diagnostic status server & version         |
| `POST`   | `/api/v1/download/probe` | Mengambil metadata URL tanpa unduh penuh   |
| `POST`   | `/api/v1/download/start` | Enqueue download video/audio/photo         |
| `POST`   | `/api/v1/convert/start`  | Upload file (multipart) & enqueue konversi |
| `GET`    | `/api/v1/jobs/{job_id}`  | Polling status real-time & progres job     |
| `GET`    | `/api/v1/files/{job_id}` | Unduh file output hasil konversi/download  |
| `DELETE` | `/api/v1/jobs/{job_id}`  | Batalkan job & hapus file sementara        |

---

## 6. Konfigurasi Produksi (.env)

| Variabel               | Default                  | Keterangan                                       |
| :--------------------- | :----------------------- | :----------------------------------------------- |
| `REDIS_URL`          | `redis://redis:6379/0` | URL koneksi Redis message broker                 |
| `STORAGE_DIR`        | `/tmp/modul_storage`   | Direktori penyimpanan file sementara             |
| `MAX_FILE_SIZE_MB`   | `500`                  | Batas maksimum ukuran file upload                |
| `FILE_TTL_SECONDS`   | `1800`                 | Umur simpan file sebelum dihapus (30 menit)      |
| `YTDLP_PROXY_URL`    | *(Opsional)*           | Proxy HTTP/SOCKS5 untuk yt-dlp jika diblokir     |
| `YTDLP_COOKIES_FILE` | *(Opsional)*           | Path file `cookies.txt` untuk otentikasi situs |
