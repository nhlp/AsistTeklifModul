using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddDeliveryModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "DeliveryShipments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    WaybillId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    WholesaleWaybillId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    CourierUserId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    Status = table.Column<int>(type: "int", nullable: false),
                    CustomerEmail = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    DeliveryCode = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    DeliveryCodeExpiresAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeliveredAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DeliveryLatitude = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    DeliveryLongitude = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    DeliveryFailureReason = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DeliveryShipments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_DeliveryShipments_Users_CourierUserId",
                        column: x => x.CourierUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_DeliveryShipments_Waybills_WaybillId",
                        column: x => x.WaybillId,
                        principalTable: "Waybills",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_DeliveryShipments_WholesaleWaybills_WholesaleWaybillId",
                        column: x => x.WholesaleWaybillId,
                        principalTable: "WholesaleWaybills",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "DeliveryShipmentItems",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DeliveryShipmentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    SerialNumber = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    ItemDescription = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DeliveryShipmentItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_DeliveryShipmentItems_DeliveryShipments_DeliveryShipmentId",
                        column: x => x.DeliveryShipmentId,
                        principalTable: "DeliveryShipments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryShipmentItems_DeliveryShipmentId",
                table: "DeliveryShipmentItems",
                column: "DeliveryShipmentId");

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryShipments_CourierUserId",
                table: "DeliveryShipments",
                column: "CourierUserId");

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryShipments_Status",
                table: "DeliveryShipments",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryShipments_WaybillId",
                table: "DeliveryShipments",
                column: "WaybillId");

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryShipments_WholesaleWaybillId",
                table: "DeliveryShipments",
                column: "WholesaleWaybillId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DeliveryShipmentItems");

            migrationBuilder.DropTable(
                name: "DeliveryShipments");
        }
    }
}
