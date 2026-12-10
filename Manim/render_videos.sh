#!/usr/bin/env bash
# Render the two Manim videos and save them in Manim/videos/.
#
# Works on a headless Linux VM (no screen needed). Two modes:
#   * Docker (default when Docker is available): uses the official Manim image,
#     which already contains LaTeX. Nothing else to install.
#   * Native: uses `manim` and `latex` installed on the machine.
#
# Usage (from anywhere):
#   bash Manim/render_videos.sh            # 1080p, Docker if available
#   bash Manim/render_videos.sh m          # quality: l=480p, m=720p, h=1080p, k=4K
#   MODE=native bash Manim/render_videos.sh
#   MANIM_IMAGE=manimcommunity/manim:v0.19.0 bash Manim/render_videos.sh
#
# The script exits with an error if a video is missing, so "done" means saved.
set -euo pipefail

QUALITY="${1:-h}"
MANIM_IMAGE="${MANIM_IMAGE:-manimcommunity/manim:stable}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT_DIR="$HERE/videos"

case "$QUALITY" in
  l) RES="480p15" ;;
  m) RES="720p30" ;;
  h) RES="1080p60" ;;
  k) RES="2160p60" ;;
  *) echo "Unknown quality '$QUALITY' (use l, m, h or k)." >&2; exit 2 ;;
esac

# file.py:SceneName:exported-name.mp4
JOBS=(
  "decision_tree.py:ArbreDecisionComplet:arbre_de_decision_${RES}.mp4"
  "logistic_regression.py:LogistiqueComplet:regression_logistique_${RES}.mp4"
)

if [[ -z "${MODE:-}" ]]; then
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    MODE=docker
  else
    MODE=native
  fi
fi

if [[ "$MODE" == native ]]; then
  for tool in manim latex dvisvgm; do
    if ! command -v "$tool" >/dev/null 2>&1; then
      echo "Missing '$tool'. Install the packages listed in Manim/README.md, or run with Docker." >&2
      exit 1
    fi
  done
fi

render() {
  local file="$1" scene="$2"
  if [[ "$MODE" == docker ]]; then
    # Run as the current user so the files belong to you, not to root.
    docker run --rm \
      --user "$(id -u):$(id -g)" \
      -e HOME=/tmp \
      -v "$HERE":/manim \
      -w /manim \
      "$MANIM_IMAGE" \
      manim -q "$QUALITY" "$file" "$scene"
  else
    (cd "$HERE" && manim -q "$QUALITY" "$file" "$scene")
  fi
}

echo "Mode: $MODE · quality: $RES · output: $OUT_DIR"
mkdir -p "$OUT_DIR"

saved=()
for job in "${JOBS[@]}"; do
  IFS=":" read -r file scene name <<<"$job"
  echo
  echo "=== Rendering $scene from $file ==="
  render "$file" "$scene"

  src="$HERE/media/videos/${file%.py}/$RES/$scene.mp4"
  if [[ ! -s "$src" ]]; then
    echo "ERROR: Manim finished but $src was not created." >&2
    exit 1
  fi
  cp -f "$src" "$OUT_DIR/$name"
  if [[ ! -s "$OUT_DIR/$name" ]]; then
    echo "ERROR: could not save $OUT_DIR/$name" >&2
    exit 1
  fi
  saved+=("$OUT_DIR/$name")
done

echo
echo "All videos saved:"
for f in "${saved[@]}"; do
  ls -lh "$f"
done
echo
echo "Download them to your computer, for example:"
echo "  scp <user>@<vm-ip>:$OUT_DIR/*.mp4 ."
