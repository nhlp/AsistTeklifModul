# Geliştirme için resmi bir Node.js imajını temel alıyoruz.
# Alpine versiyonları daha küçük ve hafiftir.
FROM node:20-alpine

# Container içindeki çalışma dizinini /app olarak ayarlıyoruz.
WORKDIR /app

# package.json ve package-lock.json dosyalarını kopyalıyoruz.
# Bu sayede, sadece bağımlılıklar değiştiğinde 'npm install' yeniden çalışır.
COPY package*.json ./

# Gerekli tüm npm paketlerini kuruyoruz.
RUN npm install

# NOT: Geliştirme ortamında kodlar `volumes` ile doğrudan bağlanacağı için
# 'COPY . .' komutuna gerek yoktur. Bu, performansı artırır.

# Vite'nin kullandığı 5173 portunu dış dünyaya açıyoruz.
EXPOSE 5173

# Container çalıştığında 'npm run dev' komutunu çalıştırıyoruz.
# '--host' bayrağı, geliştirme sunucusunun container dışından erişilebilir olmasını sağlar.
CMD ["npm", "run", "dev", "--", "--host"]

