using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddWarehouseNamesToWaybill : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "TargetWarehouseName",
                table: "Waybills",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "WarehouseName",
                table: "Waybills",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "TargetWarehouseName",
                table: "Waybills");

            migrationBuilder.DropColumn(
                name: "WarehouseName",
                table: "Waybills");
        }
    }
}
