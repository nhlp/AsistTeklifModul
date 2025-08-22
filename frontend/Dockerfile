
# Geliştirme ortamı için Node.js'i temel alıyoruz.
FROM node:20-alpine

# Çalışma dizinini /app olarak ayarlıyoruz.
WORKDIR /app

# Önce package.json'ı kopyalayıp bağımlılıkları yüklüyoruz.
# Bu, Docker'ın katman önbelleğini verimli kullanmasını sağlar.
COPY package*.json ./
RUN npm install

# Not: Geri kalan kodları kopyalamıyoruz.
# Çünkü docker-compose.yml'deki "volume" ayarı,
# yerel klasörümüzü bu klasöre zaten bağlayacak.

# Vite'ın geliştirme sunucusunun kullandığı portu dışarıya açıyoruz.
EXPOSE 5173

# Konteynerin varsayılan olarak ne yapacağını belirtiyoruz.
# docker-compose.yml'deki "command" bu satırı ezecektir.
CMD ["npm", "run", "dev", "--", "--host"]

# --- Derleme Aşaması (Build Stage) ---
# # Node.js'in 20. versiyonunu temel alan bir imaj kullanıyoruz.
# FROM node:20-alpine AS build
# WORKDIR /app

# # package.json ve package-lock.json dosyalarını kopyala.
# COPY package*.json ./
# # Bağımlılıkları yükle.
# RUN npm install

# # Projenin geri kalan tüm dosyalarını kopyala.
# COPY . .
# # Projeyi "build" et. Bu komut, production için optimize edilmiş statik HTML, CSS, JS dosyaları oluşturur.
# RUN npm run build

# # --- Sunum Aşaması (Serve Stage) ---
# # Web sunucusu olarak çok hafif olan Nginx'i temel alan bir imaj kullanıyoruz.
# FROM nginx:stable-alpine
# # Derleme aşamasında oluşturulan statik dosyaları (/app/dist klasöründekileri) Nginx'in sunum yapacağı klasöre kopyala.
# COPY --from=build /app/dist /usr/share/nginx/html

# # Nginx'in 80 portunu dışarıya aç. Docker Compose'da bunu 5173'e yönlendireceğiz.
# EXPOSE 80
# # Konteyner başladığında Nginx'i başlat.
# CMD ["nginx", "-g", "daemon off;"]