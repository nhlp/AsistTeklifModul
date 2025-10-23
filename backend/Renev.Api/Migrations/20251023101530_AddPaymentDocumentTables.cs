using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddPaymentDocumentTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CustomerContracts_IsPaymentDocumentEntered",
                table: "CustomerContracts");

            migrationBuilder.DropColumn(
                name: "IsPaymentDocumentEntered",
                table: "CustomerContracts");

            migrationBuilder.DropColumn(
                name: "PaidAmount",
                table: "CustomerContracts");

            migrationBuilder.DropColumn(
                name: "PaymentDocumentEnteredAt",
                table: "CustomerContracts");

            migrationBuilder.DropColumn(
                name: "PaymentDocumentEnteredBy",
                table: "CustomerContracts");

            migrationBuilder.DropColumn(
                name: "PaymentDocumentNumber",
                table: "CustomerContracts");

            migrationBuilder.DropColumn(
                name: "RemainingAmount",
                table: "CustomerContracts");

            migrationBuilder.CreateTable(
                name: "PaymentDocuments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ContractId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    PaymentDocumentNumber = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    PaidAmount = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    PaymentDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Notes = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    UpdatedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PaymentDocuments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PaymentDocuments_CustomerContracts_ContractId",
                        column: x => x.ContractId,
                        principalTable: "CustomerContracts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "PaymentDocumentFiles",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    PaymentDocumentId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    OriginalFileName = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    StoredFileName = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    FilePath = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    ContentType = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    FileSize = table.Column<long>(type: "bigint", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    UploadedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UploadedBy = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    DeletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PaymentDocumentFiles", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PaymentDocumentFiles_PaymentDocuments_PaymentDocumentId",
                        column: x => x.PaymentDocumentId,
                        principalTable: "PaymentDocuments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PaymentDocumentFiles_PaymentDocumentId",
                table: "PaymentDocumentFiles",
                column: "PaymentDocumentId");

            migrationBuilder.CreateIndex(
                name: "IX_PaymentDocumentFiles_StoredFileName",
                table: "PaymentDocumentFiles",
                column: "StoredFileName",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PaymentDocuments_ContractId",
                table: "PaymentDocuments",
                column: "ContractId");

            migrationBuilder.CreateIndex(
                name: "IX_PaymentDocuments_CreatedAt",
                table: "PaymentDocuments",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_PaymentDocuments_PaymentDocumentNumber",
                table: "PaymentDocuments",
                column: "PaymentDocumentNumber");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PaymentDocumentFiles");

            migrationBuilder.DropTable(
                name: "PaymentDocuments");

            migrationBuilder.AddColumn<bool>(
                name: "IsPaymentDocumentEntered",
                table: "CustomerContracts",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<decimal>(
                name: "PaidAmount",
                table: "CustomerContracts",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "PaymentDocumentEnteredAt",
                table: "CustomerContracts",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PaymentDocumentEnteredBy",
                table: "CustomerContracts",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PaymentDocumentNumber",
                table: "CustomerContracts",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "RemainingAmount",
                table: "CustomerContracts",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_CustomerContracts_IsPaymentDocumentEntered",
                table: "CustomerContracts",
                column: "IsPaymentDocumentEntered");
        }
    }
}
