using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddProductGroupAndModelToQuoteLine : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
        

            migrationBuilder.AddColumn<string>(
                name: "ModelCode",
                table: "QuoteLines",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ModelDescription",
                table: "QuoteLines",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ProductGroupCode",
                table: "QuoteLines",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ProductGroupDescription",
                table: "QuoteLines",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ModelCode",
                table: "QuoteLines");

            migrationBuilder.DropColumn(
                name: "ModelDescription",
                table: "QuoteLines");

            migrationBuilder.DropColumn(
                name: "ProductGroupCode",
                table: "QuoteLines");

            migrationBuilder.DropColumn(
                name: "ProductGroupDescription",
                table: "QuoteLines");

       
        }
    }
}
