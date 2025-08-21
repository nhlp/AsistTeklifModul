# --- Derleme Aşaması (Build Stage) ---
# Node.js'in 20. versiyonunu temel alan bir imaj kullanıyoruz.
FROM node:20-alpine AS build
WORKDIR /app

# package.json ve package-lock.json dosyalarını kopyala.
COPY package*.json ./
# Bağımlılıkları yükle.
RUN npm install

# Projenin geri kalan tüm dosyalarını kopyala.
COPY . .
# Projeyi "build" et. Bu komut, production için optimize edilmiş statik HTML, CSS, JS dosyaları oluşturur.
RUN npm run build

# --- Sunum Aşaması (Serve Stage) ---
# Web sunucusu olarak çok hafif olan Nginx'i temel alan bir imaj kullanıyoruz.
FROM nginx:stable-alpine
# Derleme aşamasında oluşturulan statik dosyaları (/app/dist klasöründekileri) Nginx'in sunum yapacağı klasöre kopyala.
COPY --from=build /app/dist /usr/share/nginx/html

# Nginx'in 80 portunu dışarıya aç. Docker Compose'da bunu 5173'e yönlendireceğiz.
EXPOSE 80
# Konteyner başladığında Nginx'i başlat.
CMD ["nginx", "-g", "daemon off;"]