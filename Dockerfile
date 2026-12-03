FROM node:22-slim
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
RUN npm install --ignore-scripts --no-audit --no-fund
COPY . .
RUN npm run build
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0 TZ=Europe/Amsterdam DATABASE_URL=file:/data/freshchoi.db
VOLUME /data
EXPOSE 3000
CMD ["sh","-c","mkdir -p /data && if [ ! -s /data/freshchoi.db ]; then npx prisma db push --skip-generate && npx tsx prisma/seed.ts; fi && node .output/server/index.mjs"]
