#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ARCH="$(uname -m)"
if [ "$ARCH" = "arm64" ]; then
  RUNTIME_ARCH="arm64"
else
  RUNTIME_ARCH="x64"
fi

VERSION=""
PREV_MANIFEST=""
WITH_FULL_ARCHIVE="false"

while [ $# -gt 0 ]; do
  case "$1" in
    --prev-manifest)
      PREV_MANIFEST="${2:-}"
      shift 2
      ;;
    --with-full-archive)
      WITH_FULL_ARCHIVE="true"
      shift
      ;;
    -*)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
    *)
      if [ -z "${VERSION}" ]; then
        VERSION="$1"
      fi
      shift
      ;;
  esac
done

if [ -z "${VERSION}" ]; then
  VERSION="$(node -p "require('${ROOT_DIR}/package.json').version")"
fi
VERSION="${VERSION#v}"
GITHUB_REPO="${GITHUB_REPO:-KhangNN-Tech/cyber-anything-llm}"
RELEASE_TAG="v${VERSION}"
MIN_APP_VERSION="${MIN_APP_VERSION:-${VERSION}}"
DMG_URL="https://github.com/${GITHUB_REPO}/releases/download/${RELEASE_TAG}/CyberAnythingLLM.dmg"

OUT_DIR="${ROOT_DIR}/dist/mac"
STAGING_DIR="${OUT_DIR}/runtime-staging"
RUNTIME_DIR="${STAGING_DIR}/runtime"
PREV_MANIFEST_FILE="${STAGING_DIR}/prev-manifest.json"
COMPONENTS_TMP="${STAGING_DIR}/components.json"

echo "==> Building Cyber AnythingLLM macOS layered runtime v${VERSION} (darwin-${RUNTIME_ARCH})"

rm -rf "${STAGING_DIR}"
mkdir -p "${RUNTIME_DIR}/bin" "${OUT_DIR}"
rm -f "${OUT_DIR}"/layer-*.tar.gz

NODE_BIN="$(command -v node)"
if [ -z "${NODE_BIN}" ]; then
  echo "Error: node not found in PATH" >&2
  exit 1
fi
NODE_ABI="$(node -p "process.versions.modules")"

# Load previous manifest if provided (URL or local file)
if [ -n "${PREV_MANIFEST}" ]; then
  if [[ "${PREV_MANIFEST}" =~ ^https?:// ]]; then
    echo "==> Fetching previous manifest from ${PREV_MANIFEST}..."
    if curl -fsSL --max-time 15 "${PREV_MANIFEST}" -o "${PREV_MANIFEST_FILE}" 2>/dev/null; then
      echo "    Loaded previous manifest."
    else
      echo "    Previous manifest not available (first layered release or offline)."
      rm -f "${PREV_MANIFEST_FILE}"
    fi
  elif [ -f "${PREV_MANIFEST}" ]; then
    cp "${PREV_MANIFEST}" "${PREV_MANIFEST_FILE}"
    echo "==> Loaded local previous manifest: ${PREV_MANIFEST}"
  fi
fi

# Helper: compute deterministic SHA-256 of a directory tree (relative paths + contents)
tree_fingerprint() {
  local dir="$1"
  node -e '
    const fs = require("fs");
    const path = require("path");
    const crypto = require("crypto");
    const root = process.argv[1];
    const hash = crypto.createHash("sha256");
    function walk(rel) {
      const full = rel ? path.join(root, rel) : root;
      const entries = fs.readdirSync(full, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
      for (const e of entries) {
        const childRel = rel ? rel + "/" + e.name : e.name;
        const childFull = path.join(full, e.name);
        if (e.isSymbolicLink()) {
          hash.update("L:" + childRel + "->" + fs.readlinkSync(childFull) + "\n");
        } else if (e.isDirectory()) {
          hash.update("D:" + childRel + "\n");
          walk(childRel);
        } else if (e.isFile()) {
          hash.update("F:" + childRel + "\n");
          hash.update(fs.readFileSync(childFull));
          hash.update("\n");
        }
      }
    }
    walk("");
    process.stdout.write(hash.digest("hex"));
  ' "$dir"
}

# Helper: compute deterministic dependency fingerprint (ignores package.json version/scripts/devDependencies)
deps_fingerprint() {
  local pkg_dir="$1"
  node -e '
    const fs = require("fs");
    const path = require("path");
    const crypto = require("crypto");
    const pkgDir = process.argv[1];
    const arch = process.argv[2];
    const abi = process.argv[3];
    const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf8"));
    const relevant = {
      arch,
      abi,
      dependencies: pkg.dependencies || {},
      optionalDependencies: pkg.optionalDependencies || {},
      resolutions: pkg.resolutions || {}
    };
    const hash = crypto.createHash("sha256");
    hash.update(JSON.stringify(relevant));
    const lockPath = path.join(pkgDir, "yarn.lock");
    if (fs.existsSync(lockPath)) {
      hash.update(fs.readFileSync(lockPath));
    }
    process.stdout.write(hash.digest("hex"));
  ' "$pkg_dir" "darwin-${RUNTIME_ARCH}" "${NODE_ABI}"
}

# Helper: check if component can be reused from previous manifest
try_reuse_component() {
  local name="$1"
  local fingerprint="$2"
  [ -f "${PREV_MANIFEST_FILE}" ] || return 1

  local reused_json
  reused_json="$(node -e '
    const fs = require("fs");
    const prev = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    const name = process.argv[2];
    const fp = process.argv[3];
    const comp = prev && prev.components && prev.components[name];
    if (comp && comp.fingerprint === fp && comp.url && comp.sha256 && comp.size > 0) {
      process.stdout.write(JSON.stringify(comp));
    }
  ' "${PREV_MANIFEST_FILE}" "${name}" "${fingerprint}" 2>/dev/null || true)"

  [ -n "${reused_json}" ] || return 1

  local url
  url="$(node -e 'process.stdout.write(JSON.parse(process.argv[1]).url)' "${reused_json}")"
  if [[ "${url}" =~ ^https?:// ]]; then
    if ! curl -fsIL --max-time 10 "${url}" >/dev/null 2>&1; then
      return 1
    fi
  fi

  echo "${reused_json}"
  return 0
}

echo '{}' > "${COMPONENTS_TMP}"

record_component() {
  local name="$1"
  local json_obj="$2"
  node -e '
    const fs = require("fs");
    const file = process.argv[1];
    const name = process.argv[2];
    const obj = JSON.parse(process.argv[3]);
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    data[name] = obj;
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  ' "${COMPONENTS_TMP}" "${name}" "${json_obj}"
}

package_layer() {
  local name="$1"
  local fingerprint="$2"
  local target_path="$3"
  local layer_type="$4"
  local src_parent="$5"
  local src_entry="$6"

  local short_fp="${fingerprint:0:12}"
  local archive_name="layer-${name}-darwin-${RUNTIME_ARCH}-${short_fp}.tar.gz"
  local archive_path="${OUT_DIR}/${archive_name}"

  echo "    Packaging ${archive_name}..."
  (cd "${src_parent}" && tar -czf "${archive_path}" "${src_entry}")

  local sha256 size url
  sha256="$(shasum -a 256 "${archive_path}" | awk '{print $1}')"
  size="$(stat -f%z "${archive_path}")"
  url="https://github.com/${GITHUB_REPO}/releases/download/${RELEASE_TAG}/${archive_name}"

  local json_obj
  json_obj="$(node -e '
    console.log(JSON.stringify({
      fingerprint: process.argv[1],
      url: process.argv[2],
      sha256: process.argv[3],
      size: Number(process.argv[4]),
      targetPath: process.argv[5],
      type: process.argv[6]
    }));
  ' "${fingerprint}" "${url}" "${sha256}" "${size}" "${target_path}" "${layer_type}")"

  record_component "${name}" "${json_obj}"
}

# 1. Layer: node
echo "==> [1/6] Layer: node"
NODE_FP="$(shasum -a 256 "${NODE_BIN}" | awk '{print $1}')"
if REUSED="$(try_reuse_component "node" "${NODE_FP}")"; then
  echo "    Reusing unchanged node layer (${NODE_FP:0:12})"
  record_component "node" "${REUSED}"
else
  cp "${NODE_BIN}" "${RUNTIME_DIR}/bin/node"
  chmod +x "${RUNTIME_DIR}/bin/node"
  package_layer "node" "${NODE_FP}" "bin/node" "file" "${RUNTIME_DIR}/bin" "node"
fi

# 2. Layer: frontend
echo "==> [2/6] Layer: frontend"
cd "${ROOT_DIR}/frontend"
yarn install --frozen-lockfile || yarn install
VITE_API_BASE='/api' yarn build
FRONTEND_FP="$(tree_fingerprint "${ROOT_DIR}/frontend/dist")"
if REUSED="$(try_reuse_component "frontend" "${FRONTEND_FP}")"; then
  echo "    Reusing unchanged frontend layer (${FRONTEND_FP:0:12})"
  record_component "frontend" "${REUSED}"
else
  mkdir -p "${STAGING_DIR}/frontend-stage"
  cp -R "${ROOT_DIR}/frontend/dist" "${STAGING_DIR}/frontend-stage/public"
  package_layer "frontend" "${FRONTEND_FP}" "server/public" "directory" "${STAGING_DIR}/frontend-stage" "public"
fi

# 3. Layer: server-src
echo "==> [3/6] Layer: server-src"
mkdir -p "${STAGING_DIR}/server-src-stage/server"
rsync -a \
  --exclude "node_modules" \
  --exclude "storage" \
  --exclude "public" \
  --exclude ".env*" \
  --exclude "__tests__" \
  "${ROOT_DIR}/server/" "${STAGING_DIR}/server-src-stage/server/"
SERVER_SRC_FP="$(tree_fingerprint "${STAGING_DIR}/server-src-stage/server")"
PRISMA_SCHEMA_HASH="$(shasum -a 256 "${ROOT_DIR}/server/prisma/schema.prisma" | awk '{print $1}')"
if REUSED="$(try_reuse_component "server-src" "${SERVER_SRC_FP}")"; then
  echo "    Reusing unchanged server-src layer (${SERVER_SRC_FP:0:12})"
  record_component "server-src" "${REUSED}"
else
  package_layer "server-src" "${SERVER_SRC_FP}" "server" "overlay" "${STAGING_DIR}/server-src-stage" "server"
fi

# 4. Layer: server-deps
echo "==> [4/6] Layer: server-deps"
SERVER_DEPS_FP="$(deps_fingerprint "${ROOT_DIR}/server")"
if REUSED="$(try_reuse_component "server-deps" "${SERVER_DEPS_FP}")"; then
  echo "    Reusing unchanged server-deps layer (${SERVER_DEPS_FP:0:12})"
  record_component "server-deps" "${REUSED}"
else
  mkdir -p "${STAGING_DIR}/server-deps-stage"
  cp "${ROOT_DIR}/server/package.json" "${STAGING_DIR}/server-deps-stage/"
  [ -f "${ROOT_DIR}/server/yarn.lock" ] && cp "${ROOT_DIR}/server/yarn.lock" "${STAGING_DIR}/server-deps-stage/"
  cd "${STAGING_DIR}/server-deps-stage"
  yarn install --production --frozen-lockfile || yarn install --production
  rm -rf "${STAGING_DIR}/server-deps-stage/node_modules/.prisma"
  package_layer "server-deps" "${SERVER_DEPS_FP}" "server/node_modules" "directory" "${STAGING_DIR}/server-deps-stage" "node_modules"
fi

# 5. Layer: collector-src
echo "==> [5/6] Layer: collector-src"
mkdir -p "${STAGING_DIR}/collector-src-stage/collector"
rsync -a \
  --exclude "node_modules" \
  --exclude "storage" \
  --exclude "hotdir" \
  --exclude ".env*" \
  --exclude "__tests__" \
  "${ROOT_DIR}/collector/" "${STAGING_DIR}/collector-src-stage/collector/"
COLLECTOR_SRC_FP="$(tree_fingerprint "${STAGING_DIR}/collector-src-stage/collector")"
if REUSED="$(try_reuse_component "collector-src" "${COLLECTOR_SRC_FP}")"; then
  echo "    Reusing unchanged collector-src layer (${COLLECTOR_SRC_FP:0:12})"
  record_component "collector-src" "${REUSED}"
else
  package_layer "collector-src" "${COLLECTOR_SRC_FP}" "collector" "overlay" "${STAGING_DIR}/collector-src-stage" "collector"
fi

# 6. Layer: collector-deps
echo "==> [6/6] Layer: collector-deps"
COLLECTOR_DEPS_FP="$(deps_fingerprint "${ROOT_DIR}/collector")"
if REUSED="$(try_reuse_component "collector-deps" "${COLLECTOR_DEPS_FP}")"; then
  echo "    Reusing unchanged collector-deps layer (${COLLECTOR_DEPS_FP:0:12})"
  record_component "collector-deps" "${REUSED}"
else
  mkdir -p "${STAGING_DIR}/collector-deps-stage"
  cp "${ROOT_DIR}/collector/package.json" "${STAGING_DIR}/collector-deps-stage/"
  [ -f "${ROOT_DIR}/collector/yarn.lock" ] && cp "${ROOT_DIR}/collector/yarn.lock" "${STAGING_DIR}/collector-deps-stage/"
  cd "${STAGING_DIR}/collector-deps-stage"
  yarn install --production --frozen-lockfile || yarn install --production
  package_layer "collector-deps" "${COLLECTOR_DEPS_FP}" "collector/node_modules" "directory" "${STAGING_DIR}/collector-deps-stage" "node_modules"
fi

PUBLISHED_AT="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

# Write latest.json (schema v2)
node -e '
  const fs = require("fs");
  const components = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  const manifest = {
    schemaVersion: 2,
    version: process.argv[2],
    arch: process.argv[3],
    publishedAt: process.argv[4],
    minAppVersion: process.argv[5],
    dmgUrl: process.argv[6],
    prismaSchemaHash: process.argv[7],
    components
  };
  fs.writeFileSync(process.argv[8], JSON.stringify(manifest, null, 2) + "\n");
' \
  "${COMPONENTS_TMP}" \
  "${VERSION}" \
  "darwin-${RUNTIME_ARCH}" \
  "${PUBLISHED_AT}" \
  "${MIN_APP_VERSION}" \
  "${DMG_URL}" \
  "${PRISMA_SCHEMA_HASH}" \
  "${OUT_DIR}/latest.json"

rm -rf "${STAGING_DIR}"

echo "==> Done!"
echo "    Manifest: ${OUT_DIR}/latest.json"
ls -lh "${OUT_DIR}"/layer-*.tar.gz 2>/dev/null || echo "    (All layers reused from previous release)"
