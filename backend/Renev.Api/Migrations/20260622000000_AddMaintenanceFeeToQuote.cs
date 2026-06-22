using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Renev.Api.Infrastructure.Persistence;

#nullable disable

namespace Renev.Api.Migrations
{
    [DbContext(typeof(RenevDbContext))]
    [Migration("20260622000000_AddMaintenanceFeeToQuote")]
    public partial class AddMaintenanceFeeToQuote : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "SoftwareVersionCode",
                table: "Quotes",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "CampaignDiscountAmount",
                table: "Quotes",
                type: "decimal(18,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "MonthlyMaintenanceFee",
                table: "Quotes",
                type: "decimal(18,2)",
                nullable: false,
                defaultValue: 0m);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "MonthlyMaintenanceFee",
                table: "Quotes");

            migrationBuilder.DropColumn(
                name: "CampaignDiscountAmount",
                table: "Quotes");

            migrationBuilder.DropColumn(
                name: "SoftwareVersionCode",
                table: "Quotes");
        }
    }
}
