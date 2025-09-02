# YEREL GELİŞTİRME İÇİN FRONTEND DOCKERFILE
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install

# Geliştirme sunucusunu başlat.
CMD ["npm", "run", "dev", "--", "--host"]
