# syntax=docker/dockerfile:1
# ECHO realtime (Colyseus world server). Build from the repo ROOT as context:
#   docker build -f apps/realtime/Dockerfile -t echo-realtime .
#   docker run -p 2567:2567 echo-realtime
# Hosts that inject $PORT (Railway/Render/Fly) work out of the box.
#
# Five workspaces go in: @echo/shared (the rules both sides keep), @echo/planet (the village rooms walk
# an echo through the planet's moments and clock, DECISIONS C104), @echo/brain and @echo/sim (an echo plays
# the body it keeps as it has learned its person, in a village without a screen, C119) and the server itself.
# The shared networks a copy can be for go in from where the web app serves them, so the two are of one
# commit; `src/mind.ts` looks for them at the same place from `src` and from `dist`. Node 22, as the repo's
# `engines` asks.

FROM node:22-slim AS build
WORKDIR /app
# Manifests first for cached installs.
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY packages/planet/package.json packages/planet/package.json
COPY packages/brain/package.json packages/brain/package.json
COPY packages/sim/package.json packages/sim/package.json
COPY apps/realtime/package.json apps/realtime/package.json
RUN npm ci
# Sources, then build the workspace deps and the server.
COPY packages/shared packages/shared
COPY packages/planet packages/planet
COPY packages/brain packages/brain
COPY packages/sim packages/sim
COPY apps/realtime apps/realtime
RUN npm run build -w @echo/shared && npm run build -w @echo/planet && npm run build -w @echo/brain && npm run build -w @echo/sim && npm run build -w @echo/realtime

FROM node:22-slim AS run
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/packages/shared ./packages/shared
COPY --from=build /app/packages/planet ./packages/planet
COPY --from=build /app/packages/brain ./packages/brain
COPY --from=build /app/packages/sim ./packages/sim
COPY --from=build /app/apps/realtime ./apps/realtime
COPY apps/web/public/brain ./apps/web/public/brain
# Curated NPC roster (offline fallback when Supabase isn't configured).
COPY db ./db
EXPOSE 2567
CMD ["node", "apps/realtime/dist/index.js"]
