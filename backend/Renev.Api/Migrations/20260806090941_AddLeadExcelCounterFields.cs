using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLeadExcelCounterFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "ExcelFirsatGecerlilikTarihi",
                table: "Customers",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ExcelKalanGun",
                table: "Customers",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ExcelKalanSureTarihi",
                table: "Customers",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ExcelFirsatGecerlilikTarihi",
                table: "Customers");

            migrationBuilder.DropColumn(
                name: "ExcelKalanGun",
                table: "Customers");

            migrationBuilder.DropColumn(
                name: "ExcelKalanSureTarihi",
                table: "Customers");
        }
    }
}
