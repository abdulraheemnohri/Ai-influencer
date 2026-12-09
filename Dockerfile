FROM node:24.12-alpine

RUN apk add --no-cache libc6-compat

WORKDIR /app
ENV PORT=3000
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
ARG GEMINI_API_KEY=ci-placeholder
ARG APP_URL=http://localhost:3000

COPY package.json ./
# The repository currently has no committed npm lockfile; install build-time dev dependencies explicitly.
ENV NODE_ENV=development
RUN npm install --include=dev --no-audit --no-fund

COPY . .
ENV NODE_ENV=production
RUN GEMINI_API_KEY="$GEMINI_API_KEY" APP_URL="$APP_URL" npm run build

RUN mkdir -p /app/data /app/.next/cache && chown -R node:node /app/data /app/.next
USER node

EXPOSE 3000
VOLUME ["/app/data"]

CMD ["node_modules/.bin/tsx", "server.ts"]
