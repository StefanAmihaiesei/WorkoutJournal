#!/usr/bin/env bash
# Optional offline inference for Linux x86-64. Keep model weights outside Git.
set -euo pipefail
[[ $(uname -sm) == 'Linux x86_64' ]] || { echo "Requires Linux x86-64." >&2; exit 1; }
dir=${JOURNAL_AI_DIR:-"$HOME/.local/share/workoutjournal/ai"}
mkdir -p "$dir"
cd "$dir"
fetch() {
    local file=$1 digest=$2 url=$3
    if ! echo "$digest  $file" | sha256sum --status -c -; then
        curl --fail --location --retry 3 "$url" -o "$file.part"
        echo "$digest  $file.part" | sha256sum -c -
        mv "$file.part" "$file"
    fi
}
fetch runtime.zip 9fcea05a47d58d8784e0bbdf771cf3f606ff07157aa3684429db1cb7404ad6d3 \
    https://github.com/ggml-org/llama.cpp/releases/download/b7150/llama-b7150-bin-ubuntu-x64.zip
unzip -qo runtime.zip -d runtime
fetch qwen.gguf 3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597 \
    https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/Qwen3-4B-Instruct-2507-Q4_K_M.gguf
echo "Qwen3-4B ready in $dir"
