FROM node:24-slim
WORKDIR /app
COPY package.json server.js ./
COPY public/ ./public/
ENV NODE_ENV=production DATA_DIR=/data
CMD ["node","server.js"]
