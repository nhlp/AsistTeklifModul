using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLeadTracking : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "AdayOnayTarihi",
                table: "Customers",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "FirsatAcilisTarihi",
                table: "Customers",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LeadReminderSentAt",
                table: "Customers",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "LeadStatus",
                table: "Customers",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Not",
                table: "Customers",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "SorumluKullaniciId",
                table: "Customers",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Customers_LeadStatus",
                table: "Customers",
                column: "LeadStatus");

            migrationBuilder.CreateIndex(
                name: "IX_Customers_SorumluKullaniciId",
                table: "Customers",
                column: "SorumluKullaniciId");

            migrationBuilder.AddForeignKey(
                name: "FK_Customers_Users_SorumluKullaniciId",
                table: "Customers",
                column: "SorumluKullaniciId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Customers_Users_SorumluKullaniciId",
                table: "Customers");

            migrationBuilder.DropIndex(
                name: "IX_Customers_LeadStatus",
                table: "Customers");

            migrationBuilder.DropIndex(
                name: "IX_Customers_SorumluKullaniciId",
                table: "Customers");

            migrationBuilder.DropColumn(
                name: "AdayOnayTarihi",
                table: "Customers");

            migrationBuilder.DropColumn(
                name: "FirsatAcilisTarihi",
                table: "Customers");

            migrationBuilder.DropColumn(
                name: "LeadReminderSentAt",
                table: "Customers");

            migrationBuilder.DropColumn(
                name: "LeadStatus",
                table: "Customers");

            migrationBuilder.DropColumn(
                name: "Not",
                table: "Customers");

            migrationBuilder.DropColumn(
                name: "SorumluKullaniciId",
                table: "Customers");
        }
    }
}
