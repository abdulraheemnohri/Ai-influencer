FROM node:24.12-alpine

RUN apk add --no-cache libc6-compat

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build

RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 3000
VOLUME ["/app/data"]

CMD ["node_modules/.bin/tsx", "server.ts"]
