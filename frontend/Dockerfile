FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY shared/package.json ./shared/package.json
RUN npm ci

COPY --chown=node:node frontend ./frontend
COPY --chown=node:node shared ./shared
RUN npm run build --workspace=shared

USER node

EXPOSE 4200

CMD ["npm", "start", "--workspace=frontend", "--", "--host", "0.0.0.0", "--proxy-config", "proxy.docker.conf.json"]
