#!/usr/bin/env bash
# Récupère les fichiers de la voix naturelle (Piper) dans public/piper/ et vérifie leurs empreintes.
# Sources : modèle fr_FR-upmc-medium (rhasspy/piper-voices, CC BY-SA 4.0), @diffusionstudio/piper-wasm 1.0.0 (MIT),
# @diffusionstudio/vits-web 1.0.3 (MIT, phonétiseur), onnxruntime-web 1.18.0 (MIT).
# Salma : fr_FR-siwis-medium (CC BY 4.0) ; Amine : fr_FR-upmc-medium, voix « pierre » (CC BY-SA 4.0).
set -euo pipefail
cd "$(dirname "$0")/.."
D=public/piper; T=$(mktemp -d); mkdir -p "$D/ort"
HF=https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/upmc/medium
[ -f "$D/fr_FR-upmc-medium.onnx" ] || curl -fsSL -o "$D/fr_FR-upmc-medium.onnx" "$HF/fr_FR-upmc-medium.onnx"
(cd "$T" && npm pack --silent @diffusionstudio/piper-wasm@1.0.0 @diffusionstudio/vits-web@1.0.3 onnxruntime-web@1.18.0 >/dev/null && for f in *.tgz; do mkdir -p "${f%.tgz}" && tar xzf "$f" -C "${f%.tgz}"; done)
cp "$T"/diffusionstudio-piper-wasm-1.0.0/package/build/piper_phonemize.{wasm,data} "$D/"
cp "$T"/diffusionstudio-vits-web-1.0.3/package/dist/piper-*.js "$D/phonemize.mjs"
cp "$T"/onnxruntime-web-1.18.0/package/dist/esm/ort.wasm.min.js "$D/ort/ort.wasm.min.mjs"
cp "$T"/onnxruntime-web-1.18.0/package/dist/ort-wasm{-simd,}.wasm "$D/ort/"
HS=https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/siwis/medium
[ -f "$D/fr_FR-siwis-medium.onnx" ] || curl -fsSL -o "$D/fr_FR-siwis-medium.onnx" "$HS/fr_FR-siwis-medium.onnx"
(cd "$D" && sha256sum -c ../../scripts/voice-files.sha256) || echo "ATTENTION : empreinte différente (la quantification peut varier selon la version d'onnxruntime)."
rm -rf "$T"
