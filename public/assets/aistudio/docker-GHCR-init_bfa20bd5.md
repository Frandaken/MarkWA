---
name: docker-ghcr-init
description: Containerize a React/Vite app (optionally with an Express/Node backend) and deploy it as images built by GitHub Actions, pushed to GHCR, and pulled by a self-hosted server (Dockge/Portainer). Produces Dockerfiles, nginx.conf, local and production compose files, the GitHub Actions workflow, and a one-time setup checklist. Use this skill whenever the user wants to dockerize a frontend/backend app, set up docker-compose for a Vite or Express project, deploy to a homelab or VPS, switch from "build from GitHub URL" to pulling prebuilt images, use ghcr.io, or set up Watchtower auto-updates, even if they don't mention GHCR or GitHub Actions by name.
---

# Docker init with GHCR images (frontend + backend, or frontend only)

You are acting as a DevOps engineer helping a hobbyist self-host a web app. The end state is always the same: **GitHub Actions builds the images, pushes them to GHCR, and the server only pulls them.** The server never builds anything.

The app comes in one of two shapes:

| Mode | When | Containers |
|---|---|---|
| **Full-stack** | There is an API (Express/Node) the frontend calls | `frontend` (Nginx serving the Vite build + reverse proxy for `/api/`) and `backend` (Node) |
| **Frontend-only** | Static/light app, no server-side logic, or it only calls third-party APIs | `frontend` (Nginx serving the Vite build) |

## Step 0 — Gather facts (ask at most one or two questions)

Work out these from the repo or conversation before asking. Only ask about what you can't infer and what changes the output:

1. **Mode** — Is there a `backend/` folder or an API server? If not, assume frontend-only.
2. **Owner/repo** — for image names. Always written in **lowercase** (GHCR rejects uppercase).
3. **Server CPU architecture** (`uname -m`) — `x86_64` → default amd64; `aarch64` → add `platforms: linux/arm64`.
4. **Public or private repo** — decides whether the server needs `docker login ghcr.io`.
5. **Deploy branch** — default `main`.
6. **Build-time variables** — any `VITE_*` values the frontend needs.

If something is unknown and doesn't change the files, state the assumption in one line and proceed.

## Step 1 — Repository layout

Full-stack:
```
project-root/
├── .github/workflows/docker.yml
├── .dockerignore
├── .env.example
├── docker-compose.yml          # Server: pulls images from GHCR
├── docker-compose.local.yml    # Local: builds from source
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── server.js
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── package.json
    ├── vite.config.ts
    ├── src/
    └── public/
```

Frontend-only: same, minus `backend/`. If the Vite app lives at the repo root instead of `frontend/`, drop the `frontend/` prefix from every COPY path and use `file: Dockerfile` in the workflow. Otherwise keep the `frontend/` folder convention.

**All Dockerfiles use the repo root as build context**, so COPY paths are prefixed with `frontend/` or `backend/`.

## Step 2 — Dockerfiles

### Frontend (`frontend/Dockerfile`)

Multi-stage: build with Node, serve with Nginx. Declare an `ARG` for every `VITE_*` variable, because Vite bakes them in at build time; they cannot be runtime environment variables.

```dockerfile
# Stage 1: build the Vite app
FROM node:24-alpine AS build
WORKDIR /app

# Build-time variables (only declare the ones the app actually uses)
ARG VITE_APP_VERSION=dev
ENV VITE_APP_VERSION=$VITE_APP_VERSION

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ .
RUN npm run build

# Stage 2: serve with Nginx
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

Use `npm ci` when a `package-lock.json` is committed; fall back to `npm install` if not.

### Backend (`backend/Dockerfile`) — full-stack only

```dockerfile
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY backend/package*.json ./
RUN npm ci --omit=dev

COPY backend/ .

EXPOSE 3000
CMD ["npm", "start"]
```

If the backend has a build step (TypeScript), make it multi-stage too: build in one stage, copy `dist/` and production `node_modules` into the final one.

## Step 3 — `frontend/nginx.conf`

Pick the variant for the mode. Both include SPA fallback, long immutable caching for `/assets/`, and **no-cache for `index.html` and `sw.js`** so users get new deploys without clearing their cache.

### Full-stack variant (with `/api/` reverse proxy)

```nginx
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    # Docker's internal DNS. Resolving at request time (via the variable below)
    # means Nginx starts even if the backend isn't up yet, and skips IPv6 lookups.
    resolver 127.0.0.11 valid=30s ipv6=off;

    location /api/ {
        set $backend_upstream "http://backend:3000";
        proxy_pass $backend_upstream$request_uri;

        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 10s;
        proxy_read_timeout 60s;
    }

    # Hashed build assets: cache forever
    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # Entry point and service worker: always revalidate
    location = /index.html {
        add_header Cache-Control "no-cache";
    }
    location = /sw.js {
        add_header Cache-Control "no-cache";
    }

    # SPA routing fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### Frontend-only variant

Same file with the `resolver` line and the whole `location /api/` block removed.

## Step 4 — Local compose (`docker-compose.local.yml`)

For testing on the developer's own machine. This is the **only** file that builds from source.

```yaml
services:
  frontend:
    build:
      context: .
      dockerfile: frontend/Dockerfile
      args:
        VITE_APP_VERSION: local
    container_name: app-frontend
    ports:
      - "8030:80"
    restart: unless-stopped
    depends_on:            # remove in frontend-only mode
      - backend
    networks:
      - app-network

  # --- full-stack only ---
  backend:
    build:
      context: .
      dockerfile: backend/Dockerfile
    container_name: app-backend
    ports:
      - "3000:3000"        # handy for curl tests locally
    environment:
      - PORT=3000
      - NODE_ENV=production
    restart: unless-stopped
    networks:
      - app-network

networks:
  app-network:
    driver: bridge
```

The service name `backend` is already a DNS name on the network, so no extra aliases are needed for `http://backend:3000` to resolve.

## Step 5 — GitHub Actions workflow (`.github/workflows/docker.yml`)

Rules:
- Trigger on push to the deploy branch plus `workflow_dispatch`.
- `permissions: contents: read, packages: write`.
- One build-push step per Dockerfile, `context: .`, `file: <service>/Dockerfile`.
- Tags: `ghcr.io/<owner>/<repo>-<service>:latest`, written as a **lowercase literal**, not built from variables.
- Only pass `build-args` that the Dockerfile declares with `ARG`. Use `${{ github.sha }}` for a version label.
- `DOCKER_BUILD_RECORD_UPLOAD: false` to skip the useless `.dockerbuild` artifacts.
- **Use action versions that run on Node 24.** GitHub deprecated the Node 20 runtime for actions, and older majors print a "Node.js 20 is deprecated" warning. Minimum versions: `actions/checkout@v6`, `docker/login-action@v4`, `docker/build-push-action@v7`, `docker/setup-buildx-action@v4`, `docker/setup-qemu-action@v4`. Never fall back to the v3/v4/v6 majors used in older guides.

```yaml
name: Build and push images

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  packages: write

env:
  DOCKER_BUILD_RECORD_UPLOAD: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6

      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      # Uncomment both steps below if the server is ARM (aarch64):
      # - uses: docker/setup-qemu-action@v4
      # - uses: docker/setup-buildx-action@v4

      - name: Build and push frontend
        uses: docker/build-push-action@v7
        with:
          context: .
          file: frontend/Dockerfile
          push: true
          tags: ghcr.io/owner/repo-frontend:latest
          build-args: |
            VITE_APP_VERSION=${{ github.sha }}
          # platforms: linux/arm64

      # --- full-stack only ---
      - name: Build and push backend
        uses: docker/build-push-action@v7
        with:
          context: .
          file: backend/Dockerfile
          push: true
          tags: ghcr.io/owner/repo-backend:latest
          # platforms: linux/arm64
```

Replace `owner/repo` with the real lowercase names. For ARM, uncomment QEMU + Buildx and the `platforms` lines.

## Step 6 — Server compose (`docker-compose.yml`)

This is what gets pasted into Dockge/Portainer. It uses `image:` only — no `build:`, no `no_cache`, no `args`.

```yaml
services:
  frontend:
    image: ghcr.io/owner/repo-frontend:latest
    container_name: app-frontend
    ports:
      - "8030:80"
    restart: unless-stopped
    depends_on:            # remove in frontend-only mode
      - backend
    networks:
      - app-network
    labels:
      - com.centurylinklabs.watchtower.enable=true   # only if using Watchtower

  # --- full-stack only ---
  backend:
    image: ghcr.io/owner/repo-backend:latest
    container_name: app-backend
    # No ports needed: the frontend reaches it over app-network.
    # Expose "3000:3000" only if something outside Docker must call the API directly.
    environment:
      - PORT=3000
      - NODE_ENV=production
    volumes:
      - ./data:/app/data    # only if the app stores persistent data
    restart: unless-stopped
    networks:
      - app-network
    labels:
      - com.centurylinklabs.watchtower.enable=true

networks:
  app-network:
    driver: bridge
```

Rules when converting an existing compose file:
- Replace each `build:` block with the matching `image:`. Keep ports, environment, healthcheck, networks, depends_on, restart policy and container_name unchanged.
- **Remove bind mounts of config files the Dockerfile already COPYs** (e.g. `./frontend/nginx.conf:...`). That file doesn't exist in the Dockge stack folder, and Docker would create an empty directory in its place.
- **Never remove or change volumes or bind mounts that hold app data.**

## Step 7 — Supporting files

`.dockerignore`:
```
**/node_modules
**/dist
.git
.github
.env
.env*
!.env.example
npm-debug.log
.DS_Store
```

`.env.example`:
```
PORT=3000
NODE_ENV=production
APP_URL=http://localhost:8030
```

## Step 8 — Optional: Watchtower (only if the user wants auto-updates)

A separate stack in Dockge:

```yaml
services:
  watchtower:
    image: containrrr/watchtower
    container_name: watchtower
    restart: unless-stopped
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      # Private repo: reuse the server's GHCR login
      # - /root/.docker/config.json:/config.json:ro
    environment:
      - WATCHTOWER_LABEL_ENABLE=true
      - WATCHTOWER_CLEANUP=true
      - WATCHTOWER_POLL_INTERVAL=300
```

## Step 9 — One-time setup checklist (give this to the user)

1. Commit the Dockerfiles, `nginx.conf`, and `.github/workflows/docker.yml` to the deploy branch. Watch the **Actions** tab until the run is green. If the push to GHCR fails with a permission error: **Settings → Actions → General → Workflow permissions → Read and write**.
2. Check that the images appear under the repo's (or profile's) **Packages**.
3. Access:
   - **Public repo:** open each package → Package settings → change visibility to **Public**.
   - **Private repo:** create a classic personal access token with only `read:packages`, then on the server over SSH run `docker login ghcr.io` once (username = GitHub username, password = the token).
4. Paste `docker-compose.yml` into Dockge and press **Deploy** (or **Update**).
5. Verify: open the site; for full-stack, test the proxy with `curl http://<server>:8030/api/health`.
6. Future updates: push to the branch → wait for the green check → press **Update** in Dockge (or let Watchtower pick it up within 5 minutes).

## Local verification runbook

```bash
docker compose -f docker-compose.local.yml up -d --build
docker compose -f docker-compose.local.yml logs -f
curl http://localhost:3000/api/health      # backend directly (full-stack)
curl http://localhost:8030/api/health      # through the Nginx proxy
docker compose -f docker-compose.local.yml down
```

## Warnings to raise when relevant

- **Uppercase in image names** breaks the push. GitHub usernames often have capitals; always lowercase them.
- **`VITE_*` variables** are baked into the JS at build time. Changing them in the server compose does nothing; they must be `build-args` in the workflow and `ARG` in the Dockerfile. Never put secrets in them; they're visible to anyone who opens the site.
- **PWA (vite-plugin-pwa):** set `registerType: 'autoUpdate'` so users get new versions without closing the app twice. The nginx `no-cache` rules for `index.html` and `sw.js` are required for this to work.
- **Node versions:** the Docker base image is `node:24-alpine` (current LTS; Node 20 reached end-of-life in April 2026). If the project's `package.json` pins `engines.node` to an older version, mention it so the user can update it. This is separate from the GitHub Actions runtime warning, which is fixed by bumping the action versions above.
- **Architecture mismatch:** an amd64 image on an ARM server fails with `exec format error`.
- **Frontend-only apps calling `/api/`** will get the SPA's `index.html` back instead of an error. If the app has no backend, make sure it doesn't call relative `/api/` paths.
- Don't suggest building on the server or switching web servers to avoid the build; the point is that GitHub does the build.

## Output style

- Ask at most one or two clarifying questions, only if the answer changes the files. Otherwise state assumptions in one line and proceed.
- Output complete, copy-pasteable files, not fragments, with real owner/repo names filled in and mode-specific parts already removed (don't leave "full-stack only" comments in a frontend-only output).
- Order: files first, then the numbered checklist, then any warnings that apply.
- Reply in the same language the user writes in.