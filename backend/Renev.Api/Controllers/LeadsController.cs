// Controllers/LeadsController.cs - Müşteri Adayı Takip Süreci
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Domain.Enums;
using Renev.Api.Dtos;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Infrastructure.Services;
using System.Text.Json;

namespace Renev.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class LeadsController : ControllerBase
{
    private const int OnayGunSayisi = 15;
    private const int FirsatGunSayisi = 120;

    private readonly RenevDbContext _context;
    private readonly ILogger<LeadsController> _logger;

    public LeadsController(RenevDbContext context, ILogger<LeadsController> logger)
    {
        _context = context;
        _logger = logger;
    }

    private static DateTime Now => DateTime.UtcNow.AddHours(3);

    private static int? ComputeKalanGun(Customer c)
    {
        // Fırsat Geçerlilik Tarihi (Excel'den içe aktarılmış ya da elle girilmiş) varsa, kalan gün
        // her zaman bu tarihe göre o anda yeniden hesaplanır — içe aktarım anında donmuş bir sayı
        // değil, her gün güncel kalır. Bu tarih yoksa (uygulama içinde açılıp ilerletilen, Excel
        // kökenli olmayan adaylar için) eski sabit gün sayısı (15/120) formülüne düşülür.
        if (c.ExcelFirsatGecerlilikTarihi.HasValue)
        {
            return (c.ExcelFirsatGecerlilikTarihi.Value.Date - Now.Date).Days;
        }

        return c.LeadStatus switch
        {
            Domain.Enums.LeadStatus.Onaylandi when c.AdayOnayTarihi.HasValue =>
                OnayGunSayisi - (Now.Date - c.AdayOnayTarihi.Value.Date).Days,
            Domain.Enums.LeadStatus.FirsatGirildi when c.FirsatAcilisTarihi.HasValue =>
                FirsatGunSayisi - (Now.Date - c.FirsatAcilisTarihi.Value.Date).Days,
            _ => null
        };
    }

    /// <summary>
    /// Onay Tarihi veya Fırsat Açılış Tarihi dolu olduğu halde hâlâ "Aday" durumunda görünen kayıtları
    /// otomatik "Onaylandı" durumuna taşır (lazy, okuma anında değerlendirilir). Excel'den içe aktarılan
    /// kayıtlar hep "Aday" olarak açıldığından, gerçekte onay/fırsat aşamasına geçmiş kayıtların
    /// durumu bu şekilde güncel tutulur.
    /// </summary>
    private async Task<bool> NormalizeApprovalAsync(IEnumerable<Customer> leads)
    {
        var changed = false;
        foreach (var lead in leads)
        {
            if (lead.LeadStatus == Domain.Enums.LeadStatus.Aday &&
                (lead.AdayOnayTarihi.HasValue || lead.FirsatAcilisTarihi.HasValue))
            {
                lead.LeadStatus = Domain.Enums.LeadStatus.Onaylandi;
                changed = true;
            }
        }
        if (changed) await _context.SaveChangesAsync();
        return changed;
    }

    /// <summary>
    /// Süresi geçmiş adayları otomatik "SüresiDoldu" durumuna taşır (lazy, okuma anında değerlendirilir).
    /// </summary>
    private async Task<bool> NormalizeExpiryAsync(IEnumerable<Customer> leads)
    {
        var changed = false;
        foreach (var lead in leads)
        {
            var kalanGun = ComputeKalanGun(lead);
            if (kalanGun.HasValue && kalanGun.Value < 0 &&
                (lead.LeadStatus == Domain.Enums.LeadStatus.Onaylandi || lead.LeadStatus == Domain.Enums.LeadStatus.FirsatGirildi))
            {
                lead.LeadStatus = Domain.Enums.LeadStatus.SuresiDoldu;
                changed = true;
            }
        }
        if (changed) await _context.SaveChangesAsync();
        return changed;
    }

    private static LeadDto ToLeadDto(Customer c) => new(
        c.Id,
        c.CurrAccDescription ?? string.Empty,
        c.ProspectCode,
        c.LeadStatus ?? Domain.Enums.LeadStatus.Aday,
        c.CreatedAt,
        c.AdayOnayTarihi,
        c.FirsatAcilisTarihi,
        ComputeKalanGun(c),
        c.Not,
        c.SorumluKullaniciId,
        c.SorumluKullanici?.UserName,
        c.Addresses.Select(a => new LeadAddressDto(a.Address ?? string.Empty, a.CityCode, a.DistrictCode)).ToList(),
        c.Contacts.Select(ct => new LeadContactDto(ct.Name, ct.Phone)).ToList(),
        c.Communications.Select(cm => new CustomerCommunicationDto(cm.CommAddress ?? string.Empty, cm.CommunicationType)).ToList(),
        c.Email,
        c.Contacts.Select(ct => ct.Phone).FirstOrDefault(p => !string.IsNullOrWhiteSpace(p)),
        c.Kaynak,
        c.OnayDurumu,
        c.SonDurum,
        c.ExcelKalanSureTarihi,
        c.ExcelKalanGun,
        c.ExcelFirsatGecerlilikTarihi
    );

    private static LeadDetailDto ToLeadDetailDto(Customer c) => new(
        c.Id,
        c.CurrAccDescription ?? string.Empty,
        c.ProspectCode,
        c.LeadStatus ?? Domain.Enums.LeadStatus.Aday,
        c.CreatedAt,
        c.AdayOnayTarihi,
        c.FirsatAcilisTarihi,
        ComputeKalanGun(c),
        c.Not,
        c.SorumluKullaniciId,
        c.SorumluKullanici?.UserName,
        c.Addresses.Select(a => new LeadAddressDto(a.Address ?? string.Empty, a.CityCode, a.DistrictCode)).ToList(),
        c.Contacts.Select(ct => new LeadContactDto(ct.Name, ct.Phone)).ToList(),
        c.Communications.Select(cm => new CustomerCommunicationDto(cm.CommAddress ?? string.Empty, cm.CommunicationType)).ToList(),
        c.Email,
        c.Kaynak,
        c.OnayDurumu,
        c.SonDurum,
        c.ExcelKalanSureTarihi,
        c.ExcelKalanGun,
        c.ExcelFirsatGecerlilikTarihi
    );

    [HttpGet]
    public async Task<ActionResult> GetLeads([FromQuery] LeadStatus? status = null)
    {
        try
        {
            var query = _context.Customers
                .Include(c => c.Addresses)
                .Include(c => c.Contacts)
                .Include(c => c.Communications)
                .Include(c => c.SorumluKullanici)
                .Where(c => !c.IsDeleted && c.IsProspect)
                .AsQueryable();

            var leads = await query.OrderByDescending(c => c.CreatedAt).ToListAsync();

            await NormalizeApprovalAsync(leads);
            await NormalizeExpiryAsync(leads);

            if (status.HasValue)
            {
                leads = leads.Where(c => c.LeadStatus == status.Value).ToList();
            }

            return Ok(leads.Select(ToLeadDto).ToList());
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error getting leads");
            return StatusCode(500, new { message = "Müşteri adayları listesi alınamadı." });
        }
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<LeadDetailDto>> GetLead(Guid id)
    {
        var lead = await _context.Customers
            .Include(c => c.Addresses)
            .Include(c => c.Contacts)
            .Include(c => c.Communications)
            .Include(c => c.SorumluKullanici)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted && c.IsProspect);

        if (lead == null) return NotFound("Müşteri adayı bulunamadı.");

        await NormalizeApprovalAsync(new[] { lead });
        await NormalizeExpiryAsync(new[] { lead });

        return ToLeadDetailDto(lead);
    }

    [HttpPost]
    public async Task<ActionResult<LeadDto>> CreateLead(CreateLeadDto dto)
    {
        try
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);

            var lead = new Customer
            {
                CurrAccDescription = dto.CurrAccDescription.Trim(),
                CustomerType = CustomerTypeCode.MusteriAdayi,
                IsProspect = true,
                LeadStatus = Domain.Enums.LeadStatus.Aday,
                Not = dto.Not?.Trim(),
                SorumluKullaniciId = dto.SorumluKullaniciId,
                Kaynak = dto.Kaynak?.Trim(),
                OnayDurumu = dto.OnayDurumu?.Trim(),
                SonDurum = dto.SonDurum?.Trim(),
                Addresses = dto.Addresses?.Select(a => new CustomerAddress
                {
                    Address = a.Address?.Trim(),
                    AddressTypeCode = "2",
                    CountryCode = "TR",
                    CityCode = a.CityCode?.Trim(),
                    DistrictCode = a.DistrictCode?.Trim()
                }).ToList() ?? new List<CustomerAddress>(),
                Contacts = dto.Contacts?.Select(c => new CustomerContact
                {
                    Name = c.Name?.Trim(),
                    Phone = c.Phone?.Trim()
                }).ToList() ?? new List<CustomerContact>(),
                Communications = dto.Communications?.Select(cm => new CustomerCommunication
                {
                    CommAddress = cm.CommAddress?.Trim(),
                    CommunicationType = cm.CommunicationType
                }).ToList() ?? new List<CustomerCommunication>()
            };

            lead.Email = lead.Communications
                .FirstOrDefault(cm => cm.CommunicationType == CommunicationTypeCode.EPosta)?.CommAddress ?? string.Empty;

            lead.ProspectCode = await GenerateProspectCodeAsync();

            await _context.Customers.AddAsync(lead);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Lead '{CurrAccDescription}' created with ID {LeadId}", lead.CurrAccDescription, lead.Id);

            return CreatedAtAction(nameof(GetLead), new { id = lead.Id }, ToLeadDto(lead));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error creating lead");
            return StatusCode(500, "Müşteri adayı oluşturulurken hata oluştu.");
        }
    }

    [HttpPost("update/{id:guid}")]
    public async Task<IActionResult> UpdateLead(Guid id, UpdateLeadDto dto)
    {
        var lead = await _context.Customers
            .Include(c => c.Addresses)
            .Include(c => c.Contacts)
            .Include(c => c.Communications)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted && c.IsProspect);

        if (lead == null) return NotFound("Müşteri adayı bulunamadı.");

        // Onay Tarihi artık doğrudan düzenlenebilir; aşağıdaki durum-değişikliği bloğu bu alanı
        // zaten dolu görürse otomatik doldurmaz.
        lead.AdayOnayTarihi = dto.AdayOnayTarihi;

        if (dto.LeadStatus.HasValue && dto.LeadStatus.Value != lead.LeadStatus)
        {
            if (dto.LeadStatus.Value == Domain.Enums.LeadStatus.Kazanildi)
            {
                return BadRequest(new { message = "'Kazanıldı' durumuna geçirmek için müşteri tipi seçimi gerekir; lütfen liste sayfasındaki 'Kazanıldı' aksiyonunu kullanın." });
            }

            lead.LeadStatus = dto.LeadStatus.Value;
            // Sayaçların (Kalan Gün) doğru işlemeye devam etmesi için ilgili başlangıç tarihi
            // boşsa doldurulur; zaten varsa (örn. tekrar aynı duruma dönüldüyse) dokunulmaz.
            if (lead.LeadStatus == Domain.Enums.LeadStatus.Onaylandi && !lead.AdayOnayTarihi.HasValue)
                lead.AdayOnayTarihi = Now;
            if (lead.LeadStatus == Domain.Enums.LeadStatus.FirsatGirildi && !lead.FirsatAcilisTarihi.HasValue)
                lead.FirsatAcilisTarihi = Now;
        }

        try
        {
            lead.CurrAccDescription = dto.CurrAccDescription.Trim();
            lead.Not = dto.Not?.Trim();
            lead.SorumluKullaniciId = dto.SorumluKullaniciId;
            lead.Kaynak = dto.Kaynak?.Trim();
            lead.OnayDurumu = dto.OnayDurumu?.Trim();
            lead.SonDurum = dto.SonDurum?.Trim();
            lead.UpdatedAt = Now;

            _context.CustomerAddresses.RemoveRange(lead.Addresses);
            _context.CustomerContacts.RemoveRange(lead.Contacts);
            _context.CustomerCommunications.RemoveRange(lead.Communications);

            var newAddresses = (dto.Addresses ?? new List<LeadAddressDto>()).Select(a => new CustomerAddress
            {
                CustomerId = id,
                Address = a.Address?.Trim(),
                AddressTypeCode = "2",
                CountryCode = "TR",
                CityCode = a.CityCode?.Trim(),
                DistrictCode = a.DistrictCode?.Trim()
            }).ToList();

            var newContacts = (dto.Contacts ?? new List<LeadContactDto>())
                .Where(c => !string.IsNullOrWhiteSpace(c.Name) || !string.IsNullOrWhiteSpace(c.Phone))
                .Select(c => new CustomerContact
                {
                    CustomerId = id,
                    Name = c.Name?.Trim(),
                    Phone = c.Phone?.Trim()
                }).ToList();

            var newCommunications = (dto.Communications ?? new List<CustomerCommunicationDto>())
                .Where(cm => !string.IsNullOrWhiteSpace(cm.CommAddress))
                .Select(cm => new CustomerCommunication
                {
                    CustomerId = id,
                    CommAddress = cm.CommAddress?.Trim(),
                    CommunicationType = cm.CommunicationType
                }).ToList();

            await _context.CustomerAddresses.AddRangeAsync(newAddresses);
            await _context.CustomerContacts.AddRangeAsync(newContacts);
            await _context.CustomerCommunications.AddRangeAsync(newCommunications);

            lead.Email = newCommunications
                .FirstOrDefault(cm => cm.CommunicationType == CommunicationTypeCode.EPosta)?.CommAddress ?? string.Empty;

            await _context.SaveChangesAsync();

            return Ok(new { message = "Müşteri adayı güncellendi.", id = lead.Id });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error updating lead {LeadId}", id);
            return StatusCode(500, new { message = "Güncelleme sırasında hata oluştu.", detail = ex.Message });
        }
    }

    /// <summary>
    /// Aday onaylanır — 15 günlük takip sayacı başlar.
    /// </summary>
    [HttpPost("{id:guid}/onayla")]
    public async Task<IActionResult> Onayla(Guid id)
    {
        var lead = await _context.Customers
            .Include(c => c.Addresses).Include(c => c.Contacts).Include(c => c.Communications).Include(c => c.SorumluKullanici)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted && c.IsProspect);
        if (lead == null) return NotFound("Müşteri adayı bulunamadı.");

        if (lead.LeadStatus != Domain.Enums.LeadStatus.Aday)
        {
            return BadRequest(new { message = "Sadece 'Aday' durumundaki kayıtlar onaylanabilir." });
        }

        lead.LeadStatus = Domain.Enums.LeadStatus.Onaylandi;
        lead.AdayOnayTarihi = Now;
        await _context.SaveChangesAsync();

        return Ok(ToLeadDto(lead));
    }

    /// <summary>
    /// Fırsat girilir — 120 günlük takip sayacı, fırsat tarihini baz alarak başlar.
    /// </summary>
    [HttpPost("{id:guid}/firsat")]
    public async Task<IActionResult> GirFirsat(Guid id, SetOpportunityDto dto)
    {
        var lead = await _context.Customers
            .Include(c => c.Addresses).Include(c => c.Contacts).Include(c => c.Communications).Include(c => c.SorumluKullanici)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted && c.IsProspect);
        if (lead == null) return NotFound("Müşteri adayı bulunamadı.");

        if (lead.LeadStatus != Domain.Enums.LeadStatus.Onaylandi && lead.LeadStatus != Domain.Enums.LeadStatus.SuresiDoldu)
        {
            return BadRequest(new { message = "Fırsat, sadece onaylanmış veya süresi dolmuş adaylara girilebilir." });
        }

        lead.FirsatAcilisTarihi = dto.FirsatAcilisTarihi ?? Now;
        lead.LeadStatus = Domain.Enums.LeadStatus.FirsatGirildi;
        await _context.SaveChangesAsync();

        return Ok(ToLeadDto(lead));
    }

    /// <summary>
    /// Fırsat kazanıldı — aday gerçek müşteriye dönüşür (Nebim'e otomatik gönderilmez;
    /// isteğe bağlı olarak müşteri ekranındaki "Dönüştür" akışıyla Nebim'e gönderilebilir).
    /// </summary>
    [HttpPost("{id:guid}/kazanildi")]
    public async Task<IActionResult> Kazanildi(Guid id, KazanildiDto dto)
    {
        var lead = await _context.Customers.FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted && c.IsProspect);
        if (lead == null) return NotFound("Müşteri adayı bulunamadı.");

        if (dto.CustomerType == CustomerTypeCode.MusteriAdayi)
        {
            return BadRequest(new { message = "Müşteriye dönüştürmek için geçerli bir müşteri tipi (Toptan/Perakende/Mağaza) seçilmelidir." });
        }

        lead.LeadStatus = Domain.Enums.LeadStatus.Kazanildi;
        lead.IsProspect = false;
        lead.CustomerType = dto.CustomerType;
        lead.ProspectCode = null; // artık aday değil, gerçek müşteri — aday kodu tutmaya gerek yok
        lead.UpdatedAt = Now;
        await _context.SaveChangesAsync();

        _logger.LogInformation("Lead {LeadId} won and converted to local customer record (no Nebim sync).", id);

        return Ok(new
        {
            message = "Müşteri adayı kazanıldı ve müşteriye dönüştürüldü. Nebim'e göndermek için müşteri kaydını Dönüştür ile işleyebilirsiniz.",
            id = lead.Id
        });
    }

    /// <summary>
    /// Seçilen müşteri adaylarını KALICI olarak siler (hard delete).
    /// NOT: Şu an geçici olarak hard delete uygulanıyor (yakın zamanda toplu içe aktarılan
    /// yanlış kayıtları temizlemek için); ileride soft delete akışına çevrilecek.
    /// Bir aday sözleşme/teklif gibi bağlı kayıtlara sahipse (Restrict FK) o kayıt atlanır.
    /// </summary>
    [HttpPost("bulk-delete")]
    public async Task<IActionResult> BulkDelete(BulkDeleteLeadsDto dto)
    {
        if (dto.Ids == null || dto.Ids.Count == 0)
            return BadRequest(new { message = "Silinecek kayıt seçilmedi." });

        var leads = await _context.Customers
            .Where(c => dto.Ids.Contains(c.Id) && c.IsProspect)
            .ToListAsync();

        var deleted = new List<Guid>();
        var failed = new List<object>();

        foreach (var lead in leads)
        {
            _context.Customers.Remove(lead);
            try
            {
                await _context.SaveChangesAsync();
                deleted.Add(lead.Id);
            }
            catch (DbUpdateException)
            {
                _context.Entry(lead).State = EntityState.Unchanged; // geri al, sıradaki kayda devam et
                failed.Add(new { id = lead.Id, name = lead.CurrAccDescription, reason = "Bağlı kayıtları (sözleşme/teklif vb.) olduğu için silinemedi." });
            }
        }

        var notFoundCount = dto.Ids.Count - leads.Count;

        _logger.LogInformation("Bulk lead hard-delete: {Deleted} deleted, {Failed} failed, {NotFound} not found.",
            deleted.Count, failed.Count, notFoundCount);

        return Ok(new { deletedCount = deleted.Count, failed, notFoundCount });
    }

    [HttpPost("{id:guid}/kaybedildi")]
    public async Task<IActionResult> Kaybedildi(Guid id)
    {
        var lead = await _context.Customers
            .Include(c => c.Addresses).Include(c => c.Contacts).Include(c => c.Communications).Include(c => c.SorumluKullanici)
            .FirstOrDefaultAsync(c => c.Id == id && !c.IsDeleted && c.IsProspect);
        if (lead == null) return NotFound("Müşteri adayı bulunamadı.");

        lead.LeadStatus = Domain.Enums.LeadStatus.Kaybedildi;
        await _context.SaveChangesAsync();

        return Ok(ToLeadDto(lead));
    }

    // Sütun eşleştirmede kullanılabilecek hedef alanlar (Excel'den toplu aday aktarımı)
    private static readonly HashSet<string> ValidLeadImportTargets = new()
    {
        "ignore", "companyName", "city", "address", "phone", "email",
        "contactName", "contactPhone", "source", "approvalStatus", "note",
        "openedDate", "opportunityDate", "finalStatus",
        "excelKalanSureTarihi", "excelKalanGun", "excelFirsatGecerlilikTarihi"
    };

    /// <summary>
    /// Excel dosyasını okuyup sütunları ve ilk satırları önizleme olarak döner.
    /// Kullanıcı bu önizleme üzerinden sütun eşleştirmesi yapar.
    /// </summary>
    [HttpPost("import/preview")]
    public async Task<IActionResult> PreviewImport(IFormFile file)
    {
        var (worksheet, error) = await ExcelImportHelper.OpenWorksheetAsync(file);
        if (worksheet == null) return BadRequest(new { message = error });

        var range = worksheet.RangeUsed();
        if (range == null) return BadRequest(new { message = "Excel dosyası boş." });

        var columnCount = range.ColumnCount();
        var totalRows = range.RowCount();

        var previewRows = range.Rows()
            .Take(6)
            .Select(row => Enumerable.Range(1, columnCount)
                .Select(i => row.Cell(i).GetFormattedString().Trim())
                .ToList())
            .ToList();

        return Ok(new { columnCount, totalRows, rows = previewRows });
    }

    /// <summary>
    /// Excel'i verilen sütun eşleştirmesine göre satır satır okuyup müşteri adayı olarak ekler.
    /// Sistemin onay/fırsat akışına dokunmaz — tüm aktarılan kayıtlar 'Aday' durumunda açılır;
    /// Excel'deki durum metni "SonDurum" alanına olduğu gibi (eşlemesiz) yazılır ve
    /// düzenleme ekranından değiştirilebilir. Okunamayan (#DEĞER! vb.) hücreler boş bırakılır.
    /// </summary>
    [HttpPost("import")]
    public async Task<IActionResult> ImportLeads(
        IFormFile file,
        [FromForm] string mapping,
        [FromForm] bool hasHeaderRow = true)
    {
        List<string>? columnTargets;
        try
        {
            columnTargets = JsonSerializer.Deserialize<List<string>>(mapping);
        }
        catch
        {
            return BadRequest(new { message = "Sütun eşleştirmesi (mapping) çözümlenemedi." });
        }

        if (columnTargets == null || columnTargets.Count == 0)
            return BadRequest(new { message = "Sütun eşleştirmesi boş." });

        if (columnTargets.Any(t => !ValidLeadImportTargets.Contains(t)))
            return BadRequest(new { message = "Geçersiz sütun hedefi içeren eşleştirme." });

        if (!columnTargets.Contains("companyName"))
            return BadRequest(new { message = "En az bir sütun 'Firma Adı' olarak eşleştirilmelidir." });

        var (worksheet, error) = await ExcelImportHelper.OpenWorksheetAsync(file);
        if (worksheet == null) return BadRequest(new { message = error });

        var range = worksheet.RangeUsed();
        if (range == null) return BadRequest(new { message = "Excel dosyası boş." });

        var columnCount = Math.Min(range.ColumnCount(), columnTargets.Count);

        // Mükerrer kontrolü için mevcut kayıtları hafızaya al
        var existingNames = (await _context.Customers
                .Where(c => !c.IsDeleted && c.CurrAccDescription != null)
                .Select(c => c.CurrAccDescription!)
                .ToListAsync())
            .Select(n => n.Trim().ToLowerInvariant())
            .ToHashSet();

        // Aday kodu üretimini, N+1 sorgu ve mükerrer kod üretimini önlemek için baştan hesaplayıp
        // döngü içinde bellekte artırıyoruz (kayıtlar döngü sonuna kadar henüz DB'ye yazılmıyor).
        var lastProspect = await _context.Customers
            .Where(c => c.ProspectCode != null)
            .OrderByDescending(c => c.ProspectCode)
            .FirstOrDefaultAsync();
        int nextProspectNumber = 1;
        if (lastProspect?.ProspectCode != null &&
            int.TryParse(lastProspect.ProspectCode.Replace("PC-", ""), out var lastNumber))
        {
            nextProspectNumber = lastNumber + 1;
        }

        var newLeads = new List<Customer>();
        var skipped = new List<object>();
        int emptyRows = 0;

        var dataRows = range.Rows().Skip(hasHeaderRow ? 1 : 0);

        foreach (var row in dataRows)
        {
            var rowNumber = row.RowNumber();
            var cells = Enumerable.Range(1, columnCount)
                .Select(i => row.Cell(i).GetFormattedString().Trim())
                .Select(v => ExcelImportHelper.IsExcelErrorValue(v) ? string.Empty : v) // #DEĞER! vb. -> boş
                .ToList();

            string? firstNonEmpty(string target) =>
                cells.Where((v, i) => columnTargets[i] == target && !string.IsNullOrWhiteSpace(v)).FirstOrDefault();

            var companyName = firstNonEmpty("companyName");

            if (string.IsNullOrWhiteSpace(companyName))
            {
                emptyRows++;
                continue; // firma adı olmayan satır (tamamen boş ya da eksik veri)
            }

            if (existingNames.Contains(companyName.Trim().ToLowerInvariant()))
            {
                skipped.Add(new { row = rowNumber, reason = $"'{companyName}' isimli aday zaten mevcut." });
                continue;
            }

            DateTime? openedDate = null;
            DateTime? opportunityDate = null;
            DateTime? excelKalanSureTarihi = null;
            DateTime? excelFirsatGecerlilikTarihi = null;
            for (int i = 0; i < columnCount; i++)
            {
                switch (columnTargets[i])
                {
                    case "openedDate": openedDate ??= ExcelImportHelper.TryGetDate(row.Cell(i + 1)); break;
                    case "opportunityDate": opportunityDate ??= ExcelImportHelper.TryGetDate(row.Cell(i + 1)); break;
                    case "excelKalanSureTarihi": excelKalanSureTarihi ??= ExcelImportHelper.TryGetDate(row.Cell(i + 1)); break;
                    case "excelFirsatGecerlilikTarihi": excelFirsatGecerlilikTarihi ??= ExcelImportHelper.TryGetDate(row.Cell(i + 1)); break;
                }
            }

            int? excelKalanGun = null;
            var kalanGunRaw = firstNonEmpty("excelKalanGun");
            if (!string.IsNullOrWhiteSpace(kalanGunRaw) && int.TryParse(kalanGunRaw, System.Globalization.NumberStyles.Integer, System.Globalization.CultureInfo.InvariantCulture, out var parsedKalanGun))
                excelKalanGun = parsedKalanGun;

            var city = firstNonEmpty("city");
            var addressText = firstNonEmpty("address");
            var addresses = new List<CustomerAddress>();
            if (!string.IsNullOrWhiteSpace(city) || !string.IsNullOrWhiteSpace(addressText))
            {
                addresses.Add(new CustomerAddress
                {
                    Address = Truncate(addressText, 200) ?? string.Empty,
                    AddressTypeCode = "2",
                    CountryCode = "TR",
                    CityCode = Truncate(city, 10)
                });
            }

            var contactName = firstNonEmpty("contactName");
            var contactPhone = firstNonEmpty("contactPhone");
            var contacts = new List<CustomerContact>();
            if (!string.IsNullOrWhiteSpace(contactName) || !string.IsNullOrWhiteSpace(contactPhone))
            {
                contacts.Add(new CustomerContact { Name = Truncate(contactName, 100), Phone = Truncate(contactPhone, 30) });
            }

            var phone = firstNonEmpty("phone");
            var email = firstNonEmpty("email");
            var communications = new List<CustomerCommunication>();
            if (!string.IsNullOrWhiteSpace(phone))
                communications.Add(new CustomerCommunication { CommAddress = phone, CommunicationType = CommunicationTypeCode.Telefon });
            if (!string.IsNullOrWhiteSpace(email))
                communications.Add(new CustomerCommunication { CommAddress = email, CommunicationType = CommunicationTypeCode.EPosta });

            var lead = new Customer
            {
                CurrAccDescription = Truncate(companyName, 100),
                CustomerType = CustomerTypeCode.MusteriAdayi,
                IsProspect = true,
                LeadStatus = Domain.Enums.LeadStatus.Aday,
                Not = Truncate(firstNonEmpty("note"), 2000),
                Kaynak = Truncate(firstNonEmpty("source"), 200),
                OnayDurumu = Truncate(firstNonEmpty("approvalStatus"), 100),
                SonDurum = Truncate(firstNonEmpty("finalStatus"), 100),
                FirsatAcilisTarihi = opportunityDate,
                ExcelKalanSureTarihi = excelKalanSureTarihi,
                ExcelKalanGun = excelKalanGun,
                ExcelFirsatGecerlilikTarihi = excelFirsatGecerlilikTarihi,
                Email = email ?? string.Empty,
                ProspectCode = $"PC-{nextProspectNumber:D5}",
                Addresses = addresses,
                Contacts = contacts,
                Communications = communications
            };
            if (openedDate.HasValue) lead.CreatedAt = openedDate.Value;

            nextProspectNumber++;
            newLeads.Add(lead);
            existingNames.Add(companyName.Trim().ToLowerInvariant());
        }

        if (newLeads.Any())
        {
            await _context.Customers.AddRangeAsync(newLeads);
            await _context.SaveChangesAsync();
        }

        _logger.LogInformation("Lead Excel import completed: {Imported} imported, {Skipped} skipped, {Empty} empty rows.",
            newLeads.Count, skipped.Count, emptyRows);

        return Ok(new { imported = newLeads.Count, skippedCount = skipped.Count, emptyRows, skipped });
    }

    private static string? Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        return value.Length <= maxLength ? value : value.Substring(0, maxLength);
    }

    private async Task<string> GenerateProspectCodeAsync()
    {
        var lastProspect = await _context.Customers
            .Where(c => c.ProspectCode != null)
            .OrderByDescending(c => c.ProspectCode)
            .FirstOrDefaultAsync();

        int nextNumber = 1;
        if (lastProspect?.ProspectCode != null)
        {
            var lastNumber = lastProspect.ProspectCode.Replace("PC-", "");
            if (int.TryParse(lastNumber, out var num))
            {
                nextNumber = num + 1;
            }
        }

        return $"PC-{nextNumber:D5}";
    }
}
