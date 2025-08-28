// File: backend/src/Renev.Api/Controllers/CustomersController.cs

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos; // DTO'larınızın namespace'i
using Renev.Api.Infrastructure.Persistence;

namespace Renev.Api.Controllers
{
    [ApiController]
    [Route("api/v1/[controller]")] // Versiyonlama eklendi
    [Authorize]
    public class CustomersController : ControllerBase
    {
        private readonly RenevDbContext _context;

        public CustomersController(RenevDbContext context)
        {
            _context = context;
        }

        // GET: api/v1/customers
        [HttpGet]
        // ActionResult<T> ile hem dönüş tipi netleşti, hem de Swagger daha akıllı hale geldi.
        [ProducesResponseType(StatusCodes.Status200OK)]
        public async Task<ActionResult<IEnumerable<CustomerDto>>> GetCustomers()
        {
            var customers = await _context.Customers
                .Select(c => new CustomerDto(c.Id, c.CompanyName, c.ContactPerson, c.Email, c.PhoneNumber, c.Address))
                .ToListAsync();
            
            return Ok(customers);
        }

        // POST: api/v1/customers
        [HttpPost]
        [ProducesResponseType(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        // DTO'yu hem girdi hem çıktı olarak net bir şekilde belirtiyoruz.
        public async Task<ActionResult<CustomerDto>> CreateCustomer(CreateCustomerDto dto)
        {
            // ModelState kontrolü DTO'lardaki [Required] gibi kurallar için önemli
            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }
            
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

            // GetCustomer diye bir metodumuz olmadığı için şimdilik route bilgisi veriyoruz.
            // İdealde bir GetCustomer(id) metodu olur ve nameof(GetCustomer) kullanılır.
            return CreatedAtAction("GetCustomers", new { id = newCustomer.Id }, customerDto);
        }
    }
}