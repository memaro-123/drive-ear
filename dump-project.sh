
#!/usr/bin/env bash

# Usage: ./dump-project.sh [project-directory]
ROOT="${1:-.}"

# Directories to ignore
IGNORE_DIRS=(
  "node_modules"
  ".git"
  ".expo"
  ".gradle"
  ".idea"
  ".vscode"
  "Pods"
  "build"
  "dist"
  "coverage"
  ".next"
  ".turbo"
  ".cache"
  "android/.gradle"
  "ios/DerivedData"
  "__tests__/__snapshots__"
)

# File patterns to ignore
IGNORE_FILES=(
  "*.lock"
  "package-lock.json"
  "yarn.lock"
  "pnpm-lock.yaml"
  "Podfile.lock"
  "*.log"
  "*.map"
  "*.min.js"
  "*.min.css"
  "*.png"
  "*.jpg"
  "*.jpeg"
  "*.gif"
  "*.webp"
  "*.ico"
  "*.pdf"
  "*.svg"
  "*.ttf"
  "*.otf"
  "*.woff*"
  "*.mp4"
  "*.mov"
  "*.mp3"
  "*.wav"
  "*.zip"
  "*.gz"
  "*.db"
  "*.sqlite"
  "*.keystore"
  "*.jks"
  "*.pem"
  "*.p12"
  "*.mobileprovision"
)

# Build find exclusions
FIND_ARGS=()

for dir in "${IGNORE_DIRS[@]}"; do
  FIND_ARGS+=(-not -path "*/$dir" -not -path "*/$dir/*")
done

for pattern in "${IGNORE_FILES[@]}"; do
  FIND_ARGS+=(-not -name "$pattern")
done

echo "========================================"
echo " REACT NATIVE PROJECT DUMP"
echo " Root: $ROOT"
echo "========================================"

find "$ROOT" -type f "${FIND_ARGS[@]}" -print0 |
sort -z |
while IFS= read -r -d '' file; do

  echo ""
  echo "========================================"
  echo "FILE: $file"
  echo "========================================"

  # Skip binary files
  if file "$file" | grep -qE 'binary|image|archive|executable|font|audio|video'; then
    echo "[Binary file skipped]"
    continue
  fi

  cat "$file"

  echo ""
done

echo ""
echo "========================================"
echo " PROJECT DUMP COMPLETE"
echo "========================================"
