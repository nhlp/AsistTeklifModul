# Renev Satış ve Operasyon Yönetim Sistemi

Bu proje, bir şirketin teklif oluşturmadan siparişin müşteriye teslimine kadar olan tüm ana satış ve operasyon süreçlerini yönetmek için geliştirilen web tabanlı bir uygulamadır.

## 🚀 Projenin Amacı

Uygulamanın MVP (Minimum Uygulanabilir Ürün) versiyonu, aşağıdaki ana modülleri içerecek ve Nebim V3 ERP sistemi ile tam entegre çalışacaktır:

- **CRM:** Müşteri ve müşteri adayı yönetimi.
- **Sipariş Yönetimi:** Teklif, sözleşme ve sipariş oluşturma ve onay süreçleri.
- **Finans Yönetimi:** Ödeme takibi ve yönetimi.
- **Kullanıcı Yönetimi:** Rol bazlı yetkilendirme ve kullanıcı oluşturma.

## 🛠️ Kullanılan Teknolojiler

- **Backend:** .NET 8 Web API (C#)
- **Frontend:** React (Vite + TypeScript)
- **Veritabanı:** MS SQL Server
- **UI Kütüphanesi:** Material-UI (MUI)
- **Geliştirme Ortamı:** Docker & Docker Compose

## ⚡ Projeyi Çalıştırma

Bu projeyi çalıştırmak için makinenizde Docker Desktop'ın kurulu olması yeterlidir.

1.  Proje ana dizinindeyken terminali açın.
2.  Aşağıdaki komutu çalıştırın:

    ```bash
    docker-compose up --build
    ```

3.  Uygulama aşağıdaki adreslerde çalışmaya başlayacaktır:
    - **Frontend:** `http://localhost:5173`
    - **Backend API:** `http://localhost:8080`
