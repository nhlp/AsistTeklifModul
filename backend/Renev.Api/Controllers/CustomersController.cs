using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using System.Security.Claims;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CustomersController : ControllerBase
{
    private readonly RenevDbContext _context;
    private readonly ILogger<CustomersController> _logger; // YENİ: Logger eklendi

    // YENİ: Constructor'a ILogger<CustomersController> logger parametresi eklendi.
    public CustomersController(RenevDbContext context, ILogger<CustomersController> logger)
    {
        _context = context;
        _logger = logger; // YENİ: Logger enjekte edildi.
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Customer>>> GetCustomers()
    {
        return await _context.Customers.OrderBy(c => c.CompanyName).ToListAsync();
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Customer>> GetCustomer(Guid id)
    {
        var customer = await _context.Customers.FindAsync(id);
        if (customer == null)
        {
            _logger.LogWarning("Customer search failed: No customer found with ID {CustomerId}", id);
            return NotFound();
        }
        return customer;
    }

    [HttpPost]
    public async Task<ActionResult<Customer>> CreateCustomer(CreateCustomerDto dto)
    {
        var userId = User.FindFirstValue("sub"); // Eylemi yapan kullanıcıyı al
        var customer = new Customer
        {
            Id = Guid.NewGuid(),
            CompanyName = dto.CompanyName,
            ContactPerson = dto.ContactPerson,
            Email = dto.Email,
            PhoneNumber = dto.PhoneNumber,
            Address = dto.Address,
            TaxOffice = dto.TaxOffice,
            TaxNumber = dto.TaxNumber,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        try
        {
            _context.Customers.Add(customer);
            await _context.SaveChangesAsync();

            _logger.LogInformation(
                "Customer created successfully. Company: {CompanyName}, CustomerId: {CustomerId}, CreatedBy: {UserId}",
                customer.CompanyName, customer.Id, userId);

            return CreatedAtAction(nameof(GetCustomer), new { id = customer.Id }, customer);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex,
                "Error creating customer. Company: {CompanyName}, CreatedBy: {UserId}",
                dto.CompanyName, userId);

            return StatusCode(500, "An internal error occurred while creating the customer.");
        }
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateCustomer(Guid id, UpdateCustomerDto dto)
    {
        if (id != dto.Id) return BadRequest("ID mismatch.");

        var customer = await _context.Customers.FindAsync(id);
        if (customer == null)
        {
            _logger.LogWarning("Update failed: No customer found with ID {CustomerId}", id);
            return NotFound();
        }

        var userId = User.FindFirstValue("sub");

        customer.CompanyName = dto.CompanyName;
        customer.ContactPerson = dto.ContactPerson;
        customer.Email = dto.Email;
        customer.PhoneNumber = dto.PhoneNumber;
        customer.Address = dto.Address;
        customer.TaxOffice = dto.TaxOffice;
        customer.TaxNumber = dto.TaxNumber;
        customer.IsActive = dto.IsActive;

        await _context.SaveChangesAsync();

        _logger.LogInformation("Customer updated successfully. CustomerId: {CustomerId}, UpdatedBy: {UserId}", id, userId);
        return NoContent();
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteCustomer(Guid id)
    {
        var customer = await _context.Customers.FindAsync(id);
        if (customer == null)
        {
            return NotFound();
        }

        var userId = User.FindFirstValue("sub");
        _context.Customers.Remove(customer);
        await _context.SaveChangesAsync();

        _logger.LogInformation(
            "Customer DELETED successfully. Company: {CompanyName}, CustomerId: {CustomerId}, DeletedBy: {UserId}",
            customer.CompanyName, customer.Id, userId);

        return NoContent();
    }
}

