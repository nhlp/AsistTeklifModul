using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class UpdatePaymentDocument : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "PaymentCode",
                table: "PaymentDocuments",
                newName: "CashAccountCode");

            migrationBuilder.RenameColumn(
                name: "NebimInvoiceNumber",
                table: "PaymentDocuments",
                newName: "NebimDocumentNumber");

            migrationBuilder.AlterColumn<int>(
                name: "InstallmentCount",
                table: "PaymentDocuments",
                type: "int",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "int");

            migrationBuilder.AlterColumn<string>(
                name: "BankCode",
                table: "PaymentDocuments",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(10)",
                oldMaxLength: 10,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "BankBranchCode",
                table: "PaymentDocuments",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(10)",
                oldMaxLength: 10,
                oldNullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AcquirerBankCode",
                table: "PaymentDocuments",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BankCurrAccCode",
                table: "PaymentDocuments",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CashTransTypeCode",
                table: "PaymentDocuments",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CreditCardPaymentTypeCode",
                table: "PaymentDocuments",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CurrAccCode",
                table: "PaymentDocuments",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CurrAccTypeCode",
                table: "PaymentDocuments",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DocCurrencyCode",
                table: "PaymentDocuments",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Iban",
                table: "PaymentDocuments",
                type: "nvarchar(34)",
                maxLength: 34,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "IssuerBankCode",
                table: "PaymentDocuments",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LocalCurrencyCode",
                table: "PaymentDocuments",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OfficeCode",
                table: "PaymentDocuments",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReceiverBankBranchCode",
                table: "PaymentDocuments",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReceiverBankCode",
                table: "PaymentDocuments",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "TransferDueDate",
                table: "PaymentDocuments",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AcquirerBankCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "BankCurrAccCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "CashTransTypeCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "CreditCardPaymentTypeCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "CurrAccCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "CurrAccTypeCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "DocCurrencyCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "Iban",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "IssuerBankCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "LocalCurrencyCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "OfficeCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "ReceiverBankBranchCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "ReceiverBankCode",
                table: "PaymentDocuments");

            migrationBuilder.DropColumn(
                name: "TransferDueDate",
                table: "PaymentDocuments");

            migrationBuilder.RenameColumn(
                name: "NebimDocumentNumber",
                table: "PaymentDocuments",
                newName: "NebimInvoiceNumber");

            migrationBuilder.RenameColumn(
                name: "CashAccountCode",
                table: "PaymentDocuments",
                newName: "PaymentCode");

            migrationBuilder.AlterColumn<int>(
                name: "InstallmentCount",
                table: "PaymentDocuments",
                type: "int",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "int",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "BankCode",
                table: "PaymentDocuments",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(20)",
                oldMaxLength: 20,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "BankBranchCode",
                table: "PaymentDocuments",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(20)",
                oldMaxLength: 20,
                oldNullable: true);
        }
    }
}
