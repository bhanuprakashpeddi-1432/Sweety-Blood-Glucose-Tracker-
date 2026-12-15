FROM node:22-bookworm
WORKDIR /app
COPY package*.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund
COPY client ./client
RUN npm run build
COPY api.mjs auth.mjs db.mjs server.mjs seed.mjs cache.mjs reminders.mjs ./
USER node
CMD ["sh","-c","npm run db:deploy && exec node server.mjs"]
