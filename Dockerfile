# syntax=docker/dockerfile:1

# ---- Build Angular (salida SPA estatica en dist/ideal-casa-frontend/browser) ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- Runtime: nginx que sirve la SPA y hace de proxy a /api/v1 ----
FROM nginx:1.27-alpine AS runtime
# BACKEND_URL la sustituye el entrypoint oficial (envsubst) en el arranque.
ENV BACKEND_URL=http://backend:3000
ENV NGINX_ENVSUBST_FILTER=BACKEND_URL
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/ideal-casa-frontend/browser /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO /dev/null http://127.0.0.1/healthz || exit 1
