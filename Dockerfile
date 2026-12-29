# The web page on a server. Needs: APP_PASSWORD, ANTHROPIC_API_KEY, ELEVENLABS_API_KEY, and a disk at /data.
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
ENV CHROME_PATH=/usr/bin/chromium HOST=0.0.0.0 DATA_DIR=/data RENDER_TABS=3 NODE_ENV=production
EXPOSE 4600
CMD ["node", "src/server.mjs"]
