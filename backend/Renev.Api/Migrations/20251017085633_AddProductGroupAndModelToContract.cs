using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddProductGroupAndModelToContract : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CustomerContracts_ModelCode",
                table: "CustomerContracts");

            migrationBuilder.DropIndex(
                name: "IX_CustomerContracts_ProductGroupCode",
                table: "CustomerContracts");

            migrationBuilder.DropColumn(
                name: "ModelCode",
                table: "CustomerContracts");

            migrationBuilder.DropColumn(
                name: "ModelDescription",
                table: "CustomerContracts");

            migrationBuilder.DropColumn(
                name: "ProductGroupCode",
                table: "CustomerContracts");

            migrationBuilder.DropColumn(
                name: "ProductGroupDescription",
                table: "CustomerContracts");


            migrationBuilder.AddColumn<string>(
                name: "ModelCode",
                table: "CustomerContractLines",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ModelDescription",
                table: "CustomerContractLines",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ProductGroupCode",
                table: "CustomerContractLines",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ProductGroupDescription",
                table: "CustomerContractLines",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateIndex(
                name: "IX_CustomerContractLines_ModelCode",
                table: "CustomerContractLines",
                column: "ModelCode");

            migrationBuilder.CreateIndex(
                name: "IX_CustomerContractLines_ProductGroupCode",
                table: "CustomerContractLines",
                column: "ProductGroupCode");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CustomerContractLines_ModelCode",
                table: "CustomerContractLines");

            migrationBuilder.DropIndex(
                name: "IX_CustomerContractLines_ProductGroupCode",
                table: "CustomerContractLines");

            migrationBuilder.DropColumn(
                name: "ModelCode",
                table: "CustomerContractLines");

            migrationBuilder.DropColumn(
                name: "ModelDescription",
                table: "CustomerContractLines");

            migrationBuilder.DropColumn(
                name: "ProductGroupCode",
                table: "CustomerContractLines");

            migrationBuilder.DropColumn(
                name: "ProductGroupDescription",
                table: "CustomerContractLines");

            migrationBuilder.AddColumn<string>(
                name: "ModelCode",
                table: "CustomerContracts",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ModelDescription",
                table: "CustomerContracts",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ProductGroupCode",
                table: "CustomerContracts",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ProductGroupDescription",
                table: "CustomerContracts",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");


            migrationBuilder.CreateIndex(
                name: "IX_CustomerContracts_ModelCode",
                table: "CustomerContracts",
                column: "ModelCode");

            migrationBuilder.CreateIndex(
                name: "IX_CustomerContracts_ProductGroupCode",
                table: "CustomerContracts",
                column: "ProductGroupCode");
        }
    }
}
