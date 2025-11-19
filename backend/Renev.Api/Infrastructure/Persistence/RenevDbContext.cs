// Infrastructure/Persistence/RenevDbContext.cs
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;

namespace Renev.Api.Infrastructure.Persistence;

public class RenevDbContext : DbContext
{
    public RenevDbContext(DbContextOptions<RenevDbContext> options) : base(options)
    {
    }
    public DbSet<Bank> Bank { get; set; } = null!;
    public DbSet<BankBranch> BankBranch { get; set; } = null!;
    public DbSet<User> Users { get; set; }
    public DbSet<Role> Roles { get; set; }
    public DbSet<UserRole> UserRoles { get; set; }
    public DbSet<Customer> Customers { get; set; }
    public DbSet<CustomerAddress> CustomerAddresses { get; set; }
    public DbSet<CustomerCommunication> CustomerCommunications { get; set; }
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


    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
 
        modelBuilder.Entity<Bank>()
            .HasKey(b => b.BankCode); 
                                     

        // Şube entity'si için yapılandırma
        modelBuilder.Entity<BankBranch>()
            .HasKey(bb => bb.BankBranchID); // Identity kolonu PK

        modelBuilder.Entity<BankBranch>()
            .HasOne(bb => bb.Bank)
            .WithMany(b => b.Branches)
            .HasForeignKey(bb => bb.BankCode); // Foreign Key

      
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

               entity.HasKey(e => e.Id);
               entity.Property(e => e.CurrAccCode).HasMaxLength(30);


               // YENİ: Customer ile Adresler arasındaki ilişki (1-Çok)
               entity.HasMany(c => c.Addresses)
                     .WithOne(a => a.Customer)
                     .HasForeignKey(a => a.CustomerId)
                     .OnDelete(DeleteBehavior.Cascade); // Müşteri silinince adresleri de sil

               // YENİ: Customer ile İletişim Bilgileri arasındaki ilişki (1-Çok)
               entity.HasMany(c => c.Communications)
                     .WithOne(c => c.Customer)
                     .HasForeignKey(c => c.CustomerId)
                     .OnDelete(DeleteBehavior.Cascade); // Müşteri silinince iletişim bilgileri de sil

           });
        // CustomerAddress Configuration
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

        // CustomerCommunication Configuration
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

        // OutboxMessage Configuration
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

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.Email).IsUnique();
            entity.Property(e => e.Email).HasMaxLength(100);
        });


        modelBuilder.Entity<Role>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.Name).IsUnique(); // Rol isimleri de benzersiz olmalı
        });

        modelBuilder.Entity<UserRole>(entity =>
        {
            // UserRole tablosu için birleşik birincil anahtar tanımlıyoruz.
            // Yani, bir UserId ve RoleId kombinasyonu sadece bir kez var olabilir.
            entity.HasKey(e => new { e.UserId, e.RoleId });

            // İlişkileri tanımlıyoruz
            entity.HasOne(ur => ur.User)
                  .WithMany(u => u.UserRoles)
                  .HasForeignKey(ur => ur.UserId);

            entity.HasOne(ur => ur.Role)
                  .WithMany(r => r.UserRoles)
                  .HasForeignKey(ur => ur.RoleId);
        });
        modelBuilder.Entity<Product>(entity =>
        {
            entity.ToTable("Products");
            entity.HasKey(e => e.Id);

            // ProductCode unique index
            entity.HasIndex(e => e.ProductCode)
                .IsUnique();

            // Arama performansı için indexler
            entity.HasIndex(e => e.ProductDescription);
            entity.HasIndex(e => e.ProductAtt01Desc); // Marka
            entity.HasIndex(e => e.ProductHierarchyLevel01); // Ana kategori
            entity.HasIndex(e => e.ProductTypeCode);
            entity.HasIndex(e => e.ItemDimTypeCode);
            entity.HasIndex(e => e.IsBlocked);
            entity.HasIndex(e => e.LastUpdatedDate);

            // Composite indexler - sık kullanılan filtre kombinasyonları
            entity.HasIndex(e => new { e.ProductTypeCode, e.IsBlocked });
            entity.HasIndex(e => new { e.ProductHierarchyLevel01, e.IsBlocked });

            // String length kısıtlamaları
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

            // Default values
            entity.Property(e => e.LocalCreatedAt).HasDefaultValueSql("GETUTCDATE()");
            entity.Property(e => e.LocalUpdatedAt).HasDefaultValueSql("GETUTCDATE()");

            // One-to-Many ilişki: Product -> ProductVariants
            entity.HasMany(p => p.Variants)
                .WithOne(v => v.Product)
                .HasForeignKey(v => v.ProductId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // ProductVariant Configuration
        modelBuilder.Entity<ProductVariant>(entity =>
        {
            entity.ToTable("ProductVariants");
            entity.HasKey(e => e.Id);

            // Foreign Key index
            entity.HasIndex(e => e.ProductId);

            // Variant kombinasyon index (ProductId + ColorCode + ItemDim1Code benzersiz olmalı)
            entity.HasIndex(e => new { e.ProductId, e.ColorCode, e.ItemDim1Code })
                .IsUnique()
                .HasFilter("[ColorCode] IS NOT NULL AND [ItemDim1Code] IS NOT NULL");

            // Barcode index (eğer varsa benzersiz olmalı)
            entity.HasIndex(e => e.Barcode)
                .IsUnique()
                .HasFilter("[Barcode] IS NOT NULL");

            // String length kısıtlamaları
            entity.Property(e => e.ColorCode).HasMaxLength(10);
            entity.Property(e => e.ColorDescription).HasMaxLength(50);
            entity.Property(e => e.ItemDim1Code).HasMaxLength(10);
            entity.Property(e => e.ItemDim2Code).HasMaxLength(10);
            entity.Property(e => e.Barcode).HasMaxLength(30);

            // Decimal precision
            entity.Property(e => e.Price)
                .HasColumnType("decimal(18,2)");

            // Default values
            entity.Property(e => e.LocalCreatedAt).HasDefaultValueSql("GETUTCDATE()");
            entity.Property(e => e.LocalUpdatedAt).HasDefaultValueSql("GETUTCDATE()");

            // Foreign Key relationship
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

        // ORDER LINE YAPILANDIRMASI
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
        }); modelBuilder.Entity<Quote>(entity =>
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

            // Decimal precision
            entity.Property(e => e.GrossAmount).HasPrecision(18, 2);
            entity.Property(e => e.DiscountAmount).HasPrecision(18, 2);
            entity.Property(e => e.NetAmount).HasPrecision(18, 2);
            entity.Property(e => e.VatAmount).HasPrecision(18, 2);
            entity.Property(e => e.TotalAmount).HasPrecision(18, 2);
            entity.Property(e => e.DiscountRate).HasPrecision(5, 2);

            // İlişkiler
            entity.HasOne(e => e.Customer)
                .WithMany()
                .HasForeignKey(e => e.CustomerId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasMany(e => e.QuoteLines)
                .WithOne(e => e.Quote)
                .HasForeignKey(e => e.QuoteId)
                .OnDelete(DeleteBehavior.Cascade);

            // Teklif → Sözleşme (1-1)
            entity.HasOne(e => e.CustomerContract)
                .WithOne(c => c.Quote)
                .HasForeignKey<CustomerContract>(c => c.QuoteId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ========== YENİ: QUOTE LINE CONFIGURATION ==========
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

        // ========== YENİ: CUSTOMER CONTRACT CONFIGURATION ==========
        modelBuilder.Entity<CustomerContract>(entity =>
        {
            entity.ToTable("CustomerContracts");
            entity.HasKey(e => e.Id);

            entity.HasIndex(e => e.ContractNumber).IsUnique();
            entity.HasIndex(e => e.QuoteId).IsUnique(); // Bir tekliften bir sözleşme
            entity.HasIndex(e => e.CustomerCode);
            entity.HasIndex(e => e.ContractDate);
            entity.HasIndex(e => e.Status);

          
            entity.HasIndex(e => e.IsConvertedToOrder);

            // Decimal precision
            entity.Property(e => e.GrossAmount).HasPrecision(18, 2);
            entity.Property(e => e.DiscountAmount).HasPrecision(18, 2);
            entity.Property(e => e.NetAmount).HasPrecision(18, 2);
            entity.Property(e => e.VatAmount).HasPrecision(18, 2);
            entity.Property(e => e.TotalAmount).HasPrecision(18, 2);
            entity.Property(e => e.DiscountRate).HasPrecision(5, 2);


            // İlişkiler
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
        });

        // ========== YENİ: CONTRACT LINE CONFIGURATION ==========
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

        // ========== YENİ: ITEM ATTRIBUTE DESC ==========
        modelBuilder.Entity<ItemAttributeDesc>(entity =>
        {
            entity.ToTable("cdItemAttributeDesc");
            entity.HasKey(e => e.RowGuid);

            // Composite index: AttributeTypeCode + AttributeCode
            entity.HasIndex(e => new { e.AttributeTypeCode, e.AttributeCode });
            entity.HasIndex(e => e.AttributeTypeCode);
            entity.HasIndex(e => e.ItemTypeCode);

        });


        // ========== YENİ: PAYMENT DOCUMENT CONFIGURATION ==========
        modelBuilder.Entity<PaymentDocument>(entity =>
        {
            entity.ToTable("PaymentDocuments");

            entity.HasKey(p => p.Id);

            // İndeksler
            entity.HasIndex(p => p.ContractId);
            entity.HasIndex(p => p.PaymentDocumentNumber);
            entity.HasIndex(p => p.CreatedAt);

            // CustomerContract ilişkisi
            entity.HasOne(p => p.Contract)
                .WithMany(c => c.PaymentDocuments) // CustomerContract'ta PaymentDocuments listesi olmalı
                .HasForeignKey(p => p.ContractId)
                .OnDelete(DeleteBehavior.Restrict); // Sözleşme silinirse ödeme kaydı silinmesin

            // Decimal precision
            entity.Property(p => p.PaidAmount)
                .HasPrecision(18, 2);

            // Query Filter - Soft delete
            entity.HasQueryFilter(p => !p.IsDeleted);
        });

        // ========== YENİ: PAYMENT DOCUMENT FILE CONFIGURATION ==========
        modelBuilder.Entity<PaymentDocumentFile>(entity =>
        {
            entity.ToTable("PaymentDocumentFiles");

            entity.HasKey(f => f.Id);

            // İndeksler
            entity.HasIndex(f => f.PaymentDocumentId);
            entity.HasIndex(f => f.StoredFileName).IsUnique();

            // PaymentDocument ilişkisi
            entity.HasOne(f => f.PaymentDocument)
                .WithMany(p => p.Files) // PaymentDocument'ta Files listesi olmalı
                .HasForeignKey(f => f.PaymentDocumentId)
                .OnDelete(DeleteBehavior.Cascade); // Ödeme kaydı silinirse dosyalar da silinsin

            // Query Filter - Soft delete
            entity.HasQueryFilter(f => !f.IsDeleted);
        });

    } 
}
