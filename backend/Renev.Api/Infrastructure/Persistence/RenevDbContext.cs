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


    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);


        modelBuilder.Entity<Customer>(entity =>
         {
             entity.HasKey(e => e.Id);
             entity.Property(e => e.CompanyName).IsRequired().HasMaxLength(200);
             entity.Property(e => e.Email).HasMaxLength(100);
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