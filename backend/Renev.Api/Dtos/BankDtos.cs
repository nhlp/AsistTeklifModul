using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Dtos;

    // Banka listesi için kullanılacak DTO
    public record BankListItemDto(
        string BankCode, // BankCode
        string BankDescription  // BankDescription
    );


    // Banka Şubesi listesi için kullanılacak DTO
    public record BankBranchListItemDto(
        string BankBranchCode, // BankBranchCode
        string Description  // Description (Şube Adı)
    );
