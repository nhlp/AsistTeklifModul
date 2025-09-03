FROM node:20-alpine
WORKDIR /app

# package.json'ı kopyala ve install et
COPY package*.json ./
RUN npm install

EXPOSE 5173
CMD ["npm", "run", "dev"]