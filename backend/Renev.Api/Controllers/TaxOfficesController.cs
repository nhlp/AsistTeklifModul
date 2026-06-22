using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Renev.Api.Dtos; 
using Renev.Api.Services;

namespace Renev.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class TaxOfficesController : ControllerBase
{
    private readonly INebimV3Service _nebimService;

    public TaxOfficesController(INebimV3Service nebimService)
    {
        _nebimService = nebimService;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TaxOfficeDto>>> GetTaxOffices([FromQuery] string? searchTerm)
    {
        if (string.IsNullOrWhiteSpace(searchTerm) || searchTerm.Length < 3)
        {
            return Ok(Enumerable.Empty<TaxOfficeDto>());
        }

        var taxOffices = await _nebimService.SearchTaxOfficesAsync(searchTerm);

        return Ok(taxOffices);
    }
}