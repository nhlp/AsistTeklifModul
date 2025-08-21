# --- Derleme Aşaması (Build Stage) ---
# .NET 8 SDK'sını içeren bir imajı temel alıyoruz. Bu imaj, kodu derlemek için gerekli araçları içerir.
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Proje dosyalarını (.csproj) kopyala ve bağımlılıkları (NuGet paketleri) yükle.
# Sadece .csproj'ları önce kopyalamak, kod değişmediği sürece bu adımı cache'ten hızlıca geçmemizi sağlar.
COPY ["Renev.Api/Renev.Api.csproj", "Renev.Api/"]
RUN dotnet restore "Renev.Api/Renev.Api.csproj"

# Projenin geri kalan tüm dosyalarını kopyala.
COPY . .
WORKDIR "/src/Renev.Api"
# Projeyi derle ve yayınla (publish). Release modunda optimize edilmiş bir çıktı alırız.
RUN dotnet publish "Renev.Api.csproj" -c Release -o /app/publish

# --- Yayınlama Aşaması (Publish Stage) ---
# Sadece uygulamayı çalıştırmak için gerekli olan .NET 8 Runtime'ını içeren daha küçük bir imajı temel alıyoruz.
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
# Derleme aşamasında oluşturulan çıktıları bu yeni, temiz imajın içine kopyala.
COPY --from=build /app/publish .
# Konteyner başladığında çalıştırılacak olan komut.
ENTRYPOINT ["dotnet", "Renev.Api.dll"]