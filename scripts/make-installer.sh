#!/usr/bin/env bash
# Đóng gói bộ cài NSIS từ release/win-unpacked (makensis bản Linux, không cần Wine).
set -e
cd "$(dirname "$0")/../build"
N=$(ls -d ~/.cache/electron-builder/nsis-3.0.4.1/nsis-3.0.4.1-* | head -1)
VERSION=$(node -p "require('../package.json').version")
NSISDIR="$N" "$N/linux/makensis" -V2 -DVERSION="$VERSION" installer.nsi
ls -la ../release/*.exe
