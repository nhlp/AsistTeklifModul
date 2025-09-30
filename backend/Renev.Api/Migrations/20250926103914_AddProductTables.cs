using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddProductTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Products",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProductCode = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    ProductDescription = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    ProductAtt01Desc = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductAtt02Desc = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductAtt03Desc = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductAtt04Desc = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductAtt05Desc = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductAtt06Desc = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductAtt07Desc = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductAtt08Desc = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductTypeCode = table.Column<int>(type: "int", nullable: false),
                    ProductTypeDescription = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ItemDimTypeCode = table.Column<int>(type: "int", nullable: false),
                    ItemDimTypeDescription = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    UnitOfMeasureCode1 = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    ProductHierarchyLevel01 = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductHierarchyLevel02 = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductHierarchyLevel03 = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductHierarchyLevel04 = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    ProductHierarchyLevel05 = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    SrbDepo = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    CreatedDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    LastUpdatedDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    IsBlocked = table.Column<bool>(type: "bit", nullable: false),
                    LocalCreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "GETUTCDATE()"),
                    LocalUpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "GETUTCDATE()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Products", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ProductVariants",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ProductId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ColorCode = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    ColorDescription = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    ItemDim1Code = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    ItemDim2Code = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    Barcode = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: true),
                    Price = table.Column<decimal>(type: "decimal(18,2)", nullable: true),
                    StockQuantity = table.Column<int>(type: "int", nullable: true),
                    ReservedQuantity = table.Column<int>(type: "int", nullable: true),
                    LocalCreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "GETUTCDATE()"),
                    LocalUpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "GETUTCDATE()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProductVariants", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ProductVariants_Products_ProductId",
                        column: x => x.ProductId,
                        principalTable: "Products",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Products_IsBlocked",
                table: "Products",
                column: "IsBlocked");

            migrationBuilder.CreateIndex(
                name: "IX_Products_ItemDimTypeCode",
                table: "Products",
                column: "ItemDimTypeCode");

            migrationBuilder.CreateIndex(
                name: "IX_Products_LastUpdatedDate",
                table: "Products",
                column: "LastUpdatedDate");

            migrationBuilder.CreateIndex(
                name: "IX_Products_ProductAtt01Desc",
                table: "Products",
                column: "ProductAtt01Desc");

            migrationBuilder.CreateIndex(
                name: "IX_Products_ProductCode",
                table: "Products",
                column: "ProductCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Products_ProductDescription",
                table: "Products",
                column: "ProductDescription");

            migrationBuilder.CreateIndex(
                name: "IX_Products_ProductHierarchyLevel01",
                table: "Products",
                column: "ProductHierarchyLevel01");

            migrationBuilder.CreateIndex(
                name: "IX_Products_ProductHierarchyLevel01_IsBlocked",
                table: "Products",
                columns: new[] { "ProductHierarchyLevel01", "IsBlocked" });

            migrationBuilder.CreateIndex(
                name: "IX_Products_ProductTypeCode",
                table: "Products",
                column: "ProductTypeCode");

            migrationBuilder.CreateIndex(
                name: "IX_Products_ProductTypeCode_IsBlocked",
                table: "Products",
                columns: new[] { "ProductTypeCode", "IsBlocked" });

            migrationBuilder.CreateIndex(
                name: "IX_ProductVariants_Barcode",
                table: "ProductVariants",
                column: "Barcode",
                unique: true,
                filter: "[Barcode] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_ProductVariants_ProductId",
                table: "ProductVariants",
                column: "ProductId");

            migrationBuilder.CreateIndex(
                name: "IX_ProductVariants_ProductId_ColorCode_ItemDim1Code",
                table: "ProductVariants",
                columns: new[] { "ProductId", "ColorCode", "ItemDim1Code" },
                unique: true,
                filter: "[ColorCode] IS NOT NULL AND [ItemDim1Code] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ProductVariants");

            migrationBuilder.DropTable(
                name: "Products");
        }
    }
}
