using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class Quote_RemoveTaxAndCurrency_AddPaymentPlan : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_QuoteLines_CustomerContracts_CustomerContractId",
                table: "QuoteLines");

            migrationBuilder.DropIndex(
                name: "IX_QuoteLines_CustomerContractId",
                table: "QuoteLines");

            migrationBuilder.DropColumn(
                name: "CurrencyCode",
                table: "Quotes");

            migrationBuilder.DropColumn(
                name: "TaxTypeCode",
                table: "Quotes");

            migrationBuilder.DropColumn(
                name: "CustomerContractId",
                table: "QuoteLines");

            migrationBuilder.DropColumn(
                name: "LineDescription",
                table: "QuoteLines");

            migrationBuilder.AddColumn<string>(
                name: "CurrencyCode",
                table: "QuoteLines",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<decimal>(
                name: "ExchangeRate",
                table: "QuoteLines",
                type: "decimal(18,2)",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "NetPrice",
                table: "QuoteLines",
                type: "decimal(18,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "TotalAmountInTRY",
                table: "QuoteLines",
                type: "decimal(18,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.CreateTable(
                name: "PaymentPlanItems",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    QuoteId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    InstallmentNumber = table.Column<int>(type: "int", nullable: false),
                    DueDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Amount = table.Column<decimal>(type: "decimal(18,2)", nullable: false),
                    PaymentMethod = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    Notes = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PaymentPlanItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PaymentPlanItems_Quotes_QuoteId",
                        column: x => x.QuoteId,
                        principalTable: "Quotes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PaymentPlanItems_QuoteId",
                table: "PaymentPlanItems",
                column: "QuoteId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PaymentPlanItems");

            migrationBuilder.DropColumn(
                name: "CurrencyCode",
                table: "QuoteLines");

            migrationBuilder.DropColumn(
                name: "ExchangeRate",
                table: "QuoteLines");

            migrationBuilder.DropColumn(
                name: "NetPrice",
                table: "QuoteLines");

            migrationBuilder.DropColumn(
                name: "TotalAmountInTRY",
                table: "QuoteLines");

            migrationBuilder.AddColumn<string>(
                name: "CurrencyCode",
                table: "Quotes",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "TaxTypeCode",
                table: "Quotes",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<Guid>(
                name: "CustomerContractId",
                table: "QuoteLines",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LineDescription",
                table: "QuoteLines",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_QuoteLines_CustomerContractId",
                table: "QuoteLines",
                column: "CustomerContractId");

            migrationBuilder.AddForeignKey(
                name: "FK_QuoteLines_CustomerContracts_CustomerContractId",
                table: "QuoteLines",
                column: "CustomerContractId",
                principalTable: "CustomerContracts",
                principalColumn: "Id");
        }
    }
}
