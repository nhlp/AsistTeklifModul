using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Renev.Api.Domain.Entities;
using Renev.Api.Infrastructure.Persistence;
using Renev.Api.Integration.NebimV3.Models;
using Renev.Api.Services;

namespace Renev.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class WholesaleWaybillsController : ControllerBase
{
    private readonly INebimV3Service _nebimService;
    private readonly RenevDbContext _context;
    private readonly ILogger<WholesaleWaybillsController> _logger;

    public WholesaleWaybillsController(
        INebimV3Service nebimService,
        RenevDbContext context,
        ILogger<WholesaleWaybillsController> logger)
    {
        _nebimService = nebimService;
        _context = context;
        _logger = logger;
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateWholesaleWaybillDto dto)
    {
        try
        {
            // 1. Validasyonlar
            if (dto.Lines == null || !dto.Lines.Any())
                return BadRequest("En az bir barkod/seri numarası okutmalısınız.");

            // Boş barkod kontrolü
            // Duplicate kontrolü (Request içinde)
            var duplicateSerials = dto.Lines
                                            .Where(x => !string.IsNullOrWhiteSpace(x.SerialNumber))
                                            .GroupBy(x => x.SerialNumber)
                                            .Where(g => g.Count() > 1)
                                            .Select(g => g.Key)
                                            .ToList();
            if (duplicateSerials.Any())
                return BadRequest($"Aynı irsaliyede mükerrer seri numarası olamaz: {string.Join(", ", duplicateSerials)}");

            // Müşteri bulma (Kod veya ID ile)
            Customer? customer = null;
            if (Guid.TryParse(dto.CustomerId, out var guidId))
                customer = await _context.Customers.Include(c => c.Addresses).FirstOrDefaultAsync(c => c.Id == guidId);
            
            if (customer == null)
                customer = await _context.Customers.Include(c => c.Addresses).FirstOrDefaultAsync(c => c.CurrAccCode == dto.CustomerId);

            if (customer == null)
                return NotFound("Müşteri bulunamadı.");

            if (string.IsNullOrEmpty(customer.CurrAccCode))
                return BadRequest("Müşterinin Nebim kodu bulunmuyor.");

            // 2. Nebim Request Hazırlama - Her satır için barkod çıkarımını logla
            var nebimLines = new List<NebimWholesaleWaybillLine>();
            foreach (var l in dto.Lines)
            {
                // Barkod logic: Frontend'den barcode geldiyse onu kullan, yoksa seri no'dan çıkar
                string usedBarcode = l.Barcode ?? "";
                
                // Eğer frontend'den barcode gelmediyse, seri no'dan EAN-13 çıkar
                if (string.IsNullOrWhiteSpace(usedBarcode) && !string.IsNullOrWhiteSpace(l.SerialNumber))
                {
                    usedBarcode = ExtractBarcodeFromSerial(l.SerialNumber);
                }

                _logger.LogWarning("[WAYBILL DEBUG] Line: SerialNo={Serial}, Frontend_Barcode={FB}, Final_UsedBarcode={UB}",
                    l.SerialNumber, l.Barcode ?? "(null)", usedBarcode);

                nebimLines.Add(new NebimWholesaleWaybillLine
                {
                    ProductSerialNumber = l.SerialNumber ?? "",
                    UsedBarcode = usedBarcode,
                    Qty1 = 1
                });
            }

            var nebimRequest = new NebimWholesaleWaybillRequest
            {
                CustomerCode = customer.CurrAccCode,
                OfficeCode = "M", 
                Series = dto.Series ?? "A",
                SeriesNumber = dto.SeriesNumber,
                ShippingNumber = "",
                
                // GUID'leri büyük harfe çevir - Nebim V3 API case-sensitive
                ShippingPostalAddressID = dto.ShippingPostalAddressId?.ToUpperInvariant() ?? "",
                BillingPostalAddressID = dto.BillingPostalAddressId?.ToUpperInvariant() ?? "",
                WarehouseCode = dto.WarehouseCode,

                IsOrderBase = false,
                OperationDate = dto.OperationDate.ToString("yyyyMMdd"),
                ShippingDate = dto.ShippingDate.ToString("yyyyMMdd"),
                Description = dto.Description,
                
                Lines = nebimLines
            };

            // 3. Detaylı loglama - Nebim'e gönderilecek JSON
            _logger.LogWarning("[WAYBILL DEBUG] CustomerCode={CC}, WarehouseCode={WC}, Series={S}, SeriesNumber={SN}, LineCount={LC}",
                nebimRequest.CustomerCode, nebimRequest.WarehouseCode, nebimRequest.Series, nebimRequest.SeriesNumber, nebimLines.Count);

            // 4. Nebim'e Gönder
            var result = await _nebimService.CreateWholesaleWaybillAsync(nebimRequest);

            if (!result.Success)
            {
                // Nebim hata mesajını analiz et ve kullanıcıya yardımcı mesajlar ekle
                var userFriendlyMessage = result.Message;
                var possibleCauses = new List<string>();

                if (result.Message?.Contains("Kayıt Bulunamadı") == true || result.Message?.Contains("Bulunamadı") == true)
                {
                    userFriendlyMessage = "Nebim'de kayıt bulunamadı. İrsaliye oluşturulamadı.";
                    possibleCauses.Add("Girilen barkod/seri no Nebim sisteminde tanımlı değil");
                    possibleCauses.Add("Ürün '" + dto.WarehouseCode + "' deposunda stok olarak bulunmuyor");
                    possibleCauses.Add("Ürün pasif durumda olabilir");
                    
                    // Debug için detaylı bilgi logla
                    _logger.LogError("[NEBIM ERROR] Kayıt Bulunamadı. Gönderilen barkodlar: {Barcodes}", 
                        string.Join(", ", nebimLines.Select(l => l.UsedBarcode)));
                }

                return BadRequest(new { 
                    message = userFriendlyMessage, 
                    possibleCauses = possibleCauses,
                    sentBarcodes = nebimLines.Select(l => new { l.UsedBarcode, l.ProductSerialNumber }).ToList(),
                    raw = result.RawResponse 
                });
            }

            // =================================================================================
            // NEW: Fetch Detailed Info from Nebim (Product Names, Codes, etc.)
            // =================================================================================
            Renev.Api.Dtos.NebimFetchedWaybillDto? fetchedDetails = null;
            if (!string.IsNullOrEmpty(result.Data.ShippingNumber))
            {
                try 
                {
                    fetchedDetails = await _nebimService.GetWaybillDetailsFromNebimAsync(result.Data.ShippingNumber);
                }
                catch(Exception fetchEx)
                {
                    _logger.LogError(fetchEx, "Failed to fetch granular waybill details from Nebim. Proceeding with basic info.");
                }
            }
            
            // Prepare a lookup queue for matching lines by Barcode
            // Key: Barcode, Value: Queue of Lines (handle multiple same items)
            var detailsLookup = new Dictionary<string, Queue<Renev.Api.Dtos.NebimFetchedWaybillLineDto>>();
            if (fetchedDetails != null)
            {
                foreach (var fdLine in fetchedDetails.Lines)
                {
                    var barcodeKey = fdLine.Barcode ?? "";
                    if (!detailsLookup.ContainsKey(barcodeKey))
                        detailsLookup[barcodeKey] = new Queue<Renev.Api.Dtos.NebimFetchedWaybillLineDto>();
                    
                    detailsLookup[barcodeKey].Enqueue(fdLine);
                }
            }


            // 4. DB'ye Kaydet
            _logger.LogInformation("[DB SAVE] Nebim başarılı. HeaderID={HeaderID}, ShippingNumber={ShippingNo}. Şimdi DB'ye kaydediliyor...",
                result.Data.HeaderID, result.Data.ShippingNumber);
            
            try
            {
                var waybill = new WholesaleWaybill
                {
                    Id = Guid.NewGuid(),
                    WaybillNumber = result.Data.ShippingNumber ?? "",
                    NebimHeaderId = result.Data.HeaderID ?? "",
                    CustomerId = customer.Id,
                    CustomerCode = customer.CurrAccCode,
                    OperationDate = dto.OperationDate,
                    ShippingDate = dto.ShippingDate,
                    WarehouseCode = dto.WarehouseCode,
                    WarehouseName = dto.WarehouseName ?? "",
                    TargetWarehouseCode = dto.TargetWarehouseCode ?? "",
                    TargetWarehouseName = dto.TargetWarehouseName ?? "",
                    ShippingPostalAddressId = dto.ShippingPostalAddressId ?? "",
                    BillingPostalAddressId = dto.BillingPostalAddressId ?? "",
                    Description = dto.Description ?? "",
                    CreatedAt = DateTime.UtcNow.AddHours(3),
                    CreatedBy = User.Identity?.Name ?? "Unknown"
                };

                _logger.LogInformation("[DB SAVE] WholesaleWaybill entity oluşturuldu. ID={Id}, WaybillNumber={No}, CustomerId={CustId}",
                    waybill.Id, waybill.WaybillNumber, waybill.CustomerId);

                foreach (var line in dto.Lines)
                {
                    // Calculate usedBarcode again to match with fetched details
                    string usedBarcode = line.Barcode ?? "";
                    if (string.IsNullOrWhiteSpace(usedBarcode) && !string.IsNullOrWhiteSpace(line.SerialNumber))
                        usedBarcode = ExtractBarcodeFromSerial(line.SerialNumber);

                    // Try to dequeue a match
                    Renev.Api.Dtos.NebimFetchedWaybillLineDto? match = null;
                    if (detailsLookup.TryGetValue(usedBarcode, out var queue) && queue.Count > 0)
                    {
                        match = queue.Dequeue();
                    }

                    waybill.WholesaleWaybillLines.Add(new WholesaleWaybillLine
                    {
                        Id = Guid.NewGuid(),
                        SerialNumber = line.SerialNumber ?? "",
                        Quantity = 1,
                        
                        // Populate from match or fallback to inputs
                        ItemCode = match?.ItemCode ?? line.ItemCode,
                        ItemDescription = match?.ItemDescription ?? line.ItemDescription,
                        Barcode = match?.Barcode ?? usedBarcode,
                        ColorCode = match?.ColorCode,
                        ItemDim1Code = match?.ItemDim1Code,
                        Unit = match?.Unit
                    });
                }

                _logger.LogInformation("[DB SAVE] {LineCount} satır eklendi. SaveChangesAsync çağrılıyor...", waybill.WholesaleWaybillLines.Count);

                _context.WholesaleWaybills.Add(waybill);
                await _context.SaveChangesAsync();
                
                _logger.LogInformation("[DB SAVE] ✅ Başarıyla kaydedildi! WholesaleWaybill.Id={Id}", waybill.Id);

                return Ok(new
                {
                    success = true,
                    message = "Toptan İrsaliye başarıyla oluşturuldu.",
                    shippingNumber = result.Data.ShippingNumber,
                    headerId = result.Data.HeaderID,
                    localId = waybill.Id
                });
            }
            catch (Exception dbEx)
            {
                _logger.LogError(dbEx, "❌ Nebim irsaliyesi oluştu ({No}, HeaderID={HeaderID}) ancak DB kaydı BAŞARISIZ! Inner: {Inner}", 
                    result.Data.ShippingNumber, result.Data.HeaderID, dbEx.InnerException?.Message);
                
                // DB hatası durumunda da kullanıcıya bilgi ver ama uyar
                return Ok(new
                {
                    success = true,
                    warning = true,
                    message = $"Nebim'de irsaliye oluşturuldu (No: {result.Data.ShippingNumber}) ancak lokal veritabanına kaydedilemedi. Lütfen sistem yöneticinize bildirin.",
                    shippingNumber = result.Data.ShippingNumber,
                    headerId = result.Data.HeaderID,
                    dbError = dbEx.Message
                });
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "CreateWholesaleWaybill error");
            return StatusCode(500, new { message = "Sunucu hatası: " + ex.Message });
        }
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var list = await _context.WholesaleWaybills
            .Include(w => w.Customer)
            .OrderByDescending(w => w.CreatedAt)
            .Select(w => new
            {
                w.Id,
                w.WaybillNumber,
                CustomerName = w.Customer.CurrAccDescription,
                w.OperationDate,
                w.WarehouseName,
                w.TargetWarehouseName,
                w.Description,
                w.CreatedAt
            })
            .ToListAsync();

        return Ok(list);
    }

    /// <summary>
    /// Seri numarasından EAN-13 barkod çıkarır
    /// GS1-128 format: 01 + GTIN-14 (14 hane) + diğer bilgiler
    /// GTIN-14'ün ilk hanesi 0 ise, geri kalan 13 hane EAN-13'tür
    /// </summary>
    private string ExtractBarcodeFromSerial(string serialNumber)
    {
        if (string.IsNullOrWhiteSpace(serialNumber))
            return "";

        // Eğer seri numarası "01" ile başlıyorsa GS1-128 formatında demektir
        if (serialNumber.StartsWith("01") && serialNumber.Length >= 16)
        {
            // 01 + 14 hane GTIN = toplam 16 karakter minimum
            var gtin14 = serialNumber.Substring(2, 14);
            
            // GTIN-14'ün ilk hanesi 0 ise, EAN-13 = sonraki 13 hane
            if (gtin14.StartsWith("0"))
            {
                return gtin14.Substring(1); // 13 haneli EAN-13
            }
            
            // Değilse GTIN-14'ün kendisini döndür
            return gtin14;
        }

        // GS1-128 formatında değilse, seri numarasının kendisi EAN-13 olabilir
        // (13 haneli sayı ise doğrudan döndür)
        if (serialNumber.Length == 13 && long.TryParse(serialNumber, out _))
        {
            return serialNumber;
        }

        // Bilinmeyen format - boş döndür, ürün bulunamayacak
        _logger.LogWarning("[BARCODE PARSE] Seri numarası bilinmeyen formatta: {Serial}", serialNumber);
        return serialNumber; // Fallback olarak seri numarasının kendisini dön
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var waybill = await _context.WholesaleWaybills
            .Include(w => w.Customer)
            .Include(w => w.WholesaleWaybillLines)
            .FirstOrDefaultAsync(w => w.Id == id);

        if (waybill == null) return NotFound("İrsaliye bulunamadı.");

        // Return a flattened DTO to avoid circular references
        var result = new
        {
            waybill.Id,
            waybill.WaybillNumber,
            waybill.NebimHeaderId,
            CustomerName = waybill.Customer?.CurrAccDescription ?? "",
            waybill.CustomerCode,
            waybill.OperationDate,
            waybill.ShippingDate,
            waybill.WarehouseCode,
            waybill.WarehouseName,
            waybill.TargetWarehouseCode,
            waybill.TargetWarehouseName,
            waybill.Description,
            WholesaleWaybillLines = waybill.WholesaleWaybillLines.Select(l => new
            {
                l.Id,
                l.SerialNumber,
                l.Quantity,
                l.ItemCode,
                l.ItemDescription,
                l.Barcode,
                l.ColorCode,
                l.ItemDim1Code,
                l.Unit
            }).ToList()
        };

        return Ok(result);
    }
}

public class CreateWholesaleWaybillDto
{
    public string CustomerId { get; set; }
    public string WarehouseCode { get; set; }
    public string? WarehouseName { get; set; }
    public string TargetWarehouseCode { get; set; }
    public string? TargetWarehouseName { get; set; }
    public string ShippingPostalAddressId { get; set; }
    public string BillingPostalAddressId { get; set; }
    public DateTime OperationDate { get; set; }
    public DateTime ShippingDate { get; set; }
    public string Description { get; set; }
    public string? Series { get; set; } = "A"; // Eklendi
    public int SeriesNumber { get; set; } // Eklendi
    public List<CreateWholesaleWaybillLineDto> Lines { get; set; }
}

public class CreateWholesaleWaybillLineDto
{
    public string SerialNumber { get; set; }
    public string? ItemCode { get; set; }
    public string? ItemDescription { get; set; }
    public string? Barcode { get; set; }
}
