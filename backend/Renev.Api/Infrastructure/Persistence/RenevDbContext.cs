// Infrastructure/Persistence/RenevDbContext.cs
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;

namespace Renev.Api.Infrastructure.Persistence;

public class RenevDbContext : DbContext
{
      public RenevDbContext(DbContextOptions<RenevDbContext> options) : base(options)
      {
      }

      public DbSet<User> Users { get; set; }
      public DbSet<Role> Roles { get; set; }
      public DbSet<UserRole> UserRoles { get; set; }
      public DbSet<Customer> Customers { get; set; }
      public DbSet<CustomerAddress> CustomerAddresses { get; set; }
      public DbSet<CustomerCommunication> CustomerCommunications { get; set; }
      public DbSet<OutboxMessage> OutboxMessages { get; set; }
      protected override void OnModelCreating(ModelBuilder modelBuilder)
      {
            base.OnModelCreating(modelBuilder);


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
      }
}