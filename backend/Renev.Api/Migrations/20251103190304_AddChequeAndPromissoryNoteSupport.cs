using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddChequeAndPromissoryNoteSupport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "NebimInvoiceNumber",
                table: "PaymentDocuments",
                type: "nvarchar(350)",
                maxLength: 350,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(250)",
                oldMaxLength: 250,
                oldNullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BankBranchCode",
                table: "PaymentDocuments",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BankCode",
                table: "PaymentDocuments",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ChequeCode",
                table: "PaymentDocuments",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CreditCardTypeCode",
                table: "PaymentDocuments",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CurrencyCode",
                table: "PaymentDocuments",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "DueDate",
                table: "PaymentDocuments",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "InstallmentCount",
                table: "PaymentDocuments",
                type: "int",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<string>(
                name: "NebimChequeId",
                table: "PaymentDocuments",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PaymentCode",
                table: "PaymentDocuments",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "PaymentMethod",
                table: "PaymentDocuments",
                type: "int",
                nullable: false,
                defaultValue: 1);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BankBranchCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "BankCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "ChequeCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "CreditCardTypeCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "CurrencyCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "DueDate",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "InstallmentCount",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "NebimChequeId",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "PaymentCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "PaymentMethod",
                table: "PaymentDocuments");

            migrationBuilder.AlterColumn<string>(
                name: "NebimInvoiceNumber",
                table: "PaymentDocuments",
                type: "nvarchar(350)",
                maxLength: 350,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(250)",
                oldMaxLength: 250,
                oldNullable: true);
        }
    }
}
