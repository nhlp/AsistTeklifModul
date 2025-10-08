// Controllers/NebimTestController.cs
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class NebimTestController : ControllerBase
{
    private readonly RenevDbContext _context;
    private readonly ILogger<NebimTestController> _logger;

    public NebimTestController(
        RenevDbContext context,
        ILogger<NebimTestController> logger)
    {
        _context = context;
        _logger = logger;
    }

    /// <summary>
    /// Müşterinin local adreslerini ve Nebim PostalAddressID'lerini göster
    /// </summary>
    [HttpGet("customer/{customerId}/addresses")]
    public async Task<ActionResult> GetCustomerAddresses(Guid customerId)
    {
        try
        {
            var customer = await _context.Customers
                .Include(c => c.Addresses)
                .FirstOrDefaultAsync(c => c.Id == customerId);

            if (customer == null)
                return NotFound($"Customer {customerId} not found");

            return Ok(new
            {
                success = true,
                customerId = customer.Id,
                currAccCode = customer.CurrAccCode,
                addresses = customer.Addresses.Select(a => new
                {
                    localId = a.Id,
                    nebimPostalAddressId = a.NebimPostalAddressId,
                    hasNebimId = a.NebimPostalAddressId.HasValue && a.NebimPostalAddressId != Guid.Empty,
                    address = a.Address,
                    addressTypeCode = a.AddressTypeCode,
                    cityCode = a.CityCode
                }).ToList()
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting customer addresses");
            return StatusCode(500, new { success = false, error = ex.Message });
        }
    }

    /// <summary>
    /// CurrAccCode ile müşteri bul
    /// </summary>
    [HttpGet("by-curracccode/{currAccCode}")]
    public async Task<ActionResult> GetCustomerByCurrAccCode(string currAccCode)
    {
        try
        {
            var customer = await _context.Customers
                .Include(c => c.Addresses)
                .FirstOrDefaultAsync(c => c.CurrAccCode == currAccCode);

            if (customer == null)
                return NotFound($"Customer with CurrAccCode {currAccCode} not found");

            return Ok(new
            {
                success = true,
                customerId = customer.Id,
                currAccCode = customer.CurrAccCode,
                customerName = customer.CurrAccDescription,
                addressCount = customer.Addresses.Count,
                addressesWithNebimId = customer.Addresses.Count(a => a.NebimPostalAddressId.HasValue)
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting customer by CurrAccCode");
            return StatusCode(500, new { success = false, error = ex.Message });
        }
    }
}