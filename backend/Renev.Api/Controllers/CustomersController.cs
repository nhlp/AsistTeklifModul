// Controllers/CustomersController.cs - TAM DÜZELTİLMİŞ VERSİYON

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using System.Security.Claims;
using Renev.Api.Services;
using Renev.Api.Domain.Enums;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CustomersController : ControllerBase
{
    private readonly RenevDbContext _context;
    private readonly ILogger<CustomersController> _logger;

    public CustomersController(RenevDbContext context, ILogger<CustomersController> logger)
    {
        _context = context;
        _logger = logger;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<CustomerDto>>> GetCustomers()
    {
        return await _context.Customers
            .Where(c => !c.IsDeleted) // Soft delete kontrolü
            .OrderByDescending(c => c.CreatedAt) // En yeni en üstte
            .Select(c => new CustomerDto(
                c.Id,
                c.CurrAccCode,
                c.CurrAccDescription ?? string.Empty,
                c.CustomerType,
                c.FirstName,
                c.LastName,
                c.Email,
                c.Communications.Select(comm => new CustomerCommunicationDto(
                    comm.CommAddress,
                    comm.CommunicationType
                )).ToList()
            ))
            .ToListAsync();
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<CustomerDetailDto>> GetCustomer(Guid id)
    {
        var customer = await _context.Customers
            .Include(c => c.Communications)
            .Include(c => c.Addresses)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted); // Soft delete kontrolü eklendi

        if (customer == null)
        {
            _logger.LogWarning("Customer not found or deleted: {CustomerId}", id);
            return NotFound("Müşteri bulunamadı veya silinmiş.");
        }

        var dto = new CustomerDetailDto(
            customer.Id,
            customer.CurrAccCode,
            customer.CurrAccDescription ?? string.Empty,
            customer.CustomerType,
            customer.FirstName,
            customer.LastName,
            customer.Email,
            customer.IdentityNum,
            customer.TaxOffice,
            customer.TaxNumber,
            customer.MersisNum,
            customer.CreditLimit,
            customer.Communications.Select(comm => new CustomerCommunicationDto(
                comm.CommAddress,
                comm.CommunicationType
            )).ToList(),
            customer.Addresses.Select(a => new CustomerAddressDto(
                a.Address,
                a.AddressTypeCode,
                a.CityCode,
                a.CountryCode,
                a.StateCode,
                a.DistrictCode
            )).ToList()
        );

        return dto;
    }

    [HttpPost]
    public async Task<ActionResult<CustomerDto>> CreateCustomer(CreateCustomerDto dto)
    {
        try
        {
            if (!ModelState.IsValid)
            {
                var errors = ModelState
                    .Where(x => x.Value.Errors.Count > 0)
                    .ToDictionary(
                        kvp => kvp.Key,
                        kvp => kvp.Value.Errors.Select(e => e.ErrorMessage).ToArray()
                    );

                _logger.LogWarning("Invalid ModelState for CreateCustomer. Errors: {ValidationErrors}",
                    System.Text.Json.JsonSerializer.Serialize(errors));

                return BadRequest(ModelState);
            }

            var customer = new Customer
            {
                CurrAccDescription = dto.CustomerType == CustomerTypeCode.PerakendeMusteri
                    ? $"{dto.FirstName?.Trim()} {dto.LastName?.Trim()}"
                    : dto.CurrAccDescription?.Trim(),
                CustomerType = dto.CustomerType,
                FirstName = dto.FirstName?.Trim(),
                LastName = dto.LastName?.Trim(),
                IdentityNum = dto.IdentityNum?.Trim(),
                TaxOffice = dto.TaxOffice?.Trim(),
                TaxNumber = dto.TaxNumber?.Trim(),
                MersisNum = dto.MersisNum?.Trim(),
                CreditLimit = dto.CreditLimit,
                Addresses = dto.Addresses?.Select(a => new CustomerAddress
                {
                    Address = a.Address?.Trim(),
                    AddressTypeCode = a.AddressTypeCode ?? "2",
                    CityCode = a.CityCode?.Trim(),
                    CountryCode = a.CountryCode ?? "TR",
                    StateCode = a.StateCode?.Trim(),
                    DistrictCode = a.DistrictCode?.Trim()
                }).ToList() ?? new List<CustomerAddress>(),
                Communications = dto.Communications?.Select(c => new CustomerCommunication
                {
                    CommAddress = c.CommAddress?.Trim(),
                    CommunicationType = c.CommunicationType
                }).ToList() ?? new List<CustomerCommunication>(),
                // Soft delete için başlangıç değerleri
                IsDeleted = false
            };

            customer.Email = customer.Communications
                .FirstOrDefault(c => c.CommunicationType == CommunicationTypeCode.EPosta)?.CommAddress ?? string.Empty;

            var outboxMessage = new OutboxMessage
            {
                Type = "CustomerCreated",
                Content = System.Text.Json.JsonSerializer.Serialize(new { customer.Id })
            };

            await _context.Customers.AddAsync(customer);
            await _context.OutboxMessages.AddAsync(outboxMessage);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Customer '{CurrAccDescription}' created successfully with ID {CustomerId}",
                customer.CurrAccDescription, customer.Id);

            var customerDto = new CustomerDto(
                customer.Id,
                customer.CurrAccCode,
                customer.CurrAccDescription ?? string.Empty,
                customer.CustomerType,
                customer.FirstName,
                customer.LastName,
                customer.Email,
                customer.Communications.Select(comm => new CustomerCommunicationDto(
                    comm.CommAddress,
                    comm.CommunicationType
                )).ToList()
            );

            return CreatedAtAction(nameof(GetCustomer), new { id = customer.Id }, customerDto);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating customer");
            return StatusCode(500, "Müşteri oluşturulurken hata oluştu.");
        }
    }

 [HttpPost("update/{id}")]
    public async Task<IActionResult> UpdateCustomer(Guid id, UpdateCustomerDto dto)
    {
        if (id != dto.Id)
        {
            return BadRequest("ID uyuşmazlığı.");
        }

        var customerInDb = await _context.Customers
            .Include(c => c.Addresses)
            .Include(c => c.Communications)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted); // Soft delete kontrolü

        if (customerInDb == null)
        {
            _logger.LogWarning("Update failed: Customer not found or deleted: {CustomerId}", id);
            return NotFound("Müşteri bulunamadı veya silinmiş.");
        }

        try
        {
            // 1. Ana müşteri bilgilerini güncelle
            customerInDb.CurrAccDescription = dto.CustomerType == CustomerTypeCode.PerakendeMusteri
                ? $"{dto.FirstName?.Trim()} {dto.LastName?.Trim()}"
                : dto.CurrAccDescription?.Trim();

            customerInDb.CustomerType = dto.CustomerType;
            customerInDb.FirstName = dto.FirstName?.Trim();
            customerInDb.LastName = dto.LastName?.Trim();
            customerInDb.IdentityNum = dto.IdentityNum?.Trim();
            customerInDb.TaxOffice = dto.TaxOffice?.Trim();
            customerInDb.TaxNumber = dto.TaxNumber?.Trim();
            customerInDb.MersisNum = dto.MersisNum?.Trim();
            customerInDb.CreditLimit = dto.CreditLimit;
            customerInDb.UpdatedAt = DateTime.UtcNow;

            customerInDb.Email = dto.Communications
                .FirstOrDefault(c => c.CommunicationType == CommunicationTypeCode.EPosta)?.CommAddress ?? string.Empty;

            // 2. İletişim ve adres bilgilerini güncelle
            _context.CustomerAddresses.RemoveRange(customerInDb.Addresses);
            _context.CustomerCommunications.RemoveRange(customerInDb.Communications);

            var newAddresses = dto.Addresses.Select(a => new CustomerAddress
            {
                CustomerId = id,
                Address = a.Address?.Trim(),
                AddressTypeCode = a.AddressTypeCode ?? "2",
                CityCode = a.CityCode?.Trim(),
                CountryCode = a.CountryCode ?? "TR",
                StateCode = a.StateCode?.Trim(),
                DistrictCode = a.DistrictCode?.Trim()
            }).ToList();

            var newCommunications = dto.Communications.Select(c => new CustomerCommunication
            {
                CustomerId = id,
                CommAddress = c.CommAddress?.Trim(),
                CommunicationType = c.CommunicationType
            }).ToList();

            await _context.CustomerAddresses.AddRangeAsync(newAddresses);
            await _context.CustomerCommunications.AddRangeAsync(newCommunications);

            // 3. Nebim'de güncelleme için outbox mesajı
            if (!string.IsNullOrEmpty(customerInDb.CurrAccCode))
            {
                var outboxMessage = new OutboxMessage
                {
                    Type = "CustomerUpdated",
                    Content = System.Text.Json.JsonSerializer.Serialize(new { Id = customerInDb.Id })
                };
                await _context.OutboxMessages.AddAsync(outboxMessage);
            }

            // 4. Tüm değişiklikleri kaydet
            await _context.SaveChangesAsync();

            _logger.LogInformation("Customer {CustomerId} updated successfully. CurrAccCode: {CurrAccCode}",
                id, customerInDb.CurrAccCode ?? "None");

            return Ok(new
            {
                message = "Müşteri başarıyla güncellendi.",
                id = customerInDb.Id,
                currAccCode = customerInDb.CurrAccCode
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating customer {CustomerId}", id);
            return StatusCode(500, new
            {
                message = "Müşteri güncellenirken hata oluştu.",
                detail = ex.Message
            });
        }
    }

      [HttpPost("deactivate/{id}")]
    public async Task<IActionResult> DeactivateCustomer(Guid id)
    {
        var customer = await _context.Customers
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted);

        if (customer == null)
        {
            return NotFound("Müşteri bulunamadı veya zaten silinmiş.");
        }

        try
        {
            var userId = User.FindFirstValue("sub") ?? "system";
            
            // Soft delete (Veritabanında pasife çekme)
            customer.IsDeleted = true;
            customer.DeletedAt = DateTime.UtcNow;
            customer.DeletedBy = userId;

            // Eğer Nebim'de kayıtlı ise, Nebim'de de pasif yapmak için outbox mesajı
            if (!string.IsNullOrEmpty(customer.CurrAccCode))
            {
                var outboxMessage = new OutboxMessage
                {
                    // Bu mesaj tipi Nebim'de pasifleştirme (yani özel bir güncelleme) tetikleyecek
                    Type = "CustomerDeactivated", 
                    Content = System.Text.Json.JsonSerializer.Serialize(new { CustomerId = customer.Id })
                };
                await _context.OutboxMessages.AddAsync(outboxMessage);
            }

            await _context.SaveChangesAsync();
            
            _logger.LogInformation("Customer soft-deleted: {CustomerId}", id);
            
            // Başarılı silme işleminden sonra 204 No Content dönmek best practice'dir.
            return NoContent(); 
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deactivating customer {CustomerId}", id);
            return StatusCode(500, new { message = "Müşteri pasifleştirilirken hata oluştu.", detail = ex.Message });
        }
    }
}