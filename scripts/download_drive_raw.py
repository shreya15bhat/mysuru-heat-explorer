"""Reproducible Drive raw-file downloader for Mysuru Heat Explorer.

Reads Drive file metadata from docs/drive_manifest.json and downloads files
into data/raw/ using the `gdrive readonly download` CLI with rate-limit backoff.
Never modifies or overwrites existing files whose size already matches Drive.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT / "docs" / "drive_manifest.json"
RAW_DIR = ROOT / "data" / "raw"

# Mapping from Drive relative folder/file to data/raw/ subfolder
def target_path_for(item: dict) -> Path:
    folder = item["folder"]
    name = item["name"]
    short_id = item["id"][:6]

    if item.get("duplicate_suffix"):
        stem = Path(name).stem
        suffix = Path(name).suffix
        out_name = f"{stem}__{item['duplicate_suffix']}_{short_id}{suffix}"
    else:
        out_name = name

    if folder == "03_models":
        if name.endswith(".pkl"):
            return RAW_DIR / "model" / "03_models" / out_name
        return RAW_DIR / "rasters" / "03_models" / out_name
    if folder in ("landcover_outputs", "landcover_outputs_v2"):
        return RAW_DIR / "rasters" / folder / out_name
    if folder == "07_report_figures":
        return RAW_DIR / "images" / "07_report_figures" / out_name

    # Root UHI_Mini_Proj
    lower = name.lower()
    if lower.endswith(".pkl"):
        return RAW_DIR / "model" / out_name
    if lower.endswith(".tif") or lower.endswith(".tiff"):
        return RAW_DIR / "rasters" / out_name
    if lower.endswith(".png") or lower.endswith(".jpg") or lower.endswith(".jpeg"):
        return RAW_DIR / "images" / out_name
    if "training_samples" in lower or "reference_points" in lower:
        return RAW_DIR / "training" / out_name
    if lower.endswith(".csv"):
        return RAW_DIR / "evaluation" / out_name
    return RAW_DIR / "reports" / out_name


def download_file(file_id: str, dest: Path, expected_size: int | None) -> bool:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and expected_size is not None and dest.stat().st_size == expected_size:
        print(f"[SKIP] {dest.relative_to(ROOT)} (already {expected_size} bytes)")
        return True

    gdrive_bin = shutil.which("gdrive") or "gdrive"
    max_attempts = 6
    delay = 5.0
    for attempt in range(1, max_attempts + 1):
        cmd = [gdrive_bin, "readonly", "download", file_id, "--out", str(dest)]
        if dest.exists():
            dest.unlink()
        proc = subprocess.run(cmd, capture_output=True, text=True, shell=gdrive_bin.lower().endswith((".cmd", ".bat")))
        if proc.returncode == 0 and dest.exists():
            actual = dest.stat().st_size
            if expected_size is not None and actual != expected_size:
                print(
                    f"[WARN] Size mismatch for {dest.name}: expected {expected_size}, got {actual}",
                    file=sys.stderr,
                )
            else:
                print(f"[OK]   {dest.relative_to(ROOT)} ({actual} bytes)")
            return True

        err = (proc.stderr or "") + (proc.stdout or "")
        if any(tok in err for tok in ("rateLimitExceeded", "403", "Quota exceeded", "502", "503", "500", "EOF", "reset")):
            print(
                f"[RETRY] Attempt {attempt}/{max_attempts} for {dest.name}; sleeping {delay:.0f}s...",
                file=sys.stderr,
            )
            time.sleep(delay)
            delay = min(delay * 2, 65.0)
        else:
            print(f"[ERR]  {dest.name}: {err.strip()}", file=sys.stderr)
            return False
    print(f"[FAIL] Exhausted retries for {dest.name}", file=sys.stderr)
    return False


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--max-bytes",
        type=int,
        default=30_000_000,
        help="Only download files <= max-bytes (default 30 MB). Use 0 for unlimited.",
    )
    parser.add_argument(
        "--include-names",
        nargs="*",
        default=[],
        help="Optional exact file names to include regardless of --max-bytes.",
    )
    parser.add_argument(
        "--sleep",
        type=float,
        default=1.2,
        help="Pause in seconds between downloads to avoid Drive API quota spikes.",
    )
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    failures = 0
    for item in manifest:
        if item["mimeType"] == "application/vnd.google-apps.folder":
            continue
        size = int(item["size"]) if item.get("size") else None
        include = item["name"] in args.include_names
        if not include and args.max_bytes > 0 and size is not None and size > args.max_bytes:
            print(f"[DEFER] {item['name']} ({size:,} bytes > {args.max_bytes:,})")
            continue
        dest = target_path_for(item)
        ok = download_file(item["id"], dest, size)
        if not ok:
            failures += 1
        time.sleep(args.sleep)
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
