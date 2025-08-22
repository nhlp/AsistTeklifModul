# --- Derleme Aşaması (Build Stage) ---
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Sadece .csproj dosyasını kopyala ve bağımlılıkları yükle.
COPY ["Renev.Api/Renev.Api.csproj", "Renev.Api/"]
RUN dotnet restore "Renev.Api/Renev.Api.csproj"

# Projenin geri kalan tüm kaynak kodunu kopyala.
COPY . .
WORKDIR "/src/Renev.Api"
RUN dotnet publish "Renev.Api.csproj" -c Release -o /app/publish

# --- Yayınlama Aşaması (Final Stage) ---
FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "Renev.Api.dll"]

# --- Derleme Aşaması (Build Stage) ---
# # .NET 8 SDK'sını içeren bir imajı temel alıyoruz.
# FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
# WORKDIR /src

# # Önce sadece proje dosyasını kopyalayıp bağımlılıkları yüklüyoruz.
# # Bu, Docker'ın katman önbelleğini daha verimli kullanmasını sağlar.
# COPY Renev.Api/Renev.Api.csproj Renev.Api/
# RUN dotnet restore Renev.Api/Renev.Api.csproj

# # Şimdi projenin geri kalan tüm kaynak kodunu kopyalıyoruz.
# COPY Renev.Api/ Renev.Api/

# # Uygulamayı yayınlamak için çalışma dizinini değiştiriyoruz.
# WORKDIR /src/Renev.Api
# RUN dotnet publish -c Release -o /app/publish

# # --- Yayınlama Aşaması (Final Stage) ---
# # Sadece uygulamayı çalıştırmak için gerekli olan daha küçük runtime imajını kullanıyoruz.
# FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
# WORKDIR /app
# ENV ASPNETCORE_ENVIRONMENT=Development

# # Derleme aşamasında oluşturulan çıktıları bu yeni, temiz imajın içine kopyalıyoruz.
# COPY --from=build /app/publish .

# # Konteyner başladığında çalıştırılacak olan komut.
# ENTRYPOINT ["dotnet", "Renev.Api.dll"]
