# SideFX website — production container for Azure App Service (Web App for Containers).
# Zero runtime dependencies: no npm install, no build step. The image is just Node + the app files.
#
#   az acr build --registry <acr> --image sidefx/website:<tag> --build-arg BUILD_ID=<tag> .
#
# The base image is pinned by digest so the same commit always builds the same image.
# To take Node/Alpine security updates, bump the digest deliberately:
#   docker buildx imagetools inspect node:24-alpine   (or read the digest from an `az acr build` log)
FROM node:24-alpine@sha256:a34ab6d7f6f4813f4d0c5469d74685604b962fbdbf5793a7bc7b4998ecb867c8

# Identifies the running image; reported by /healthz so deploys can confirm the new container is live.
ARG BUILD_ID=dev

ENV NODE_ENV=production \
    PORT=8080 \
    DATA_DIR=/app/data \
    BUILD_ID=${BUILD_ID}

WORKDIR /app

COPY package.json server.js ./
COPY src ./src
COPY public ./public

# Local file store fallback (used only when Azure Table Storage is not configured).
RUN mkdir -p /app/data && chown node:node /app/data

USER node
EXPOSE 8080

CMD ["node", "server.js"]
