FROM python:3.11-slim

# Prevent prompts from apt
ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

# Install required system packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    aria2 \
    libreoffice-core \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    pandoc \
    p7zip-full \
    imagemagick \
    libmagic1 \
    curl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Fix ImageMagick security policy to allow PDF/EPS operations if needed
RUN sed -i 's/<policy domain="coder" rights="none" pattern="PDF" \/>/<policy domain="coder" rights="read|write" pattern="PDF" \/>/g' /etc/ImageMagick-6/policy.xml || true

# Create non-root application user
RUN useradd -m -u 1000 -s /bin/bash moduluser

# Create storage directory and assign ownership
RUN mkdir -p /tmp/forma_storage && chown -R moduluser:moduluser /tmp/forma_storage

WORKDIR /app

# Install Python dependencies
COPY requirements-full.txt .
RUN pip install --no-cache-dir -r requirements-full.txt

# Copy backend source code
COPY --chown=moduluser:moduluser . .

USER moduluser

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
