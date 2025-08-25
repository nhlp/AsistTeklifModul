using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize] // Bu controller'a sadece giriş yapmış kullanıcılar erişebilir
public class CustomersController : ControllerBase
{
    private readonly RenevDbContext _context;

    public CustomersController(RenevDbContext context)
    {
        _context = context;
    }

    // GET: api/customers
    [HttpGet]
    public async Task<IActionResult> GetCustomers()
    {
        var customers = await _context.Customers
            .Select(c => new CustomerDto(c.Id, c.CompanyName, c.ContactPerson, c.Email, c.PhoneNumber, c.Address))
            .ToListAsync();
        
        return Ok(customers);
    }

    // POST: api/customers
    [HttpPost]
    public async Task<IActionResult> CreateCustomer(CreateCustomerDto dto)
    {
        var newCustomer = new Customer
        {
            CompanyName = dto.CompanyName,
            ContactPerson = dto.ContactPerson,
            Email = dto.Email,
            PhoneNumber = dto.PhoneNumber,
            Address = dto.Address,
            TaxOffice = dto.TaxOffice,
            TaxNumber = dto.TaxNumber
        };

        await _context.Customers.AddAsync(newCustomer);
        await _context.SaveChangesAsync();

        var customerDto = new CustomerDto(newCustomer.Id, newCustomer.CompanyName, newCustomer.ContactPerson, newCustomer.Email, newCustomer.PhoneNumber, newCustomer.Address);

        return CreatedAtAction(nameof(GetCustomers), new { id = newCustomer.Id }, customerDto);
    }
}
