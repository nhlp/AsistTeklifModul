using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;

namespace Renev.Api.Infrastructure.Persistence;

public class RenevDbContext : DbContext
{
    public RenevDbContext(DbContextOptions<RenevDbContext> options) : base(options)
    {
    }

    // Auth & Identity Sets
    public DbSet<User> Users { get; set; }
    public DbSet<Role> Roles { get; set; }
    public DbSet<UserRole> UserRoles { get; set; }
    public DbSet<RolePermission> RolePermissions { get; set; } // YENİ
    public DbSet<Notification> Notifications { get; set; } // YENİ: Bildirimler

    // Domain Sets
    public DbSet<Bank> Bank { get; set; } = null!;
    public DbSet<BankBranch> BankBranch { get; set; } = null!;
    public DbSet<Customer> Customers { get; set; }
    public DbSet<SalesOpportunity> SalesOpportunities => Set<SalesOpportunity>();
    public DbSet<CustomerAddress> CustomerAddresses { get; set; }
    public DbSet<CustomerCommunication> CustomerCommunications { get; set; }
    public DbSet<CustomerContact> CustomerContacts { get; set; }
    public DbSet<OutboxMessage> OutboxMessages { get; set; }
    public DbSet<TaxOffice> TaxOffices { get; set; }
    public DbSet<Product> Products { get; set; }
    public DbSet<ProductVariant> ProductVariants { get; set; }
    public DbSet<AuditLog> AuditLogs { get; set; }
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderLine> OrderLines => Set<OrderLine>();
    public DbSet<Quote> Quotes => Set<Quote>();
    public DbSet<QuoteLine> QuoteLines => Set<QuoteLine>();
    public DbSet<CustomerContract> CustomerContracts => Set<CustomerContract>();
    public DbSet<CustomerContractLine> CustomerContractLines => Set<CustomerContractLine>();
    public DbSet<ItemAttributeDesc> ItemAttributeDescs => Set<ItemAttributeDesc>();
    public DbSet<PaymentDocument> PaymentDocuments { get; set; }
    public DbSet<PaymentDocumentFile> PaymentDocumentFiles { get; set; }
    public DbSet<PaymentPlanItem> PaymentPlanItems { get; set; }
    public DbSet<ProductGroupPrice> ProductGroupPrices { get; set; }
    public DbSet<RevisionHistory> RevisionHistories { get; set; }
    public DbSet<PriceListVersion> PriceListVersions { get; set; }
    public DbSet<PriceListItem> PriceListItems { get; set; }
    
    // Warehouse / Shipment Sets  
    public DbSet<Waybill> Waybills => Set<Waybill>();
    public DbSet<WaybillLine> WaybillLines => Set<WaybillLine>();
    public DbSet<WholesaleWaybill> WholesaleWaybills => Set<WholesaleWaybill>();
    public DbSet<WholesaleWaybillLine> WholesaleWaybillLines => Set<WholesaleWaybillLine>();
    public DbSet<OrderLineSerial> OrderLineSerials => Set<OrderLineSerial>();
    public DbSet<Shipment> Shipments => Set<Shipment>();

    // Delivery & Courier Sets
    public DbSet<DeliveryShipment> DeliveryShipments => Set<DeliveryShipment>();
    public DbSet<DeliveryShipmentItem> DeliveryShipmentItems => Set<DeliveryShipmentItem>();


    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // ================= AUTHENTICATION CONFIGURATION =================

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.Email).IsUnique();
            entity.Property(e => e.Email).HasMaxLength(100);
        });

        modelBuilder.Entity<Role>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.Name).IsUnique();
        });

        // UserRole (Many-to-Many)
        modelBuilder.Entity<UserRole>(entity =>
        {
            entity.HasKey(e => new { e.UserId, e.RoleId });

            entity.HasOne(ur => ur.User)
                  .WithMany(u => u.UserRoles)
                  .HasForeignKey(ur => ur.UserId);

            entity.HasOne(ur => ur.Role)
                  .WithMany(r => r.UserRoles)
                  .HasForeignKey(ur => ur.RoleId);
        });

        // RolePermission (YENİ CONFIG)
        modelBuilder.Entity<RolePermission>(entity =>
        {
            // Kompozit Anahtar: Bir rol aynı izne birden fazla kez sahip olamaz
            entity.HasKey(rp => new { rp.RoleId, rp.Permission });

            entity.HasOne(rp => rp.Role)
                  .WithMany(r => r.RolePermissions)
                  .HasForeignKey(rp => rp.RoleId)
                  .OnDelete(DeleteBehavior.Cascade); // Rol silinirse izinleri de silinsin
        });

        // Notifications
        modelBuilder.Entity<Notification>(entity =>
        {
            entity.HasKey(n => n.Id);
            entity.HasIndex(n => n.UserId);
            entity.HasIndex(n => n.IsRead);

            entity.HasOne(n => n.User)
                  .WithMany(u => u.Notifications)
                  .HasForeignKey(n => n.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // ================= DOMAIN CONFIGURATION =================

        modelBuilder.Entity<Bank>()
            .HasKey(b => b.BankCode);

        // Şube entity'si için yapılandırma
        modelBuilder.Entity<BankBranch>()
            .HasKey(bb => bb.BankBranchID);

        modelBuilder.Entity<BankBranch>()
            .HasOne(bb => bb.Bank)
            .WithMany(b => b.Branches)
            .HasForeignKey(bb => bb.BankCode);

        modelBuilder.Entity<BankBranch>()
             .HasIndex(bb => new { bb.BankCode, bb.BankBranchCode })
             .IsUnique();

        modelBuilder.Entity<Customer>(entity =>
        {
            entity.ToTable("Customers");
            entity.HasKey(e => e.Id);

            entity.HasIndex(e => e.CurrAccCode)
                  .IsUnique()
                  .HasFilter("[CurrAccCode] IS NOT NULL");

            entity.HasIndex(e => e.Email);
            entity.HasIndex(e => e.TaxNumber)
                  .HasFilter("[TaxNumber] IS NOT NULL");

            entity.Property(e => e.CreditLimit)
                  .HasColumnType("decimal(18,2)");

            entity.Property(e => e.CurrAccCode).HasMaxLength(30);

            entity.HasMany(c => c.Addresses)
                  .WithOne(a => a.Customer)
                  .HasForeignKey(a => a.CustomerId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(c => c.Communications)
                  .WithOne(c => c.Customer)
                  .HasForeignKey(c => c.CustomerId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(e => e.LeadStatus);

            entity.HasOne(e => e.SorumluKullanici)
                  .WithMany()
                  .HasForeignKey(e => e.SorumluKullaniciId)
                  .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<SalesOpportunity>(entity =>
        {
            entity.ToTable("SalesOpportunities");
            entity.HasKey(e => e.Id);

            entity.HasIndex(e => e.Category);

            entity.Property(e => e.IlkTeklifBedeli).HasColumnType("decimal(18,2)");
            entity.Property(e => e.NebimExtraBedeli).HasColumnType("decimal(18,2)");
            entity.Property(e => e.SonTeklifBedeli).HasColumnType("decimal(18,2)");
            entity.Property(e => e.SonNebimExtraBedeli).HasColumnType("decimal(18,2)");

            entity.HasQueryFilter(e => !e.IsDeleted);

            // Müşteri silinirse (hard delete durumunda) fırsat kaydı kalır, sadece bağlantısı düşer —
            // isim MusteriAdi alanında zaten anlık kopyalandığı için görüntü bozulmaz.
            entity.HasOne(e => e.Customer)
                  .WithMany()
                  .HasForeignKey(e => e.CustomerId)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<CustomerAddress>(entity =>
        {
            entity.ToTable("CustomerAddresses");
            entity.HasKey(e => e.Id);

            entity.HasOne(e => e.Customer)
                  .WithMany(e => e.Addresses)
                  .HasForeignKey(e => e.CustomerId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(e => new { e.CustomerId, e.AddressTypeCode });
        });

        modelBuilder.Entity<CustomerCommunication>(entity =>
        {
            entity.ToTable("CustomerCommunications");
            entity.HasKey(e => e.Id);

            entity.HasOne(e => e.Customer)
                  .WithMany(e => e.Communications)
                  .HasForeignKey(e => e.CustomerId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(e => new { e.CustomerId, e.CommunicationType });
        });

        modelBuilder.Entity<OutboxMessage>(entity =>
        {
            entity.ToTable("OutboxMessages");
            entity.HasKey(e => e.Id);

            entity.HasIndex(e => e.ProcessedOnUtc);
            entity.HasIndex(e => e.Type);
            entity.HasIndex(e => new { e.ProcessedOnUtc, e.RetryCount });
            entity.HasIndex(e => e.NextRetryAt)
                  .HasFilter("[NextRetryAt] IS NOT NULL");
        });

        modelBuilder.Entity<Product>(entity =>
        {
            entity.ToTable("Products");
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.ProductCode).IsUnique();

            entity.HasIndex(e => e.ProductDescription);
            entity.HasIndex(e => e.ProductAtt01Desc);
            entity.HasIndex(e => e.ProductHierarchyLevel01);
            entity.HasIndex(e => e.ProductTypeCode);
            entity.HasIndex(e => e.ItemDimTypeCode);
            entity.HasIndex(e => e.IsBlocked);
            entity.HasIndex(e => e.LastUpdatedDate);

            entity.HasIndex(e => new { e.ProductTypeCode, e.IsBlocked });
            entity.HasIndex(e => new { e.ProductHierarchyLevel01, e.IsBlocked });

            entity.Property(e => e.ProductCode).HasMaxLength(30).IsRequired();
            entity.Property(e => e.ProductDescription).HasMaxLength(100);
            entity.Property(e => e.ProductAtt01Desc).HasMaxLength(100);
            entity.Property(e => e.ProductAtt02Desc).HasMaxLength(100);
            entity.Property(e => e.ProductAtt03Desc).HasMaxLength(100);
            entity.Property(e => e.ProductAtt04Desc).HasMaxLength(100);
            entity.Property(e => e.ProductAtt05Desc).HasMaxLength(100);
            entity.Property(e => e.ProductAtt06Desc).HasMaxLength(100);
            entity.Property(e => e.ProductAtt07Desc).HasMaxLength(100);
            entity.Property(e => e.ProductAtt08Desc).HasMaxLength(100);
            entity.Property(e => e.ProductTypeDescription).HasMaxLength(100);
            entity.Property(e => e.ItemDimTypeDescription).HasMaxLength(50);
            entity.Property(e => e.UnitOfMeasureCode1).HasMaxLength(10);
            entity.Property(e => e.ProductHierarchyLevel01).HasMaxLength(100);
            entity.Property(e => e.ProductHierarchyLevel02).HasMaxLength(100);
            entity.Property(e => e.ProductHierarchyLevel03).HasMaxLength(100);
            entity.Property(e => e.ProductHierarchyLevel04).HasMaxLength(100);
            entity.Property(e => e.ProductHierarchyLevel05).HasMaxLength(100);
            entity.Property(e => e.SrbDepo).HasMaxLength(50);

            entity.Property(e => e.LocalCreatedAt).HasDefaultValueSql("GETUTCDATE()");
            entity.Property(e => e.LocalUpdatedAt).HasDefaultValueSql("GETUTCDATE()");

            entity.HasMany(p => p.Variants)
                .WithOne(v => v.Product)
                .HasForeignKey(v => v.ProductId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ProductVariant>(entity =>
        {
            entity.ToTable("ProductVariants");
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.ProductId);

            entity.HasIndex(e => new { e.ProductId, e.ColorCode, e.ItemDim1Code })
                .IsUnique()
                .HasFilter("[ColorCode] IS NOT NULL AND [ItemDim1Code] IS NOT NULL");

            entity.HasIndex(e => e.Barcode)
                .IsUnique()
                .HasFilter("[Barcode] IS NOT NULL");

            entity.Property(e => e.ColorCode).HasMaxLength(10);
            entity.Property(e => e.ColorDescription).HasMaxLength(50);
            entity.Property(e => e.ItemDim1Code).HasMaxLength(10);
            entity.Property(e => e.ItemDim2Code).HasMaxLength(10);
            entity.Property(e => e.Barcode).HasMaxLength(30);

            entity.Property(e => e.Price).HasColumnType("decimal(18,2)");
            entity.Property(e => e.LocalCreatedAt).HasDefaultValueSql("GETUTCDATE()");
            entity.Property(e => e.LocalUpdatedAt).HasDefaultValueSql("GETUTCDATE()");

            entity.HasOne(v => v.Product)
                .WithMany(p => p.Variants)
                .HasForeignKey(v => v.ProductId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Order>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.OrderNumber).IsUnique();
            entity.HasIndex(e => e.CustomerCode);
            entity.HasIndex(e => e.OrderDate);
            entity.HasIndex(e => e.Status);

            entity.Property(e => e.GrossAmount).HasPrecision(18, 2);
            entity.Property(e => e.NetAmount).HasPrecision(18, 2);
            entity.Property(e => e.VatAmount).HasPrecision(18, 2);
            entity.Property(e => e.TotalAmount).HasPrecision(18, 2);
            entity.Property(e => e.DiscountAmount).HasPrecision(18, 2);
            entity.Property(e => e.DiscountRate).HasPrecision(5, 2);

            entity.HasOne(e => e.Customer)
                .WithMany()
                .HasForeignKey(e => e.CustomerId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(e => e.CustomerContract)
                .WithMany(c => c.Orders)
                .HasForeignKey(e => e.ContractId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(e => e.OrderLines)
                .WithOne(e => e.Order)
                .HasForeignKey(e => e.OrderId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<OrderLine>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.OrderId, e.LineNumber }).IsUnique();

            entity.Property(e => e.Qty).HasPrecision(18, 3);
            entity.Property(e => e.UnitPrice).HasPrecision(18, 2);
            entity.Property(e => e.DiscountRate).HasPrecision(5, 2);
            entity.Property(e => e.DiscountAmount).HasPrecision(18, 2);
            entity.Property(e => e.LineAmount).HasPrecision(18, 2);
            entity.Property(e => e.NetAmount).HasPrecision(18, 2);
            entity.Property(e => e.VatRate).HasPrecision(5, 2);
            entity.Property(e => e.VatAmount).HasPrecision(18, 2);
            entity.Property(e => e.TotalAmount).HasPrecision(18, 2);
            entity.Property(e => e.AvailableStock).HasPrecision(18, 3);
            entity.Property(e => e.ReservedStock).HasPrecision(18, 3);
            entity.Property(e => e.MinPrice).HasPrecision(18, 2);
        });

        modelBuilder.Entity<Quote>(entity =>
        {
            entity.ToTable("Quotes");
            entity.HasKey(e => e.Id);

            entity.HasIndex(e => e.QuoteNumber).IsUnique();
            entity.HasIndex(e => e.CustomerCode);
            entity.HasIndex(e => e.QuoteDate);
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.ProductGroupCode);
            entity.HasIndex(e => e.ModelCode);
            entity.HasIndex(e => e.IsConvertedToContract);

            entity.Property(e => e.GrossAmount).HasPrecision(18, 2);
            entity.Property(e => e.DiscountAmount).HasPrecision(18, 2);
            entity.Property(e => e.NetAmount).HasPrecision(18, 2);
            entity.Property(e => e.VatAmount).HasPrecision(18, 2);
            entity.Property(e => e.TotalAmount).HasPrecision(18, 2);
            entity.Property(e => e.DiscountRate).HasPrecision(5, 2);

            entity.HasOne(e => e.Customer)
                .WithMany()
                .HasForeignKey(e => e.CustomerId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(e => e.QuoteLines)
                .WithOne(e => e.Quote)
                .HasForeignKey(e => e.QuoteId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.CustomerContract)
                .WithOne(c => c.Quote)
                .HasForeignKey<CustomerContract>(c => c.QuoteId)
                .OnDelete(DeleteBehavior.Restrict);

            // Optimistic concurrency
            entity.Property(e => e.RowVersion)
                .IsRowVersion();
        });

        modelBuilder.Entity<QuoteLine>(entity =>
        {
            entity.ToTable("QuoteLines");
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.QuoteId, e.LineNumber }).IsUnique();

            entity.Property(e => e.Qty).HasPrecision(18, 3);
            entity.Property(e => e.UnitPrice).HasPrecision(18, 2);
            entity.Property(e => e.DiscountRate).HasPrecision(5, 2);
            entity.Property(e => e.DiscountAmount).HasPrecision(18, 2);
            entity.Property(e => e.LineAmount).HasPrecision(18, 2);
            entity.Property(e => e.NetAmount).HasPrecision(18, 2);
            entity.Property(e => e.VatRate).HasPrecision(5, 2);
            entity.Property(e => e.VatAmount).HasPrecision(18, 2);
            entity.Property(e => e.TotalAmount).HasPrecision(18, 2);
        });

        modelBuilder.Entity<CustomerContract>(entity =>
        {
            entity.ToTable("CustomerContracts");
            entity.HasKey(e => e.Id);

            entity.HasIndex(e => e.ContractNumber).IsUnique();
            entity.HasIndex(e => e.QuoteId).IsUnique();
            entity.HasIndex(e => e.CustomerCode);
            entity.HasIndex(e => e.ContractDate);
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.IsConvertedToOrder);

            entity.Property(e => e.GrossAmount).HasPrecision(18, 2);
            entity.Property(e => e.DiscountAmount).HasPrecision(18, 2);
            entity.Property(e => e.NetAmount).HasPrecision(18, 2);
            entity.Property(e => e.VatAmount).HasPrecision(18, 2);
            entity.Property(e => e.TotalAmount).HasPrecision(18, 2);
            entity.Property(e => e.DiscountRate).HasPrecision(5, 2);

            entity.HasOne(e => e.Customer)
                .WithMany()
                .HasForeignKey(e => e.CustomerId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(e => e.ContractLines)
                .WithOne(e => e.Contract)
                .HasForeignKey(e => e.ContractId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(e => e.Orders)
                .WithOne(o => o.CustomerContract)
                .HasForeignKey(o => o.ContractId)
                .OnDelete(DeleteBehavior.Restrict);

            // Optimistic concurrency
            entity.Property(e => e.RowVersion)
                .IsRowVersion();
        });

        modelBuilder.Entity<RevisionHistory>(entity =>
        {
            entity.ToTable("RevisionHistories");
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.EntityId, e.EntityType });
            entity.HasIndex(e => e.CreatedAt);
        });

        modelBuilder.Entity<CustomerContractLine>(entity =>
        {
            entity.ToTable("CustomerContractLines");
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.ContractId, e.LineNumber }).IsUnique();
            entity.HasIndex(e => e.ProductGroupCode);
            entity.HasIndex(e => e.ModelCode);

            entity.Property(e => e.Qty).HasPrecision(18, 3);
            entity.Property(e => e.RemainingQty).HasPrecision(18, 3);
            entity.Property(e => e.UsedQty).HasPrecision(18, 3);
            entity.Property(e => e.UnitPrice).HasPrecision(18, 2);
            entity.Property(e => e.DiscountRate).HasPrecision(5, 2);
            entity.Property(e => e.DiscountAmount).HasPrecision(18, 2);
            entity.Property(e => e.LineAmount).HasPrecision(18, 2);
            entity.Property(e => e.NetAmount).HasPrecision(18, 2);
            entity.Property(e => e.VatRate).HasPrecision(5, 2);
            entity.Property(e => e.VatAmount).HasPrecision(18, 2);
            entity.Property(e => e.TotalAmount).HasPrecision(18, 2);
        });

        modelBuilder.Entity<ItemAttributeDesc>(entity =>
        {
            entity.ToTable("cdItemAttributeDesc");
            entity.HasKey(e => e.RowGuid);

            entity.HasIndex(e => new { e.AttributeTypeCode, e.AttributeCode });
            entity.HasIndex(e => e.AttributeTypeCode);
            entity.HasIndex(e => e.ItemTypeCode);
        });

        modelBuilder.Entity<PaymentDocument>(entity =>
        {
            entity.ToTable("PaymentDocuments");
            entity.HasKey(p => p.Id);

            entity.HasIndex(p => p.ContractId);
            entity.HasIndex(p => p.PaymentDocumentNumber);
            entity.HasIndex(p => p.CreatedAt);

            entity.HasOne(p => p.Contract)
                .WithMany(c => c.PaymentDocuments)
                .HasForeignKey(p => p.ContractId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.Property(p => p.PaidAmount)
                .HasPrecision(18, 2);

            entity.HasQueryFilter(p => !p.IsDeleted);
        });

        modelBuilder.Entity<PaymentDocumentFile>(entity =>
        {
            entity.ToTable("PaymentDocumentFiles");
            entity.HasKey(f => f.Id);

            entity.HasIndex(f => f.PaymentDocumentId);
            entity.HasIndex(f => f.StoredFileName).IsUnique();

            entity.HasOne(f => f.PaymentDocument)
                .WithMany(p => p.Files)
                .HasForeignKey(f => f.PaymentDocumentId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasQueryFilter(f => !f.IsDeleted);
        });

        // ================= DELIVERY MODULE CONFIGURATION =================

        modelBuilder.Entity<DeliveryShipment>(entity =>
        {
            entity.ToTable("DeliveryShipments");
            entity.HasKey(e => e.Id);
            
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.CourierUserId); 
            entity.HasIndex(e => e.WaybillId);
            entity.HasIndex(e => e.WholesaleWaybillId);

            entity.HasOne(d => d.Waybill)
                  .WithMany()
                  .HasForeignKey(d => d.WaybillId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(d => d.WholesaleWaybill)
                  .WithMany()
                  .HasForeignKey(d => d.WholesaleWaybillId)
                  .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(d => d.CourierUser)
                  .WithMany() // No navigation property on User for now
                  .HasForeignKey(d => d.CourierUserId)
                  .OnDelete(DeleteBehavior.Restrict);
            
            entity.HasMany(d => d.Items)
                  .WithOne(i => i.DeliveryShipment)
                  .HasForeignKey(i => i.DeliveryShipmentId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // ================= PRICE LIST CONFIGURATION =================

        modelBuilder.Entity<PriceListVersion>(entity =>
        {
            entity.ToTable("PriceListVersions");
            entity.HasKey(e => e.Id);
            entity.HasMany(e => e.Items)
                  .WithOne(e => e.Version)
                  .HasForeignKey(e => e.VersionId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PriceListItem>(entity =>
        {
            entity.ToTable("PriceListItems");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.UnitPrice).HasPrecision(18, 2);
            entity.Property(e => e.PersonHour).HasPrecision(18, 2);
            entity.Property(e => e.PersonDay).HasPrecision(18, 2);
        });
    }
}