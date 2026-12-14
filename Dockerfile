# Token Tots — single-service production image.
# Builds the React client, then runs the Express server with SERVE_CLIENT=true
# serving client/dist + /api + /ws from one origin (see docs/DEPLOY.md).

FROM node:22-alpine AS build
WORKDIR /app
COPY client/package.json client/package-lock.json ./client/
RUN cd client && npm ci
COPY client ./client
RUN cd client && npm run build

FROM node:22-alpine
ENV NODE_ENV=production \
    SERVE_CLIENT=true \
    PORT=3001
WORKDIR /app
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev
COPY server ./server
COPY --from=build /app/client/dist ./client/dist
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1 || exit 1
CMD ["node", "server/src/index.js"]
