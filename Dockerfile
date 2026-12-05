FROM node:22-slim AS builder

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY . .
RUN npm run build

FROM node:22-slim

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY package.json package-lock.json* ./
RUN npm install --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY server.ts serverNpcSim.ts ./
COPY src/game/impactSystem.ts src/game/multiplayerTypes.ts src/game/maps.ts src/game/physics.ts ./src/game/
COPY src/utils/assetUrl.ts ./src/utils/

EXPOSE 3000

CMD ["npm", "start"]

