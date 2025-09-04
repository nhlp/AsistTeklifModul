# 1. Adım: Temel olarak .NET 8 SDK imajını kullan.
FROM mcr.microsoft.com/dotnet/sdk:8.0

# 2. Adım: Container içindeki çalışma dizinini ayarla.
WORKDIR /app

# 3. Adım: Sadece .csproj dosyasını kopyala. Bu, Docker'ın katman önbelleğini
# akıllıca kullanmasını sağlar. Sadece bağımlılıklar değiştiğinde
# 'dotnet restore' adımı yeniden çalışır.
# DÜZELTME: Dosya adını doğrudan belirterek belirsizliği ortadan kaldırıyoruz.
COPY Renev.Api.csproj .

# 4. Adım: Projenin tüm NuGet bağımlılıklarını geri yükle.
RUN dotnet restore

# 5. Adım: Projenin geri kalan tüm dosyalarını kopyala.
# Geliştirme ortamında bu dosyalar `volumes` ile ezilecek,
# ama bu satır imajın tek başına da çalışabilir olmasını sağlar.
COPY . .

# 6. Adım: Uygulamanın çalışacağı portu belirt.
EXPOSE 8080

# NOT: CMD komutu, docker-compose.yml dosyasındaki 'command' tarafından
# ezildiği için geliştirme Dockerfile'ında zorunlu değildir. Bu yapı,
# 'dotnet watch run' komutunun çalışmasını sağlar.

