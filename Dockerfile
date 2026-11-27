FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 OSTAD_DB_PATH=/data/ostad.sqlite PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S ostad && adduser -S ostad -G ostad && mkdir /data && chown ostad /data
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER ostad
VOLUME /data
EXPOSE 3000
CMD ["node", "server.js"]
