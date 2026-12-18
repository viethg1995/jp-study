#!/usr/bin/env bash
# Quay game (Phi thuyền chữ / Kanji, Bẻ ghi đường ray, Cửa hàng 数え) → MP4 30 fps → gate chống giật → chỉ khi pass mới ghi vào thư mục đích.
#
#   bash .claude/skills/create-video-game/scripts/make-video.sh [reels|wide|all] [tùy chọn]
#     --game chu|kanji|rail|shop   game cần quay (mặc định chu)
#     --query "…"         tham số URL: màn, chế độ, seed (Phi thuyền: phải có tra-loi=go)
#     --out DIR           thư mục đích, phải nằm ngoài repo (mặc định $HOME)
#     --preview [N]       quay thử N khung (mặc định và tối thiểu 600), không đòi thắng màn
#     --check-env         chỉ kiểm tra môi trường
set -euo pipefail

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ROOT=$(cd "$HERE/../../../.." && pwd)
WEB=$ROOT/web
PY=${FFMPEG_PY:-$HOME/.venvs/ffmpeg/bin/python}

FORMAT=all GAME=chu QUERY="" OUT=$HOME MAX=3000 PREVIEW=0 ENV_ONLY=0
die() { echo "LỖI: $*" >&2; exit 1; }
need() { [ $# -ge 2 ] || die "$1 cần giá trị"; }

while [ $# -gt 0 ]; do
  case $1 in
    reels|wide|all) FORMAT=$1 ;;
    --game) need "$@"; GAME=$2; shift ;;
    --query) need "$@"; QUERY=$2; shift ;;
    --out) need "$@"; OUT=$2; shift ;;
    --preview) PREVIEW=1 MAX=600; if [[ ${2:-} =~ ^[0-9]+$ ]]; then MAX=$2; shift; fi ;;
    --check-env) ENV_ONLY=1 ;;
    *) die "tham số lạ: $1" ;;
  esac
  shift
done

SPEC=record.spec.ts
case $GAME in
  chu)   PAGE=vocabulary/phi-thuyen NAME=phi-thuyen       QUERY=${QUERY:-"cap=n5&bai=1&che-do=doc&tra-loi=go&seed=3"} ;;
  kanji) PAGE=kanji/phi-thuyen      NAME=phi-thuyen-kanji QUERY=${QUERY:-"cap=n5&xep=gt&bai=1&che-do=hv&tra-loi=go&seed=3"} ;;
  rail)  PAGE=chia-the/duong-ray    NAME=be-ghi-duong-ray QUERY=${QUERY:-"man=te&seed=4"} SPEC=record-rail.spec.ts ;;
  shop)  PAGE=dem-so/cua-hang       NAME=cua-hang         QUERY=${QUERY:-"che-do=ban-hang&man=1&seed=3"} SPEC=record-shop.spec.ts ;;
  *) die "--game chỉ nhận chu, kanji, rail hoặc shop" ;;
esac
case $GAME in chu|kanji) [[ $QUERY == *tra-loi=go* ]] || die "bộ quay Phi thuyền chỉ biết chơi bằng cách gõ: --query phải có tra-loi=go" ;; esac

# Ngắn hơn 600 khung thì phần menu đứng yên chiếm quá nhiều, gate chống giật báo sai.
[ "$MAX" -ge 600 ] || die "--preview cần ít nhất 600 khung"

# --- Gate 1: môi trường
[ -x "$PY" ] || die "thiếu $PY. Cài: uv venv ~/.venvs/ffmpeg && uv pip install --python ~/.venvs/ffmpeg/bin/python imageio-ffmpeg"
FF=$("$PY" -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())') || die "venv ffmpeg thiếu gói imageio-ffmpeg"
[ -d "$WEB/node_modules/@playwright/test" ] || die "thiếu Playwright: chạy npm install trong web/"
[ -f "$WEB/dist/$PAGE/index.html" ] || die "thiếu web/dist/$PAGE: chạy npm run build trong web/ (kiểm tra không có session khác đang build)"
[ -d "$OUT" ] || die "không có thư mục đích: $OUT"
OUT=$(cd "$OUT" && pwd)
[[ $OUT/ != "$ROOT"/* ]] || die "không ghi *.mp4 vào repo, chọn --out khác"
if [ -n "$(find "$WEB/src" "$WEB/public" -newer "$WEB/dist/$PAGE/index.html" -type f -print -quit 2>/dev/null)" ]; then
  echo "CẢNH BÁO: web/src mới hơn web/dist, video có thể là bản game cũ. Build lại nếu vừa sửa game." >&2
fi
echo "Môi trường OK (ffmpeg: $FF)"
[ $ENV_ONLY = 0 ] || exit 0

WORK=$(mktemp -d "${TMPDIR:-/tmp}/create-video-game.XXXXXX")
echo "Thư mục tạm: $WORK"

# Server tĩnh dùng chung cho mọi bản quay, cổng trống tự chọn, tắt khi script thoát.
export REC_PORT
REC_PORT=$(node -e 'const s=require("net").createServer().listen(0,()=>{console.log(s.address().port);s.close()})')
PORT=$REC_PORT BASE_PATH=/ node "$WEB/scripts/serve-dist.mjs" >"$WORK/log-server.txt" 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null || true' EXIT
for _ in $(seq 50); do curl -sfo /dev/null "http://localhost:$REC_PORT/" && break; sleep 0.2; done
curl -sfo /dev/null "http://localhost:$REC_PORT/$PAGE/" || die "server không lên, log: $WORK/log-server.txt"

make_one() { # định-dạng rộng cao dsf kích-thước-ra
  local fmt=$1 size=$5 dir=$WORK/frames-$1 log=$WORK/log-$1.txt mp4=$WORK/$1.mp4 dst n min=15
  dst=$OUT/$NAME; [ "$fmt" = wide ] || dst+=-$fmt; [ $PREVIEW = 0 ] || { dst+=-preview; min=5; }
  dst+=.mp4
  # --- Gate 2: có 3D, thắng màn, không lỗi JS (record*.spec.ts; Bẻ ghi / Cửa hàng: có cảnh chọn sai)
  (cd "$WEB" && REC_SPEC=$SPEC REC_DIR=$dir REC_URL="$PAGE/?$QUERY" REC_W=$2 REC_H=$3 REC_DSF=$4 REC_MAX=$MAX REC_PREVIEW=$PREVIEW \
    npx playwright test --config "$HERE/record.config.ts" --output "$WORK/out-$fmt") >"$log" 2>&1 \
    || { echo "$fmt: quay THẤT BẠI, log: $log"; tail -25 "$log"; return 1; }
  n=$(find "$dir" -name '*.jpg' | wc -l)
  # Ảnh JPEG là màu full range → đổi về yuv420p chuẩn (tv range) cho mọi trình phát.
  "$FF" -hide_banner -loglevel error -y -framerate 30 -i "$dir/%05d.jpg" \
    -vf "scale=${size/x/:}:out_range=tv:out_color_matrix=bt709,format=yuv420p" \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
    -c:v libx264 -preset slow -crf 18 -movflags +faststart "$mp4" || return 1
  # --- Gate 3: chống giật
  if ! "$PY" "$HERE/check_video.py" "$mp4" --size "$size" --min-seconds "$min"; then
    echo "$fmt: KHÔNG ghi $dst. Bản lỗi để xem lại: $mp4"; return 1
  fi
  mv -f "$mp4" "$dst"
  # Ảnh mẫu để người/AI xem bằng mắt: 11 khung trải đều + khung cuối (màn kết quả)
  "$FF" -hide_banner -loglevel error -y -framerate 30 -i "$dir/%05d.jpg" \
    -vf "select='not(mod(n,$((n / 11))))*lt(n,$((n / 11 * 11)))+eq(n,$((n - 1)))',scale=320:-2,tile=6x2" -frames:v 1 "$WORK/sheet-$fmt.jpg"
  echo "$fmt: $n khung → $dst ($(du -h "$dst" | cut -f1)); ảnh mẫu: $WORK/sheet-$fmt.jpg"
}

pids=()
# Quay song song được: thời gian trong game là giả nên máy chậm không làm video giật.
[ "$FORMAT" = wide ] || { make_one reels 540 960 2 1080x1920 & pids+=($!); }
[ "$FORMAT" = reels ] || { make_one wide 1280 720 1.5 1920x1080 & pids+=($!); }
rc=0
for p in "${pids[@]}"; do wait "$p" || rc=1; done
[ $rc = 0 ] && echo "TẤT CẢ GATE PASS" || echo "CÓ GATE FAIL" >&2
exit $rc
