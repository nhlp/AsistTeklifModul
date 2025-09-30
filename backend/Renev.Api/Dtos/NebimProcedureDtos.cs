namespace Renev.Api.Dtos;

/// <summary>
/// Nebim V3'e bir procedure çalıştırma isteği gönderirken kullanılacak model.
/// </summary>
/// <param name="ProcName">Çalıştırılacak procedure'ün adı.</param>
/// <param name="Parameters">Procedure'e gönderilecek parametrelerin listesi.</param>
public record NebimProcedureRequestDto(string ProcName, List<NebimParameter> Parameters);

/// <summary>
/// Nebim V3 procedure'leri için tek bir parametreyi temsil eder.
/// </summary>
/// <param name="Name">SQL'deki parametre adı (örn: "@Arama").</param>
/// <param name="Value">Parametrenin değeri.</param>
public record NebimParameter(string Name, object Value);

/// <summary>
/// Nebim V3'ten dönen genel (generic) procedure yanıtını temsil eder.
/// </summary>
/// <param name="Success">İşlemin başarılı olup olmadığı.</param>
/// <param name="Message">İşlem sonucuyla ilgili mesaj.</param>
/// <param name="Data">Başarılıysa, procedure'den dönen veri listesi.</param>
public record NebimGenericResponseDto(bool Success, string Message, List<Dictionary<string, object?>>? Data);