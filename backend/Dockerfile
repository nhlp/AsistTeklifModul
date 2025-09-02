# YEREL GELİŞTİRME İÇİN BACKEND DOCKERFILE
FROM mcr.microsoft.com/dotnet/sdk:8.0
WORKDIR /app

# Hot-reload (anlık değişiklik) özelliğini kullanabilmek için bu paketler gerekli.
RUN dotnet tool install -g dotnet-watch

# Proje dosyalarını kopyalamaya gerek yok, volume ile bağlayacağız.

# Konteyner çalıştığında 'dotnet watch' komutunu tetikle.
# Bu, kod değişikliklerinde uygulamayı otomatik olarak yeniden başlatır.
ENTRYPOINT ["dotnet", "watch", "run", "--urls", "http://+:8080"]
