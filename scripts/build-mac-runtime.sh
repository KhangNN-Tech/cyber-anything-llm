#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ARCH="$(uname -m)"
if [ "$ARCH" = "arm64" ]; then
  RUNTIME_ARCH="arm64"
else
  RUNTIME_ARCH="x64"
fi

VERSION="${1:-$(node -p "require('${ROOT_DIR}/package.json').version")}"
VERSION="${VERSION#v}"
GITHUB_REPO="${GITHUB_REPO:-KhangNN-Tech/cyber-anything-llm}"
RELEASE_TAG="v${VERSION}"
ARCHIVE_NAME="runtime-darwin-${RUNTIME_ARCH}.tar.gz"

OUT_DIR="${ROOT_DIR}/dist/mac"
STAGING_DIR="${OUT_DIR}/runtime-staging"
RUNTIME_DIR="${STAGING_DIR}/runtime"

echo "==> Building Cyber AnythingLLM macOS runtime v${VERSION} (${RUNTIME_ARCH})"

rm -rf "${STAGING_DIR}"
mkdir -p "${RUNTIME_DIR}/bin" "${OUT_DIR}"

# 1. Copy Node.js binary
NODE_BIN="$(command -v node)"
if [ -z "${NODE_BIN}" ]; then
  echo "Error: node not found in PATH" >&2
  exit 1
fi
cp "${NODE_BIN}" "${RUNTIME_DIR}/bin/node"
chmod +x "${RUNTIME_DIR}/bin/node"

# 2. Build Frontend with VITE_API_BASE='/api'
echo "==> Building frontend..."
cd "${ROOT_DIR}/frontend"
yarn install --frozen-lockfile || yarn install
VITE_API_BASE='/api' yarn build

# 3. Prepare server (production dependencies only)
echo "==> Packaging server..."
mkdir -p "${RUNTIME_DIR}/server"
rsync -a \
  --exclude "node_modules" \
  --exclude "storage" \
  --exclude "public" \
  --exclude ".env*" \
  --exclude "__tests__" \
  --exclude "swagger" \
  "${ROOT_DIR}/server/" "${RUNTIME_DIR}/server/"

cp -R "${ROOT_DIR}/frontend/dist" "${RUNTIME_DIR}/server/public"

cd "${RUNTIME_DIR}/server"
yarn install --production --frozen-lockfile || yarn install --production
npx prisma generate --schema=./prisma/schema.prisma

# 4. Prepare collector (production dependencies only)
echo "==> Packaging collector..."
mkdir -p "${RUNTIME_DIR}/collector"
rsync -a \
  --exclude "node_modules" \
  --exclude "storage" \
  --exclude "hotdir" \
  --exclude ".env*" \
  --exclude "__tests__" \
  "${ROOT_DIR}/collector/" "${RUNTIME_DIR}/collector/"

cd "${RUNTIME_DIR}/collector"
yarn install --production --frozen-lockfile || yarn install --production

# 5. Write version marker & compress
echo "${VERSION}" > "${RUNTIME_DIR}/version.txt"

echo "==> Compressing ${ARCHIVE_NAME}..."
cd "${STAGING_DIR}"
tar -czf "${OUT_DIR}/${ARCHIVE_NAME}" runtime

SHA256="$(shasum -a 256 "${OUT_DIR}/${ARCHIVE_NAME}" | awk '{print $1}')"
PUBLISHED_AT="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

cat > "${OUT_DIR}/latest.json" <<EOF
{
  "version": "${VERSION}",
  "url": "https://github.com/${GITHUB_REPO}/releases/download/${RELEASE_TAG}/${ARCHIVE_NAME}",
  "sha256": "${SHA256}",
  "publishedAt": "${PUBLISHED_AT}"
}
EOF

rm -rf "${STAGING_DIR}"

echo "==> Done!"
echo "    Archive: ${OUT_DIR}/${ARCHIVE_NAME}"
echo "    Manifest: ${OUT_DIR}/latest.json"
echo "    SHA-256: ${SHA256}"
