// Đọc data/audio/manifest.json cho test (plan/audio-tu-vung) — cùng điều kiện với lib/audio-index.ts (đọc lúc build).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { type AudioManifest, audioManifest } from "../lib/schemas.ts";

const AUDIO = fileURLToPath(new URL("../../../data/audio/", import.meta.url));

export function loadAudioManifest(): AudioManifest {
  return audioManifest.parse(JSON.parse(readFileSync(`${AUDIO}manifest.json`, "utf-8")));
}

/** = listenableIds() ở lib/audio-index.ts: có file, cách đọc đã đối chiếu. */
export function loadListenableIds(): Set<string> {
  return new Set(loadAudioManifest().items.filter((i) => i.mode !== "text-unchecked" && !i.id.endsWith("-p")).map((i) => i.id));
}
