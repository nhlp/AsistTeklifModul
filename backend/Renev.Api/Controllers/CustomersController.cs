using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize] // Bu controller'a sadece giriş yapmış kullanıcılar erişebilir.
public class CustomersController : ControllerBase
{
    private readonly RenevDbContext _context;

    public CustomersController(RenevDbContext context)
    {
        _context = context;
    }

    // GET: api/customers
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Customer>>> GetCustomers()
    {
        return await _context.Customers.OrderBy(c => c.CompanyName).ToListAsync();
    }

    // YENİ EKLENDİ - GET: api/customers/{id}
    [HttpGet("{id}")]
    public async Task<ActionResult<Customer>> GetCustomer(Guid id)
    {
        var customer = await _context.Customers.FindAsync(id);

        if (customer == null)
        {
            return NotFound();
        }

        return customer;
    }

    // POST: api/customers
    [HttpPost]
    public async Task<ActionResult<Customer>> CreateCustomer(CreateCustomerDto dto)
    {
        var customer = new Customer
        {
            CompanyName = dto.CompanyName,
            ContactPerson = dto.ContactPerson,
            Email = dto.Email,
            PhoneNumber = dto.PhoneNumber
        };

        _context.Customers.Add(customer);
        await _context.SaveChangesAsync();

        // Oluşturulan müşteriyi, ID'si ile birlikte geri döndürür.
        return CreatedAtAction(nameof(GetCustomer), new { id = customer.Id }, customer);
    }

    // YENİ EKLENDİ - PUT: api/customers/{id}
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateCustomer(Guid id, UpdateCustomerDto dto)
    {
        if (id != dto.Id)
        {
            return BadRequest("ID uyuşmazlığı.");
        }

        var customer = await _context.Customers.FindAsync(id);

        if (customer == null)
        {
            return NotFound();
        }

        customer.CompanyName = dto.CompanyName;
        customer.ContactPerson = dto.ContactPerson;
        customer.Email = dto.Email;
        customer.PhoneNumber = dto.PhoneNumber;

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            if (!_context.Customers.Any(e => e.Id == id))
            {
                return NotFound();
            }
            else
            {
                throw;
            }
        }

        return NoContent(); // Başarılı güncelleme sonrası içerik döndürmeye gerek yok.
    }

    // YENİ EKLENDİ - DELETE: api/customers/{id}
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteCustomer(Guid id)
    {
        var customer = await _context.Customers.FindAsync(id);
        if (customer == null)
        {
            return NotFound();
        }

        _context.Customers.Remove(customer);
        await _context.SaveChangesAsync();

        return NoContent(); // Başarılı silme sonrası içerik döndürmeye gerek yok.
    }
}
