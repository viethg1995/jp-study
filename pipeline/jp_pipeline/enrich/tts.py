"""Client VOICEVOX engine (HTTP, chạy local) + mã hoá WAV → mp3 (lameenc, không cần ffmpeg).

Khởi động engine trước khi chạy `build-audio`:
    ~/.local/share/voicevox-engine/app/run --host 127.0.0.1 --port 50021
"""

from __future__ import annotations

import array
import io
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
import wave
from dataclasses import dataclass

from jp_pipeline.transform.audio_text import Mora

DEFAULT_URL = "http://127.0.0.1:50021"


class TtsError(RuntimeError):
    pass


@dataclass(frozen=True)
class Query:
    raw: dict[str, object]  # AudioQuery gửi lại /synthesis
    moras: list[Mora]
    kana: str  # ký hiệu AquesTalk (' = hạ giọng) — để ghi báo cáo


def force_accent(phrases: list[dict[str, object]], accent: int) -> dict[str, object]:
    """Gộp các cụm thành một, đặt trọng âm. VOICEVOX ghi 平板 bằng accent = số mora. Ngoài khoảng → TtsError."""
    moras = [m for p in phrases for m in p["moras"]]  # type: ignore[attr-defined]
    if not moras or not 0 <= accent <= len(moras):
        raise TtsError(f"trọng âm [{accent}] ngoài 0…{len(moras)}")
    return {"moras": moras, "accent": accent or len(moras), "pause_mora": None, "is_interrogative": False}


class Voicevox:
    def __init__(self, url: str = DEFAULT_URL, speaker: int = 30, speed: float = 0.95) -> None:
        self.url, self.speaker, self.speed = url.rstrip("/"), speaker, speed

    def _call(self, path: str, body: bytes | None = None, **q: object) -> bytes:
        url = f"{self.url}{path}" + ("?" + urllib.parse.urlencode(q) if q else "")
        req = urllib.request.Request(
            url, data=body, method="POST" if (body is not None or q) else "GET",
            headers={"Content-Type": "application/json"},
        )
        last: Exception | None = None
        for attempt in range(3):
            try:
                with urllib.request.urlopen(req, timeout=120) as r:
                    return bytes(r.read())
            except (urllib.error.URLError, TimeoutError) as e:
                last = e
                time.sleep(1 + attempt * 2)
        raise TtsError(f"VOICEVOX {path} lỗi: {last}")

    def version(self) -> str:
        try:
            return str(json.loads(self._call("/version")))
        except TtsError as e:
            raise TtsError(
                f"Không kết nối được VOICEVOX ở {self.url}. Chạy engine trước: "
                "~/.local/share/voicevox-engine/app/run --host 127.0.0.1 --port 50021"
            ) from e

    def voice_name(self) -> str:
        for s in json.loads(self._call("/speakers")):
            for st in s["styles"]:
                if st["id"] == self.speaker:
                    return f'{s["name"]}（{st["name"]}）'
        raise TtsError(f"không có speaker {self.speaker}")

    def query(self, text: str) -> Query:
        """text thường, 'aq:<ký hiệu AquesTalk>' để ép cách đọc + ngữ điệu, hoặc 'acc:<n>:<văn bản>' để giữ cách
        đọc của engine, gộp thành một cụm và ép trọng âm [n] (0 = không hạ giọng)."""
        if m := re.fullmatch(r"acc:(\d+):(.+)", text):
            raw = json.loads(self._call("/audio_query", None, text=m[2], speaker=self.speaker))
            phrase = force_accent(raw["accent_phrases"], int(m[1]))
            raw["accent_phrases"] = json.loads(self._call(
                "/mora_data", json.dumps([phrase]).encode("utf-8"), speaker=self.speaker))
            raw["speedScale"] = self.speed
            moras = [(m["consonant"] or "", m["vowel"]) for m in phrase["moras"]]  # type: ignore[union-attr,index]
            return Query(raw, moras, text)
        if text.startswith("aq:"):
            phrases = json.loads(self._call(
                "/accent_phrases", None, text=text[3:], speaker=self.speaker, is_kana="true"))
            raw = json.loads(self._call("/audio_query", None, text="あ", speaker=self.speaker))
            raw["accent_phrases"] = phrases
        else:
            raw = json.loads(self._call("/audio_query", None, text=text, speaker=self.speaker))
        raw["speedScale"] = self.speed
        moras = [(m["consonant"] or "", m["vowel"]) for p in raw["accent_phrases"] for m in p["moras"]]
        return Query(raw, moras, str(raw.get("kana", "")))

    def synth(self, q: Query) -> bytes:
        return self._call("/synthesis", json.dumps(q.raw).encode("utf-8"), speaker=self.speaker)


# ---------------------------------------------------------------- WAV → mp3

SILENCE = 300  # biên độ (/32767) coi là lặng
PAD_MS = 60  # chừa trước/sau phần có tiếng
PEAK = 0.89  # chuẩn hoá đỉnh ≈ -1 dBFS


def wav_to_mp3(wav: bytes, kbps: int) -> bytes:
    """PCM 16-bit mono → mp3 mono CBR: cắt lặng đầu/cuối, chuẩn hoá đỉnh."""
    import lameenc

    with wave.open(io.BytesIO(wav), "rb") as w:
        if w.getsampwidth() != 2 or w.getnchannels() != 1:
            raise TtsError("WAV phải là PCM 16-bit mono")
        rate = w.getframerate()
        pcm = array.array("h", w.readframes(w.getnframes()))
    loud = [i for i, s in enumerate(pcm) if abs(s) > SILENCE]
    if loud:
        pad = rate * PAD_MS // 1000
        pcm = pcm[max(0, loud[0] - pad): min(len(pcm), loud[-1] + pad)]
    peak = max((abs(s) for s in pcm), default=0)
    if peak:
        g = PEAK * 32767 / peak
        pcm = array.array("h", (max(-32768, min(32767, int(s * g))) for s in pcm))
    enc = lameenc.Encoder()
    enc.set_bit_rate(kbps)
    enc.set_in_sample_rate(rate)
    enc.set_channels(1)
    enc.set_quality(2)
    return bytes(enc.encode(pcm.tobytes()) + enc.flush())
