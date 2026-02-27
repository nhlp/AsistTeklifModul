using System.ComponentModel.DataAnnotations;

namespace Renev.Api.Dtos;

public class RequestRevisionDto
{
    [Required]
    public Guid ContractId { get; set; }

    [Required]
    [MaxLength(500)]
    public string RevisionNote { get; set; } = string.Empty;
}
