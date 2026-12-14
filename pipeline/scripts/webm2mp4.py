"""Chuyển video WebM (hoặc định dạng bất kỳ) sang MP4 H.264 để đăng Facebook — không cần sudo.

Công cụ lẻ, không thuộc pipeline dữ liệu. Dùng ffmpeg tĩnh đóng gói sẵn trong gói pip `imageio-ffmpeg`,
cài vào venv riêng (không cài vào venv pipeline):
    uv venv ~/.venvs/ffmpeg && uv pip install --python ~/.venvs/ffmpeg/bin/python imageio-ffmpeg
    (máy không có python3-venv/ensurepip nên dùng uv thay cho `python3 -m venv`)

Dùng (từ thư mục gốc dự án):
    ~/.venvs/ffmpeg/bin/python pipeline/scripts/webm2mp4.py input.webm [output.mp4] [--crf 20] [--fps 30]
"""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg


def build_cmd(ffmpeg: str, src: Path, dst: Path, crf: int, fps: int | None) -> list[str]:
    cmd = [ffmpeg, "-hide_banner", "-loglevel", "error", "-stats", "-y", "-i", str(src)]
    if fps:
        cmd += ["-r", str(fps)]
    cmd += [
        "-c:v", "libx264",
        "-preset", "slow",
        "-crf", str(crf),
        "-pix_fmt", "yuv420p",       # tương thích mọi trình phát / Facebook
        "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",  # H.264 cần kích thước chẵn
        "-movflags", "+faststart",   # phát ngay khi đang tải
        "-c:a", "aac", "-b:a", "128k",  # nếu nguồn có tiếng
        str(dst),
    ]
    return cmd


def main() -> int:
    ap = argparse.ArgumentParser(description="Chuyển video sang MP4 H.264 (ffmpeg từ imageio-ffmpeg).")
    ap.add_argument("input", type=Path)
    ap.add_argument("output", type=Path, nargs="?", help="mặc định: cùng tên, đuôi .mp4")
    ap.add_argument("--crf", type=int, default=20, help="chất lượng: 18 đẹp hơn / 23 nhẹ hơn (mặc định 20)")
    ap.add_argument("--fps", type=int, default=None, help="ép số khung hình/giây (vd 30)")
    a = ap.parse_args()

    if not a.input.is_file():
        print(f"Không thấy file: {a.input}", file=sys.stderr)
        return 1
    dst = a.output or a.input.with_suffix(".mp4")
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    print(f"ffmpeg: {ffmpeg}\n{a.input} → {dst}")
    rc = subprocess.run(build_cmd(ffmpeg, a.input, dst, a.crf, a.fps)).returncode
    if rc == 0:
        print(f"Xong: {dst} ({dst.stat().st_size / 1e6:.1f} MB)")
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
