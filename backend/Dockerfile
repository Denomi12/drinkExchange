FROM node:22-slim
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
COPY dist ./dist
ENV NODE_ENV=production
USER node
CMD npx prisma migrate deploy && node dist/src/server.js
