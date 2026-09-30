FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY shared/package.json ./shared/package.json
RUN npm ci

COPY --chown=node:node backend ./backend
COPY --chown=node:node shared ./shared
RUN npm run build --workspace=shared && chown -R node:node backend shared

USER node

EXPOSE 3000

CMD ["npm", "run", "start:dev", "--workspace=backend"]
