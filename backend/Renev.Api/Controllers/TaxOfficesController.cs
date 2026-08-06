using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class TaxOfficesController : ControllerBase
{
    private readonly RenevDbContext _db;

    public TaxOfficesController(RenevDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TaxOfficeDto>>> GetTaxOffices([FromQuery] string? searchTerm)
    {
        if (string.IsNullOrWhiteSpace(searchTerm) || searchTerm.Length < 3)
        {
            return Ok(Enumerable.Empty<TaxOfficeDto>());
        }

        var taxOffices = await _db.TaxOffices
            .Where(t => t.TaxOfficeDescription.Contains(searchTerm) || t.TaxOfficeCode.Contains(searchTerm))
            .OrderBy(t => t.TaxOfficeDescription)
            .Take(50)
            .Select(t => new TaxOfficeDto(t.TaxOfficeCode, t.TaxOfficeDescription))
            .ToListAsync();

        return Ok(taxOffices);
    }
}
