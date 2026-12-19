# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV BACKEND_URL=http://backend:3000
COPY --from=build /app/dist/ideal-casa-frontend ./dist/ideal-casa-frontend
COPY --from=build /app/package.json ./package.json
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1:4000/ || exit 1
CMD ["node", "dist/ideal-casa-frontend/server/server.mjs"]
