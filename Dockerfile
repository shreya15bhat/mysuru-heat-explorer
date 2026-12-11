FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MPLCONFIGDIR=/tmp/matplotlib \
    COG_CACHE_DIR=/tmp/mysuru_cogs \
    GDAL_CACHEMAX=64 \
    RASTER_RELEASE_BASE=https://github.com/shreya15bhat/mysuru-heat-explorer/releases/download/v1.0-rasters

WORKDIR /app

# Install runtime system library required by Rasterio/GDAL wheels on python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    libexpat1 \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies (rasterio/rio-tiler wheels ship GDAL/PROJ with ZSTD/WEBP/CURL)
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r backend/requirements.txt && \
    python -c "import rasterio, rio_tiler, shapely, pyproj, matplotlib, reportlab, fastapi"

# Copy backend code, lightweight processed metadata/GeoJSONs, CSVs, and provenance JSON
COPY backend ./backend
COPY data/processed/*.json data/processed/*.geojson ./data/processed/
COPY data/raw/evaluation ./data/raw/evaluation
COPY data/raw/training ./data/raw/training
COPY data/downloads ./data/downloads
COPY data_sources.json ./data_sources.json

# Pre-create ephemeral cache directory
RUN mkdir -p /tmp/mysuru_cogs /tmp/matplotlib

EXPOSE 8010

# Strictly 1 worker to fit comfortably inside Render Free Tier's 512 MB RAM cap
CMD ["sh", "-c", "uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8010} --workers 1"]
