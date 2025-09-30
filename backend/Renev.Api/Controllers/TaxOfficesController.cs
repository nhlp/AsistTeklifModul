// Controllers/TaxOfficesController.cs 
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Dtos; 
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize] // Bu endpoint'e sadece yetkili kullanıcılar erişebilmeli
public class TaxOfficesController : ControllerBase
{
    private readonly RenevDbContext _context;

    public TaxOfficesController(RenevDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TaxOfficeDto>>> GetTaxOffices()
    {
    
        var taxOffices = await _context.TaxOffices 
            .OrderBy(to => to.TaxOfficeDescription)
            .Select(to => new TaxOfficeDto(to.TaxOfficeCode, to.TaxOfficeDescription))
            .ToListAsync();

        return Ok(taxOffices);
    }
}