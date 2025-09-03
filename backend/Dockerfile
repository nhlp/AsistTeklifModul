FROM mcr.microsoft.com/dotnet/sdk:8.0
WORKDIR /app

# Global tool path'i ekle
ENV PATH="$PATH:/root/.dotnet/tools"

# dotnet-watch tool'u yükle
RUN dotnet tool install -g dotnet-watch

# .csproj'i kopyala ve restore et
COPY *.csproj .
RUN dotnet restore

EXPOSE 8080

# Development mode için watch komutunu varsayılan olarak çalıştır
CMD ["dotnet", "watch", "run", "--urls", "http://0.0.0.0:8080", "--no-restore"]