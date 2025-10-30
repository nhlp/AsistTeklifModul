using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Renev.Api.Migrations
{
    /// <inheritdoc />
    public partial class Quote_RemoveTaxAndCurrency_AddPaymentPlan2 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ItemDescription",
                table: "QuoteLines");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ItemDescription",
                table: "QuoteLines",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");
        }
    }
}
