# Build the client, then run one Node server that serves API, /ws and the built client.
FROM node:22-alpine AS client
WORKDIR /app
COPY server/src/services ./server/src/services
COPY client ./client
RUN cd client && npm ci && npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev
COPY server ./server
COPY --from=client /app/client/dist ./client/dist
EXPOSE 3000
CMD ["node", "server/src/index.js"]
