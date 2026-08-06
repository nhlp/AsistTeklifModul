// Controllers/CustomersController.cs - PROSPECT DESTEĞİ EKLENDİ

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
    private readonly INebimV3Service _nebimService;

    public CustomersController(RenevDbContext context, ILogger<CustomersController> logger, INebimV3Service nebimService)
    {
        _context = context;
        _logger = logger;
        _nebimService = nebimService;
    }
    /// <summary>
    /// Müşteri arama - sadece searchTerm'e göre filtrele
    /// </summary>
    /// <summary>
    /// Müşterileri arama, filtreleme ve sayfalama
    /// </summary>
    [HttpGet]
    public async Task<ActionResult> GetCustomers(
        [FromQuery] string? searchTerm = null,
        [FromQuery] bool? isProspect = null,
        [FromQuery] CustomerTypeCode? customerType = null,
        [FromQuery] int skip = 0,
        [FromQuery] int take = 50,
        [FromQuery] string sortField = "date",
        [FromQuery] string sortOrder = "desc")
    {
        try
        {
            var query = _context.Customers
                .Where(c => !c.IsDeleted)
                .AsQueryable();

            // 1. Prospect FİLTRESİ
            if (isProspect.HasValue)
            {
                query = query.Where(c => c.IsProspect == isProspect.Value);
            }

            // 2. TİP FİLTRESİ
            if (customerType.HasValue)
            {
                query = query.Where(c => c.CustomerType == customerType.Value);
            }

            // 3. ARAMA FİLTRESİ
            if (!string.IsNullOrWhiteSpace(searchTerm))
            {
                var term = searchTerm.ToLower();
                query = query.Where(c =>
                    (c.CurrAccCode != null && c.CurrAccCode.ToLower().Contains(term)) ||
                    c.CurrAccDescription.ToLower().Contains(term) ||
                    (c.FirstName != null && c.FirstName.ToLower().Contains(term)) ||
                    (c.LastName != null && c.LastName.ToLower().Contains(term))
                );
            }

            // Toplam sayıyı filtrelemeden sonra alıyoruz
            var totalCount = await query.CountAsync();

            // Sayfalama ve sıralama
            query = sortField switch
            {
                "name" => sortOrder == "asc" ? query.OrderBy(c => c.CurrAccDescription) : query.OrderByDescending(c => c.CurrAccDescription),
                "type" => sortOrder == "asc" ? query.OrderBy(c => c.CustomerType) : query.OrderByDescending(c => c.CustomerType),
                "status" => sortOrder == "asc" ? query.OrderBy(c => c.CurrAccCode) : query.OrderByDescending(c => c.CurrAccCode),
                _ => sortOrder == "asc" ? query.OrderBy(c => c.CreatedAt) : query.OrderByDescending(c => c.CreatedAt) // Default date desc
            };

            var customers = await query
                .Skip(skip)
                .Take(take)
                .Select(c => new CustomerDto(
                    c.Id,
                    c.CurrAccCode,
                    c.ProspectCode,
                    c.CurrAccDescription,
                    c.CustomerType,
                    c.FirstName,
                    c.LastName,
                    c.Email,
                    c.IsProspect,
                    c.CreatedAt,
                    c.IsSyncedWithNebim, // YENİ
                    c.LastNebimSyncError, // YENİ
                    c.Communications.Select(comm => new CustomerCommunicationDto(
                        comm.CommAddress,
                        comm.CommunicationType
                    )).ToList(),
                    c.Surum, // YENİ
                    c.LeadStatus // YENİ
                ))
                .ToListAsync();

            return Ok(new { customers, totalCount, skip, take });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting customers");
            return StatusCode(500, new { message = "Müşteri listesi alınamadı." });
        }
    }
    
    /*
    [HttpGet("stats")]
    public async Task<ActionResult> GetCustomerStats()
    {
        try
        {
            var stats = await _context.Customers
                .Where(c => !c.IsDeleted)
                .GroupBy(c => 1)
                .Select(g => new
                {
                    Total = g.Count(),
                    Registered = g.Count(c => c.CurrAccCode != null),
                    Candidates = g.Count(c => c.IsProspect),
                    Wholesale = g.Count(c => c.CustomerType == CustomerTypeCode.ToptanMusteri),
                    Dealer = g.Count(c => c.CustomerType == CustomerTypeCode.Bayi),
                    ConsignmentDealer = g.Count(c => c.CustomerType == CustomerTypeCode.KonsinyeBayi),
                    InternationalCustomer = g.Count(c => c.CustomerType == CustomerTypeCode.YurtDisiMusteri),
                    InternationalDealer = g.Count(c => c.CustomerType == CustomerTypeCode.YurtDisiBayi),
                    Retail = g.Count(c => c.CustomerType == CustomerTypeCode.PerakendeMusteri)
                })
                .FirstOrDefaultAsync();

            return Ok(stats ?? new { Total = 0, Registered = 0, Candidates = 0, Wholesale = 0, Dealer = 0, ConsignmentDealer = 0, InternationalCustomer = 0, InternationalDealer = 0, Retail = 0 });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting customer stats");
            return StatusCode(500, new { message = "İstatistikler alınamadı." });
        }
    }
    */


    [HttpGet("{id:guid}")]
    public async Task<ActionResult<CustomerDetailDto>> GetCustomer(Guid id)
    {
        var customer = await _context.Customers
            .Include(c => c.Communications)
            .Include(c => c.Addresses)
            .Include(c => c.Contacts)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted);

        if (customer == null)
        {
            _logger.LogWarning("Customer not found or deleted: {CustomerId}", id);
            return NotFound("Müşteri bulunamadı veya silinmiş.");
        }

        var dto = new CustomerDetailDto(
            customer.Id,
            customer.CurrAccCode,
            customer.ProspectCode,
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
            customer.IsProspect,
            customer.CreatedAt,
            customer.UpdatedAt,
            customer.IsSyncedWithNebim, // YENİ
            customer.LastNebimSyncError, // YENİ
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
            )).ToList(),
            customer.Contacts.Select(c => new CustomerContactDto(
                c.Name,
                c.Role,
                c.Phone,
                c.Email
            )).ToList(),
            customer.Surum // YENİ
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
                IsProspect = dto.IsProspect, // YENİ
                Surum = dto.Surum?.Trim(), // YENİ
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
                Contacts = dto.Contacts?.Select(c => new CustomerContact
                {
                    Name = c.Name?.Trim(),
                    Role = c.Role?.Trim(),
                    Phone = c.Phone?.Trim(),
                    Email = c.Email?.Trim()
                }).ToList() ?? new List<CustomerContact>(),
                IsDeleted = false
            };

            // Müşteri adayı için özel kod oluştur
            if (dto.IsProspect)
            {
                customer.ProspectCode = await GenerateProspectCodeAsync();
            }

            customer.Email = customer.Communications
                .FirstOrDefault(c => c.CommunicationType == CommunicationTypeCode.EPosta)?.CommAddress ?? string.Empty;

            // Müşteri adayları Nebim'e gönderilmez
            if (!dto.IsProspect)
            {
                var outboxMessage = new OutboxMessage
                {
                    Type = "CustomerCreated",
                    Content = System.Text.Json.JsonSerializer.Serialize(new { customer.Id })
                };
                await _context.OutboxMessages.AddAsync(outboxMessage);
            }

            await _context.Customers.AddAsync(customer);
            await _context.SaveChangesAsync();

            _logger.LogInformation("{CustomerType} '{CurrAccDescription}' created successfully with ID {CustomerId}",
                dto.IsProspect ? "Prospect" : "Customer", customer.CurrAccDescription, customer.Id);

            var customerDto = new CustomerDto(
                customer.Id,
                customer.CurrAccCode,
                customer.ProspectCode,
                customer.CurrAccDescription ?? string.Empty,
                customer.CustomerType,
                customer.FirstName,
                customer.LastName,
                customer.Email,
                customer.IsProspect,
                customer.CreatedAt,
                customer.IsSyncedWithNebim, // YENİ
                customer.LastNebimSyncError, // YENİ
                customer.Communications.Select(comm => new CustomerCommunicationDto(
                    comm.CommAddress,
                    comm.CommunicationType
                )).ToList(),
                customer.Surum // YENİ
            );

            return CreatedAtAction(nameof(GetCustomer), new { id = customer.Id }, customerDto);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating customer");
            return StatusCode(500, "Müşteri oluşturulurken hata oluştu.");
        }
    }

    [HttpPost("update/{id:guid}")]
    public async Task<IActionResult> UpdateCustomer(Guid id, UpdateCustomerDto dto)
    {
        if (id != dto.Id)
        {
            return BadRequest("ID uyuşmazlığı.");
        }

        var customerInDb = await _context.Customers
            .Include(c => c.Addresses)
            .Include(c => c.Communications)
            .Include(c => c.Contacts)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted);

        if (customerInDb == null)
        {
            _logger.LogWarning("Update failed: Customer not found or deleted: {CustomerId}", id);
            return NotFound("Müşteri bulunamadı veya silinmiş.");
        }

        try
        {
            // Müşteri bilgilerini güncelle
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
            customerInDb.UpdatedAt = DateTime.UtcNow.AddHours(3);
            customerInDb.IsProspect = dto.IsProspect; // YENİ
            customerInDb.Surum = dto.Surum?.Trim(); // YENİ

            customerInDb.Email = dto.Communications
                .FirstOrDefault(c => c.CommunicationType == CommunicationTypeCode.EPosta)?.CommAddress ?? string.Empty;

            // İletişim, adres ve kişi bilgilerini güncelle
            _context.CustomerAddresses.RemoveRange(customerInDb.Addresses);
            _context.CustomerCommunications.RemoveRange(customerInDb.Communications);
            _context.CustomerContacts.RemoveRange(customerInDb.Contacts);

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

            var newContacts = (dto.Contacts ?? new List<CustomerContactDto>())
                .Where(c => !string.IsNullOrWhiteSpace(c.Name) || !string.IsNullOrWhiteSpace(c.Phone) || !string.IsNullOrWhiteSpace(c.Email))
                .Select(c => new CustomerContact
                {
                    CustomerId = id,
                    Name = c.Name?.Trim(),
                    Role = c.Role?.Trim(),
                    Phone = c.Phone?.Trim(),
                    Email = c.Email?.Trim()
                }).ToList();

            await _context.CustomerAddresses.AddRangeAsync(newAddresses);
            await _context.CustomerCommunications.AddRangeAsync(newCommunications);
            await _context.CustomerContacts.AddRangeAsync(newContacts);

            // Sadece gerçek müşteriler için Nebim güncelleme
            if (!customerInDb.IsProspect && !string.IsNullOrEmpty(customerInDb.CurrAccCode))
            {
                var outboxMessage = new OutboxMessage
                {
                    Type = "CustomerUpdated",
                    Content = System.Text.Json.JsonSerializer.Serialize(new { Id = customerInDb.Id })
                };
                await _context.OutboxMessages.AddAsync(outboxMessage);
            }

            await _context.SaveChangesAsync();

            _logger.LogInformation("{CustomerType} {CustomerId} updated successfully",
                customerInDb.IsProspect ? "Prospect" : "Customer", id);

            return Ok(new
            {
                message = "Başarıyla güncellendi.",
                id = customerInDb.Id,
                currAccCode = customerInDb.CurrAccCode,
                prospectCode = customerInDb.ProspectCode,
                isProspect = customerInDb.IsProspect
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating customer {CustomerId}", id);
            return StatusCode(500, new
            {
                message = "Güncelleme sırasında hata oluştu.",
                detail = ex.Message
            });
        }
    }

    [HttpPost("deactivate/{id:guid}")]
    public async Task<IActionResult> DeactivateCustomer(Guid id)
    {
        var customer = await _context.Customers
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted);

        if (customer == null)
        {
            return NotFound("Müşteri bulunamadı veya zaten silinmiş.");
        }

        // KURAL: Nebim ile senkronize edilmiş müşteriler silinemez.
        // (Excel'den kodla içe aktarılan ama henüz gönderilmemiş kayıtlar silinebilir.)
        if (customer.IsSyncedWithNebim)
        {
            return BadRequest(new
            {
                message = "Nebim'de kayıtlı müşteriler silinemez!",
                detail = "Bu müşteri Nebim V3'te kayıtlıdır. Silmek yerine pasife alabilirsiniz.",
                currAccCode = customer.CurrAccCode
            });
        }

        try
        {
            var userId = User.FindFirstValue("sub") ?? "system";

            // Soft delete
            customer.IsDeleted = true;
            customer.DeletedAt = DateTime.UtcNow.AddHours(3);
            customer.DeletedBy = userId;

            await _context.SaveChangesAsync();

            _logger.LogInformation("{CustomerType} soft-deleted: {CustomerId}",
                customer.IsProspect ? "Prospect" : "Customer", id);

            return NoContent();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error deactivating customer {CustomerId}", id);
            return StatusCode(500, new { message = "Silme işlemi sırasında hata oluştu.", detail = ex.Message });
        }
    }

    // YENİ: Müşteri adayını müşteriye dönüştür
    // YENİ: Müşteri adayını müşteriye dönüştür
    [HttpPost("convert-to-customer/{id:guid}")]
    public async Task<IActionResult> ConvertProspectToCustomer(Guid id, ConvertProspectToCustomerDto dto)
    {
        var prospect = await _context.Customers
            .Include(c => c.Addresses)
            .Include(c => c.Communications)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted);

        if (prospect == null)
        {
            return NotFound("Müşteri adayı bulunamadı.");
        }

        // ✅ DÜZELTİLDİ: CurrAccCode VARSA zaten müşteridir
        if (!string.IsNullOrEmpty(prospect.CurrAccCode))
        {
            return BadRequest(new
            {
                message = "Bu kayıt zaten bir müşteri.",
                detail = $"Nebim kodu: {prospect.CurrAccCode}",
                currAccCode = prospect.CurrAccCode
            });
        }


        // Adres kontrolü
        if (prospect.Addresses == null || !prospect.Addresses.Any(a => !string.IsNullOrWhiteSpace(a.Address)))
        {
            return BadRequest(new
            {
                message = "Müşteriye dönüştürmek için en az bir adres bilgisi gereklidir.",
                detail = "Lütfen önce müşteri adayını düzenleyerek adres bilgisi ekleyin."
            });
        }

        // İletişim kontrolü
        if (prospect.Communications == null || !prospect.Communications.Any(c => !string.IsNullOrWhiteSpace(c.CommAddress)))
        {
            return BadRequest(new
            {
                message = "Müşteriye dönüştürmek için en az bir iletişim bilgisi gereklidir.",
                detail = "Lütfen önce müşteri adayını düzenleyerek e-posta veya telefon ekleyin."
            });
        }

        try
        {
            // YENİ adres ekle (gelmişse)
            if (dto.Address != null && !string.IsNullOrWhiteSpace(dto.Address.Address))
            {
                var newAddress = new CustomerAddress
                {
                    CustomerId = id,
                    Address = dto.Address.Address.Trim(),
                    AddressTypeCode = dto.Address.AddressTypeCode ?? "2",
                    CityCode = dto.Address.CityCode?.Trim(),
                    CountryCode = dto.Address.CountryCode ?? "TR",
                    StateCode = dto.Address.StateCode?.Trim(),
                    DistrictCode = dto.Address.DistrictCode?.Trim()
                };
                await _context.CustomerAddresses.AddAsync(newAddress);
            }

            // Son adres kontrolü
            var addressCount = await _context.CustomerAddresses
                .CountAsync(a => a.CustomerId == id && !string.IsNullOrWhiteSpace(a.Address));

            if (addressCount == 0)
            {
                return BadRequest(new
                {
                    message = "En az bir adres bilgisi gereklidir.",
                    detail = "Lütfen adres ekleyiniz."
                });
            }

            // Prospect'i müşteriye dönüştür
            prospect.IsProspect = false;
            prospect.ProspectCode = null;
            prospect.TaxOffice = dto.TaxOffice?.Trim();
            prospect.TaxNumber = dto.TaxNumber?.Trim();
            prospect.MersisNum = dto.MersisNum?.Trim();
            prospect.CreditLimit = dto.CreditLimit;
            prospect.UpdatedAt = DateTime.UtcNow;

            // Nebim'e gönder (CurrAccCode oluşturulacak)
            var outboxMessage = new OutboxMessage
            {
                Type = "CustomerCreated",
                Content = System.Text.Json.JsonSerializer.Serialize(new { prospect.Id })
            };
            await _context.OutboxMessages.AddAsync(outboxMessage);

            await _context.SaveChangesAsync();

            _logger.LogInformation("Prospect {ProspectId} converted to Customer successfully", id);

            return Ok(new
            {
                message = "Müşteri adayı başarıyla müşteriye dönüştürüldü ve Nebim'e gönderildi.",
                id = prospect.Id,
                note = "Nebim kodu birkaç saniye içinde oluşturulacaktır."
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error converting prospect {ProspectId}", id);
            return StatusCode(500, new
            {
                message = "Dönüştürme işlemi sırasında hata oluştu.",
                detail = ex.InnerException?.Message ?? ex.Message
            });
        }
    }
    // Yardımcı metod: Prospect kodu üret
    private async Task<string> GenerateProspectCodeAsync()
    {
        var lastProspect = await _context.Customers
            .Where(c => c.ProspectCode != null)
            .OrderByDescending(c => c.ProspectCode)
            .FirstOrDefaultAsync();

        int nextNumber = 1;
        if (lastProspect?.ProspectCode != null)
        {
            // PC-00001 formatından sayıyı çıkar
            var lastNumber = lastProspect.ProspectCode.Replace("PC-", "");
            if (int.TryParse(lastNumber, out var num))
            {
                nextNumber = num + 1;
            }
        }

        return $"PC-{nextNumber:D5}"; // PC-00001 formatı
    }
}