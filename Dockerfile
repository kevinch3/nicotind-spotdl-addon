# The spotDL acquisition addon — NicotinD acquisition addon protocol v1.
FROM oven/bun:1.3.14

# spotDL needs Python + ffmpeg; it drives yt-dlp under the hood, which needs a JS
# runtime (Deno) to solve YouTube's player-signature challenges and the bgutil
# PO-token provider plugin to fetch tokens from the pot-provider sidecar. Pin the
# provider plugin to the sidecar image (mirror the monorepo's BGUTIL_VERSION).
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-pip ffmpeg ca-certificates curl unzip \
  && rm -rf /var/lib/apt/lists/*

# Deno — spotDL's embedded yt-dlp needs a JS runtime for signature challenges.
RUN curl -fsSL https://deno.land/install.sh | DENO_INSTALL=/usr/local sh

# YTDLP_VERSION is resolved from PyPI by CI at build time (ci.yml "Resolve
# yt-dlp version") and passed as a build-arg. It used to be "unpinned (latest)"
# — but `pip install yt-dlp` in a Dockerfile is Docker-layer-cached, so a
# rebuild reused a six-week-old layer while YouTube had moved on: every media
# fetch 403'd and a 100-track playlist landed 1 (NicotinD #588). A version in
# the layer's command line is what makes the cache key move with PyPI, and the
# build log now states which yt-dlp shipped. spotDL itself stays unpinned (it
# drives this yt-dlp). BGUTIL_VERSION pins the provider plugin to the
# pot-provider sidecar image (same default as the monorepo; override to move
# both in lockstep).
ARG YTDLP_VERSION
ARG BGUTIL_VERSION=1.3.1
RUN test -n "${YTDLP_VERSION}" || { echo "YTDLP_VERSION build-arg is required (see ci.yml)"; exit 1; } \
  && pip3 install --no-cache-dir --break-system-packages --upgrade \
  spotdl \
  "yt-dlp==${YTDLP_VERSION}" \
  "bgutil-ytdlp-pot-provider==${BGUTIL_VERSION}"

WORKDIR /app
COPY package.json bun.lock bunfig.toml tsconfig.json ./
RUN bun install --frozen-lockfile --production
COPY src ./src

ENV SPOTDL_ADDON_BINARY=spotdl \
    SPOTDL_ADDON_DOWNLOADS_DIR=/data/downloads \
    SPOTDL_ADDON_PORT=8587

EXPOSE 8587

# Last, so a new commit does not invalidate the layers above. Shown on the
# Plugins page status panel (src/build-info.ts).
ARG ADDON_BUILD_COMMIT=""
ENV ADDON_BUILD_COMMIT=${ADDON_BUILD_COMMIT}

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD curl -fsS "http://127.0.0.1:${SPOTDL_ADDON_PORT}/addon/v1/health" | grep -q '"ok":true' || exit 1

CMD ["bun", "run", "src/main.ts"]
