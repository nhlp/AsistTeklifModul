using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddWholesaleWaybillDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Shipments_Orders_OrderId",
                table: "Shipments");

            migrationBuilder.DropIndex(
                name: "IX_Shipments_OrderId",
                table: "Shipments");

            migrationBuilder.DropIndex(
                name: "IX_OrderLineSerials_OrderLineId_SerialNumber",
                table: "OrderLineSerials");

            migrationBuilder.AddColumn<string>(
                name: "BillingAddressText",
                table: "WholesaleWaybills",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Series",
                table: "WholesaleWaybills",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "SeriesNumber",
                table: "WholesaleWaybills",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "ShippingAddressText",
                table: "WholesaleWaybills",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Barcode",
                table: "WholesaleWaybillLines",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ColorCode",
                table: "WholesaleWaybillLines",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ItemDim1Code",
                table: "WholesaleWaybillLines",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Unit",
                table: "WholesaleWaybillLines",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BillingAddressText",
                table: "Waybills",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Series",
                table: "Waybills",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "SeriesNumber",
                table: "Waybills",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "ShippingAddressText",
                table: "Waybills",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Shipments_OrderId",
                table: "Shipments",
                column: "OrderId");

            migrationBuilder.CreateIndex(
                name: "IX_OrderLineSerials_OrderLineId",
                table: "OrderLineSerials",
                column: "OrderLineId");

            migrationBuilder.AddForeignKey(
                name: "FK_Shipments_Orders_OrderId",
                table: "Shipments",
                column: "OrderId",
                principalTable: "Orders",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Shipments_Orders_OrderId",
                table: "Shipments");

            migrationBuilder.DropIndex(
                name: "IX_Shipments_OrderId",
                table: "Shipments");

            migrationBuilder.DropIndex(
                name: "IX_OrderLineSerials_OrderLineId",
                table: "OrderLineSerials");

            migrationBuilder.DropColumn(
                name: "BillingAddressText",
                table: "WholesaleWaybills");

            migrationBuilder.DropColumn(
                name: "Series",
                table: "WholesaleWaybills");

            migrationBuilder.DropColumn(
                name: "SeriesNumber",
                table: "WholesaleWaybills");

            migrationBuilder.DropColumn(
                name: "ShippingAddressText",
                table: "WholesaleWaybills");

            migrationBuilder.DropColumn(
                name: "Barcode",
                table: "WholesaleWaybillLines");

            migrationBuilder.DropColumn(
                name: "ColorCode",
                table: "WholesaleWaybillLines");

            migrationBuilder.DropColumn(
                name: "ItemDim1Code",
                table: "WholesaleWaybillLines");

            migrationBuilder.DropColumn(
                name: "Unit",
                table: "WholesaleWaybillLines");

            migrationBuilder.DropColumn(
                name: "BillingAddressText",
                table: "Waybills");

            migrationBuilder.DropColumn(
                name: "Series",
                table: "Waybills");

            migrationBuilder.DropColumn(
                name: "SeriesNumber",
                table: "Waybills");

            migrationBuilder.DropColumn(
                name: "ShippingAddressText",
                table: "Waybills");

            migrationBuilder.CreateIndex(
                name: "IX_Shipments_OrderId",
                table: "Shipments",
                column: "OrderId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_OrderLineSerials_OrderLineId_SerialNumber",
                table: "OrderLineSerials",
                columns: new[] { "OrderLineId", "SerialNumber" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Shipments_Orders_OrderId",
                table: "Shipments",
                column: "OrderId",
                principalTable: "Orders",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
