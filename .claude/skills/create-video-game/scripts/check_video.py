"""Gate chống giật cho video quay màn hình game. Pass → exit 0; fail → exit 1; không đọc được video → exit 2.

Đưa video về 30 fps, bỏ khung trùng (ffmpeg mpdecimate) rồi đo khoảng cách giữa các khung thật sự khác nhau:
- khựng ngắn (một hình đứng 2–9 khung) là thứ mắt thấy "giật";
- đứng lâu hơn thường là chủ ý (menu chờ, màn kết quả), chỉ giới hạn độ dài.

Dùng (từ thư mục gốc dự án):
    ~/.venvs/ffmpeg/bin/python .claude/skills/create-video-game/scripts/check_video.py video.mp4 [--size 1080x1920]
    ~/.venvs/ffmpeg/bin/python .claude/skills/create-video-game/scripts/check_video.py --self-test
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path

import imageio_ffmpeg

FPS = 30
STUTTER_GAPS = range(2, 10)

# Ngưỡng chốt từ 5 video thật: mượt 0–0,6% / 89% / 1,2 s; giật 41–65% / 13–40% / 1,6–2,3 s
MAX_STUTTER = 0.03
MIN_UNIQUE = 0.70
MAX_FREEZE_S = 1.5


@dataclass(frozen=True)
class Info:
    codec: str
    pix_fmt: str
    width: int
    height: int
    fps: float
    duration: float


@dataclass(frozen=True)
class Motion:
    unique: float  # tỉ lệ khung khác nhau, không tính đoạn đứng hình cuối
    stutter: float  # tỉ lệ thời lượng nằm trong các lần khựng 2–9 khung
    stalls: int  # số lần khựng
    worst_at: float | None  # giây có nhiều khựng nhất
    freeze: float  # lần đứng hình lâu nhất (giây)
    freeze_at: float


def ffmpeg(*args: str) -> str:
    exe = imageio_ffmpeg.get_ffmpeg_exe()
    return subprocess.run([exe, "-hide_banner", *args], capture_output=True, text=True, errors="replace").stderr


def parse_info(log: str) -> Info | None:
    dur = re.search(r"Duration: (\d+):(\d+):([\d.]+)", log)
    video = re.search(r"Stream .*Video: (.+)", log)
    if not dur or not video:
        return None
    line = video.group(1)
    size = re.search(r"\b(\d{2,5})x(\d{2,5})\b", line)
    fps = re.search(r"([\d.]+) fps", line)
    pix = re.search(r"\b(yuv\w+|rgb\w*|gbr\w*|nv12)\b", line)
    if not size:
        return None
    h, m, s = dur.groups()
    return Info(
        codec=re.split(r"[ ,]", line)[0],
        pix_fmt=pix.group(1) if pix else "?",
        width=int(size.group(1)),
        height=int(size.group(2)),
        fps=float(fps.group(1)) if fps else 0.0,
        duration=int(h) * 3600 + int(m) * 60 + float(s),
    )


def measure(frames: list[int]) -> Motion | None:
    """`frames`: chỉ số (30 fps) của các khung khác khung trước nó, tăng dần."""
    if len(frames) < 2:
        return None
    total = frames[-1] - frames[0] + 1
    gaps = [(a, b - a) for a, b in zip(frames, frames[1:])]
    stalls = [(a, g) for a, g in gaps if g in STUTTER_GAPS]
    per_second: dict[int, int] = {}
    for a, g in stalls:
        per_second[a // FPS] = per_second.get(a // FPS, 0) + g
    at, longest = max(gaps, key=lambda x: x[1])
    return Motion(
        unique=len(frames) / total,
        stutter=sum(g for _, g in stalls) / total,
        stalls=len(stalls),
        worst_at=float(max(per_second, key=lambda k: per_second[k])) if per_second else None,
        freeze=longest / FPS,
        freeze_at=at / FPS,
    )


def unique_frames(video: Path) -> list[int]:
    log = ffmpeg("-i", str(video), "-an", "-vf", f"fps={FPS},mpdecimate,showinfo", "-fps_mode", "passthrough", "-f", "null", "-")
    return [round(float(t) * FPS) for t in re.findall(r"pts_time:([\d.]+)", log)]


def check(video: Path, size: str | None, min_seconds: float) -> int:
    info = parse_info(ffmpeg("-i", str(video)))
    motion = measure(unique_frames(video)) if info else None
    print(f"== {video}")
    if not info:
        print("  LỖI  không đọc được video")
        return 2
    rows: list[tuple[bool, str]] = [
        (info.codec == "h264", f"codec {info.codec} (cần h264)"),
        (info.pix_fmt in ("yuv420p", "yuvj420p"), f"định dạng màu {info.pix_fmt} (cần 4:2:0)"),
        (abs(info.fps - FPS) < 0.1, f"{info.fps:g} fps (cần {FPS})"),
        (info.duration >= min_seconds, f"dài {info.duration:.1f} s (cần ≥ {min_seconds:g})"),
    ]
    if size:
        rows.append((f"{info.width}x{info.height}" == size, f"kích thước {info.width}x{info.height} (cần {size})"))
    if not motion:
        rows.append((False, "video đứng hình hoàn toàn"))
    else:
        where = f", nặng nhất quanh giây {motion.worst_at:.0f}" if motion.worst_at is not None else ""
        rows += [
            (motion.stutter <= MAX_STUTTER, f"khựng ngắn {motion.stutter:.1%} thời lượng, {motion.stalls} lần{where} (cần ≤ {MAX_STUTTER:.0%})"),
            (motion.unique >= MIN_UNIQUE, f"khung khác nhau {motion.unique:.0%} (cần ≥ {MIN_UNIQUE:.0%})"),
            (motion.freeze <= MAX_FREEZE_S, f"đứng hình lâu nhất {motion.freeze:.1f} s, từ giây {motion.freeze_at:.1f} (cần ≤ {MAX_FREEZE_S:g})"),
        ]
    for ok, text in rows:
        print(f"  {'ok  ' if ok else 'FAIL'} {text}")
    passed = all(ok for ok, _ in rows)
    print("  => PASS" if passed else "  => FAIL")
    return 0 if passed else 1


def self_test() -> int:
    """Sinh video mẫu: chuyển động đều phải pass; cùng nội dung ở 6 và 15 fps thật phải fail."""
    ok = True
    with tempfile.TemporaryDirectory() as tmp:
        for name, vf, want in (("muot", "null", 0), ("giat-15fps", "fps=15,fps=30", 1), ("giat-6fps", "fps=6,fps=30", 1)):
            out = Path(tmp) / f"{name}.mp4"
            ffmpeg("-y", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=30:duration=6", "-vf", vf, "-c:v", "libx264", "-pix_fmt", "yuv420p", str(out))
            got = check(out, "640x360", 5)
            ok &= got == want
            print(f"  self-test {name}: {'đúng' if got == want else 'SAI'} (exit {got}, mong đợi {want})")
    return 0 if ok else 1


def main() -> int:
    ap = argparse.ArgumentParser(description="Gate chống giật cho video quay game.")
    ap.add_argument("videos", type=Path, nargs="*")
    ap.add_argument("--size", help="kích thước bắt buộc, vd 1080x1920")
    ap.add_argument("--min-seconds", type=float, default=15)
    ap.add_argument("--self-test", action="store_true", help="kiểm thử chính gate bằng video mẫu tự sinh")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    if not a.videos:
        ap.error("cần ít nhất một video hoặc --self-test")
    return max(check(v, a.size, a.min_seconds) for v in a.videos)


if __name__ == "__main__":
    raise SystemExit(main())
