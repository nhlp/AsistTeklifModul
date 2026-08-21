using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddSalesOpportunities : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SalesOpportunities",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Category = table.Column<int>(type: "int", nullable: false),
                    CustomerId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    MusteriAdi = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    TeklifTarihi = table.Column<DateTime>(type: "datetime2", nullable: true),
                    FirsatTipi = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    FirsatAciklamasi = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    Icerik = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    Il = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    TeklifRandevuTarihi = table.Column<DateTime>(type: "datetime2", nullable: true),
                    SonNebimExtraBedeli = table.Column<decimal>(type: "decimal(18,2)", nullable: true),
                    DovizliTeklif = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    IlkTeklifBedeli = table.Column<decimal>(type: "decimal(18,2)", nullable: true),
                    NebimExtraBedeli = table.Column<decimal>(type: "decimal(18,2)", nullable: true),
                    SonTeklifBedeli = table.Column<decimal>(type: "decimal(18,2)", nullable: true),
                    Durum = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    Yorum = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SalesOpportunities", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SalesOpportunities_Customers_CustomerId",
                        column: x => x.CustomerId,
                        principalTable: "Customers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SalesOpportunities_Category",
                table: "SalesOpportunities",
                column: "Category");

            migrationBuilder.CreateIndex(
                name: "IX_SalesOpportunities_CustomerId",
                table: "SalesOpportunities",
                column: "CustomerId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SalesOpportunities");
        }
    }
}
