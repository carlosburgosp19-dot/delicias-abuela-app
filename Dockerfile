FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Variables públicas que Vite incluye en la web al compilar
ARG VITE_SITE_URL
ARG VITE_GA_MEASUREMENT_ID
ARG VITE_GOOGLE_SITE_VERIFICATION
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/server ./server
RUN mkdir -p /app/server/data
EXPOSE 3001
CMD ["node", "server/index.js"]
