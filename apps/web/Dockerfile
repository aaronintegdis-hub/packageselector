# syntax=docker/dockerfile:1
FROM node:20-alpine
WORKDIR /repo
COPY package.json pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN corepack enable && corepack prepare pnpm@9.11.0 --activate
RUN pnpm install --frozen-lockfile=false
COPY . .
EXPOSE 3000
CMD ["pnpm", "--filter", "@acme/web", "dev"]
