using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using System.Security.Claims;
using Renev.Api.Services;
using Renev.Api.Domain.Enums; // YENİ: Enum'larımızı kullanmak için ekledik.

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CustomersController : ControllerBase
{
    private readonly RenevDbContext _context;
    private readonly ILogger<CustomersController> _logger;

    // Not: INebimV3Service artık doğrudan kullanılmadığı için constructor'dan kaldırıldı.
    // Tüm Nebim iletişimi Outbox pattern üzerinden asenkron yürüyecek.
    public CustomersController(RenevDbContext context, ILogger<CustomersController> logger)
    {
        _context = context;
        _logger = logger;
    }

    // DEĞİŞTİ: Artık entity yerine DTO dönüyoruz. Bu, frontend'e sadece gerekli veriyi göndermemizi sağlar.
    [HttpGet]
    public async Task<ActionResult<IEnumerable<CustomerDto>>> GetCustomers()
    {
        return await _context.Customers
            .OrderBy(c => c.CurrAccDescription)
            .Select(c => new CustomerDto( // Entity'den DTO'ya dönüşüm
                c.Id,
                c.CurrAccCode,
                c.CurrAccDescription,
                c.CustomerType,
                c.FirstName,
                c.LastName,
                c.Email,
                c.Communications.Select(comm => new CustomerCommunicationDto(comm.CommAddress, comm.CommunicationType)).ToList()
             ))
            .ToListAsync();
    }

    // DEĞİŞTİ: Artık entity yerine DTO dönüyoruz.
    [HttpGet("{id}")]
    public async Task<ActionResult<CustomerDetailDto>> GetCustomer(Guid id)
    {
        var customer = await _context.Customers
            .Include(c => c.Communications)
            .FirstOrDefaultAsync(c => c.Id == id);

        if (customer == null)
        {
            _logger.LogWarning("Customer search failed: No customer found with ID {CustomerId}", id);
            return NotFound();
        }

        // Entity'den DTO'ya dönüşüm
        var dto = new CustomerDetailDto(
               customer.Id,
               customer.CurrAccCode,
               customer.CurrAccDescription,
               customer.CustomerType,
               customer.FirstName,
               customer.LastName,
               customer.Email,
               customer.IdentityNum,
               customer.TaxOffice,
               customer.TaxNumber,
               customer.MersisNum,
               customer.CreditLimit,
               customer.Communications
                   .Select(comm => new CustomerCommunicationDto(comm.CommAddress, comm.CommunicationType)).ToList(),
               customer.Addresses
                   .Select(a => new CustomerAddressDto(a.Address, a.AddressTypeCode, a.CityCode, a.CountryCode, a.StateCode, a.DistrictCode)).ToList()
           );

        return dto;
    }

    [HttpPost]
    public async Task<ActionResult<CustomerDto>> CreateCustomer(CreateCustomerDto dto)
    {
        // GÜNCELLENDİ: Eşleştirme (mapping) yeni DTO ve entity yapısına göre güncellendi.
        var customer = new Customer
        {
            // YENİ MANTIK: Eğer perakende ise Ad+Soyad'dan bir açıklama oluştur, değilse DTO'dan geleni kullan.
            CurrAccDescription = dto.CustomerType == CustomerTypeCode.PerakendeMusteri
              ? $"{dto.FirstName} {dto.LastName}"
                 : dto.CurrAccDescription,
            CustomerType = dto.CustomerType,
            FirstName = dto.FirstName,
            LastName = dto.LastName,
            IdentityNum = dto.IdentityNum,
            TaxOffice = dto.TaxOffice,
            TaxNumber = dto.TaxNumber,
            MersisNum = dto.MersisNum,
            CreditLimit = dto.CreditLimit,
            Addresses = dto.Addresses.Select(a => new CustomerAddress
            {
                Address = a.Address,
                AddressTypeCode = a.AddressTypeCode ?? "2",
                CityCode = a.CityCode,
                CountryCode = a.CountryCode ?? "TR",
                StateCode = a.StateCode,
                DistrictCode = a.DistrictCode
            }).ToList(),
            Communications = dto.Communications.Select(c => new CustomerCommunication
            {
                CommAddress = c.CommAddress,
                CommunicationType = c.CommunicationType // Artık enum olarak atanıyor
            }).ToList()
        };

        // E-posta iletişimini ana Customer entity'sindeki Email alanına da kopyalayalım
        customer.Email = dto.Communications
            .FirstOrDefault(c => c.CommunicationType == CommunicationTypeCode.EPosta)?.CommAddress ?? string.Empty;

        var outboxMessage = new OutboxMessage
        {
            Type = "CustomerCreated",
            Content = System.Text.Json.JsonSerializer.Serialize(new { customer.Id })
        };

        await _context.Customers.AddAsync(customer);
        await _context.OutboxMessages.AddAsync(outboxMessage);

        await _context.SaveChangesAsync();

        _logger.LogInformation("Customer '{CurrAccDescription}' and Outbox message created.", customer.CurrAccDescription);
        var customerDto = new CustomerDto(
            customer.Id,
            customer.CurrAccCode,
            customer.CurrAccDescription,
            customer.CustomerType,
            customer.FirstName,
            customer.LastName,
            customer.Email,
            customer.Communications.Select(comm => new CustomerCommunicationDto(comm.CommAddress, comm.CommunicationType)).ToList()
        );
        return CreatedAtAction(nameof(GetCustomer), new { id = customer.Id }, customerDto);
    }

    // ÖNEMLİ DEĞİŞİKLİK: Update işlemi de artık Outbox Pattern kullanıyor.
    // ...
    // Dosya: Controllers/CustomersController.cs

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateCustomer(Guid id, UpdateCustomerDto dto)
    {
        if (id != dto.Id)
        {
            return BadRequest("ID uyuşmazlığı.");
        }

        var customerInDb = await _context.Customers
            .Include(c => c.Addresses)
            .Include(c => c.Communications)
            .FirstOrDefaultAsync(c => c.Id == id);

        if (customerInDb == null)
        {
            _logger.LogWarning("Update failed: No customer found with ID {CustomerId}", id);
            return NotFound();
        }

        // 1. Ana müşteri bilgilerini DTO'dan entity'e aktar
        customerInDb.CurrAccDescription = dto.CustomerType == CustomerTypeCode.PerakendeMusteri
            ? $"{dto.FirstName} {dto.LastName}"
            : dto.CurrAccDescription;
        customerInDb.CustomerType = dto.CustomerType;
        customerInDb.FirstName = dto.FirstName;
        customerInDb.LastName = dto.LastName;
        customerInDb.IdentityNum = dto.IdentityNum;
        customerInDb.TaxOffice = dto.TaxOffice;
        customerInDb.TaxNumber = dto.TaxNumber;
        customerInDb.MersisNum = dto.MersisNum;
        customerInDb.CreditLimit = dto.CreditLimit;
        customerInDb.IsActive = dto.IsActive;
        customerInDb.UpdatedAt = DateTime.UtcNow;
        customerInDb.Email = dto.Communications
            .FirstOrDefault(c => c.CommunicationType == CommunicationTypeCode.EPosta)?.CommAddress ?? string.Empty;

        // 2. Mevcut ilişkili kayıtları sil
        _context.CustomerAddresses.RemoveRange(customerInDb.Addresses);
        _context.CustomerCommunications.RemoveRange(customerInDb.Communications);

        // 3. DTO'dan gelen yeni kayıtları oluştur
        // DÜZELTİLMİŞ SATIRLAR:
        var newAddresses = dto.Addresses.Select(a => new CustomerAddress
        {
            CustomerId = id, // Foreign key'i bağlıyoruz
            Address = a.Address,
            AddressTypeCode = a.AddressTypeCode ?? "2",
            CityCode = a.CityCode,
            CountryCode = a.CountryCode ?? "TR",
            StateCode = a.StateCode,
            DistrictCode = a.DistrictCode
        }).ToList();

        var newCommunications = dto.Communications.Select(c => new CustomerCommunication
        {
            CustomerId = id, // Foreign key'i bağlıyoruz
            CommAddress = c.CommAddress,
            CommunicationType = c.CommunicationType
        }).ToList();

        await _context.CustomerAddresses.AddRangeAsync(newAddresses);
        await _context.CustomerCommunications.AddRangeAsync(newCommunications);

        // 4. Outbox Mesajı Oluştur
        var outboxMessage = new OutboxMessage
        {
            Type = "CustomerUpdated",
            Content = System.Text.Json.JsonSerializer.Serialize(new { customerInDb.Id })
        };
        await _context.OutboxMessages.AddAsync(outboxMessage);

        // 5. Tüm değişiklikleri kaydet
        await _context.SaveChangesAsync();
        _logger.LogInformation("Customer {CustomerId} updated locally. Outbox message for sync created.", id);

        return NoContent();
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteCustomer(Guid id)
    {
        // ... Delete metodu aynı kalabilir, sadece logdaki alan adı değişir ...
        var customer = await _context.Customers.FindAsync(id);
        if (customer == null)
        {
            return NotFound();
        }
        var userId = User.FindFirstValue("sub");
        _context.Customers.Remove(customer);
        await _context.SaveChangesAsync();
        _logger.LogInformation(
            "Customer DELETED successfully. Description: {CurrAccDescription}, CustomerId: {CustomerId}, DeletedBy: {UserId}",
            customer.CurrAccDescription, customer.Id, userId);
        return NoContent();
    }
}