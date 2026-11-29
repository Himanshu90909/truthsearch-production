# Self-contained deployment: builds the Vite client and bundles the Express
# server, then serves both from one Node process on $PORT (default 7860 for
# HuggingFace Spaces). A PostgreSQL DATABASE_URL is required in production.
FROM node:22-bookworm-slim

WORKDIR /app
RUN corepack enable

COPY . .

RUN pnpm install --frozen-lockfile
RUN pnpm build

ENV NODE_ENV=production
ENV PORT=7860
EXPOSE 7860

CMD ["node", "dist/index.js"]
