# KS1 maths practice — the whole game is one static HTML file, so the image is just that file
# and BusyBox's web server: a few megabytes, no Node, no Python.
#
#   podman build -t ks1-maths .
#   podman run --rm -p 8380:8380 ks1-maths
#   # then open http://<host>:8380/ on the tablet

# --- build: install from the lockfile and bundle dist/index.html ----------------------------
FROM docker.io/library/node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts: nothing here needs an install script (esbuild's binary comes from its
# platform package), and no browser is downloaded for the smoke-test tooling.
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY tsconfig.json build.ts ./
COPY avatars ./avatars
COPY src ./src
RUN node build.ts

# --- run: serve the game, and the reactions preview page ------------------------------------
FROM docker.io/library/busybox:stable
COPY --from=build /app/dist/index.html /www/index.html
# The reactions preview, for trying new animal animations on the tablet. Not linked from the game.
COPY --from=build /app/dist/avatars.html /www/avatars.html
USER 65534:65534
EXPOSE 8380
# -f: stay in the foreground; -v: log requests to stdout.
CMD ["httpd", "-f", "-v", "-p", "8380", "-h", "/www"]
