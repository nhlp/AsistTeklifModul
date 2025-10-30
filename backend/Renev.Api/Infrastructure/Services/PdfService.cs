using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using Renev.Api.Domain.Entities;
using Renev.Api.Services.Abstract;

namespace Renev.Api.Services;

/// <summary>
/// PDF oluşturma servisi - QuestPDF kullanarak
/// </summary>

public class PdfService : IPdfService
{
    public PdfService()
    {
        // QuestPDF Lisans (Community License - ücretsiz)
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public byte[] GenerateQuotePdf(Quote quote, bool includePaymentPlan = false)
    {
        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(2, Unit.Centimetre);
                page.DefaultTextStyle(x => x.FontSize(10).FontFamily("Arial"));

                // Header
                page.Header().Element(ComposeHeader);

                // Content
                // ✅ GÜNCELLENDİ: includePaymentPlan bayrağı içeriğe gönderiliyor
                page.Content().Element(container => ComposeContent(container, quote, includePaymentPlan));

                // Footer
                page.Footer().AlignCenter().Text(text =>
                {
                    text.CurrentPageNumber();
                    text.Span(" / ");
                    text.TotalPages();
                });
            });
        });

        return document.GeneratePdf();
    }

    private void ComposeHeader(IContainer container)
    {
        container.Row(row =>
        {
            row.RelativeItem().Column(column =>
            {
                column.Item().Text("RENEV ELEKTRİK").FontSize(20).Bold().FontColor(Colors.Blue.Darken2);
                column.Item().Text("Teklif Formu").FontSize(14).SemiBold();
            });

            row.ConstantItem(100).AlignRight().Column(column =>
            {
                column.Item().Text($"Tarih: {DateTime.Now:dd.MM.yyyy}").FontSize(9);
            });
        });
    }


    private void ComposeContent(IContainer container, Quote quote, bool includePaymentPlan)
    {
        container.Column(column =>
        {
            // Teklif Bilgileri
            column.Item().Element(c => ComposeTeklifBilgileri(c, quote));
            column.Item().PaddingVertical(10);

            // Müşteri Bilgileri
            column.Item().Element(c => ComposeMusteriBilgileri(c, quote));
            column.Item().PaddingVertical(10);

            // Ürün Bilgileri
            column.Item().Element(c => ComposeUrunBilgileri(c, quote));
            column.Item().PaddingVertical(10);

            // Satır Tablosu
            column.Item().Element(c => ComposeSatirTablosu(c, quote));
            column.Item().PaddingVertical(10);

            // Toplam Tutarlar
            column.Item().Element(c => ComposeTutarlar(c, quote));

            // ✅ GÜNCELLENDİ: Ödeme Planı (varsa ve istenmişse)
            if (includePaymentPlan && quote.PaymentPlanItems != null && quote.PaymentPlanItems.Any())
            {
                column.Item().PaddingVertical(10);
                column.Item().Element(c => ComposeOdemePlani(c, quote));
            }

            // Notlar (varsa)
            if (!string.IsNullOrWhiteSpace(quote.Description))
            {
                column.Item().PaddingVertical(10);
                column.Item().Element(c => ComposeNotlar(c, quote));
            }
        });
    }

    private void ComposeTeklifBilgileri(IContainer container, Quote quote)
    {
        container.Border(1).BorderColor(Colors.Grey.Lighten2).Padding(10).Column(column =>
        {
            column.Item().Text("TEKLİF BİLGİLERİ").FontSize(12).Bold().FontColor(Colors.Blue.Darken1);
            column.Item().PaddingTop(5);

            column.Item().Row(row =>
            {
                row.RelativeItem().Text($"Teklif No: {quote.QuoteNumber}").SemiBold();
                row.RelativeItem().Text($"Teklif Tarihi: {quote.QuoteDate:dd.MM.yyyy}");
            });

            if (quote.ValidUntil.HasValue)
            {
                column.Item().Text($"Geçerlilik: {quote.ValidUntil.Value:dd.MM.yyyy}");
            }
        });
    }

    private void ComposeMusteriBilgileri(IContainer container, Quote quote)
    {
        container.Border(1).BorderColor(Colors.Grey.Lighten2).Padding(10).Column(column =>
        {
            column.Item().Text("MÜŞTERİ BİLGİLERİ").FontSize(12).Bold().FontColor(Colors.Blue.Darken1);
            column.Item().PaddingTop(5);

            column.Item().Text($"Müşteri Kodu: {quote.CustomerCode}").SemiBold();
            column.Item().Text($"Müşteri Adı: {quote.CustomerName}");
        });
    }

    private void ComposeUrunBilgileri(IContainer container, Quote quote)
    {
        container.Border(1).BorderColor(Colors.Grey.Lighten2).Padding(10).Column(column =>
        {
            column.Item().Text("ÜRÜN BİLGİLERİ").FontSize(12).Bold().FontColor(Colors.Blue.Darken1);
            column.Item().PaddingTop(5);

            column.Item().Text($"Ana Grup: {quote.ProductGroupDescription}").SemiBold();
            column.Item().Text($"Model: {quote.ModelDescription}");
        });
    }

    private void ComposeSatirTablosu(IContainer container, Quote quote)
    {
        container.Table(table =>
        {
            // Sütun tanımları
            table.ColumnsDefinition(columns =>
            {
                columns.ConstantColumn(30);  // Sıra
                columns.RelativeColumn(3);   // Açıklama
                columns.RelativeColumn(1);   // Miktar
                columns.RelativeColumn(1);   // Birim Fiyat
                columns.RelativeColumn(1);   // Para Birimi
                columns.RelativeColumn(1);   // Kur
                columns.RelativeColumn(1);   // Net Fiyat
                columns.RelativeColumn(1);   // İskonto %
                columns.RelativeColumn(1);   // KDV %
                columns.RelativeColumn(1); // Toplam (TL)
            });

            // Header
            table.Header(header =>
            {
                header.Cell().Element(CellStyle).Text("#").FontSize(8).Bold();
                header.Cell().Element(CellStyle).Text("Model").FontSize(8).Bold();
                header.Cell().Element(CellStyle).Text("Miktar").FontSize(8).Bold();
                header.Cell().Element(CellStyle).Text("Birim Fiyat").FontSize(8).Bold();
                header.Cell().Element(CellStyle).Text("Para Br.").FontSize(8).Bold();
                header.Cell().Element(CellStyle).Text("Kur").FontSize(8).Bold();
                header.Cell().Element(CellStyle).Text("Net Fiyat").FontSize(8).Bold();
                header.Cell().Element(CellStyle).Text("İsk. %").FontSize(8).Bold();
                header.Cell().Element(CellStyle).Text("KDV %").FontSize(8).Bold();
                header.Cell().Element(CellStyle).Text("Toplam (TL)").FontSize(8).Bold();

                static IContainer CellStyle(IContainer container)
                {
                    return container.Background(Colors.Blue.Lighten3).Padding(5).AlignCenter().AlignMiddle();
                }
            });

            // Satırlar
            foreach (var line in quote.QuoteLines.OrderBy(l => l.LineNumber))
            {
                table.Cell().Element(RowCellStyle).Text(line.LineNumber.ToString()).FontSize(8);
                table.Cell().Element(RowCellStyle).Text(line.ModelDescription).FontSize(8);
                table.Cell().Element(RowCellStyle).AlignRight().Text(line.Qty.ToString("N2")).FontSize(8);
                table.Cell().Element(RowCellStyle).AlignRight().Text(line.UnitPrice.ToString("N2")).FontSize(8);
                table.Cell().Element(RowCellStyle).AlignCenter().Text(line.CurrencyCode).FontSize(8);
                table.Cell().Element(RowCellStyle).AlignRight().Text(line.ExchangeRate?.ToString("N4") ?? "-").FontSize(8);
                table.Cell().Element(RowCellStyle).AlignRight().Text(line.NetPrice.ToString("N2")).FontSize(8);
                table.Cell().Element(RowCellStyle).AlignRight().Text(line.DiscountRate.ToString("N2") + "%").FontSize(8);
                table.Cell().Element(RowCellStyle).AlignRight().Text(line.VatRate.ToString("N0") + "%").FontSize(8);
                table.Cell().Element(RowCellStyle).AlignRight().Text(line.TotalAmountInTRY.ToString("N2") + " ₺").FontSize(8).SemiBold();

                static IContainer RowCellStyle(IContainer container)
                {
                    return container.Border(1).BorderColor(Colors.Grey.Lighten2).Padding(5);
                }
            }
        });
    }

    private void ComposeTutarlar(IContainer container, Quote quote)
    {
        container.AlignRight().Width(250).Border(1).BorderColor(Colors.Grey.Lighten2).Padding(10).Column(column =>
        {
            column.Item().Row(row =>
            {
                row.RelativeItem().Text("Brüt Tutar:");
                row.ConstantItem(100).AlignRight().Text($"{quote.GrossAmount:N2} ₺");
            });

            if (quote.DiscountAmount > 0)
            {
                column.Item().Row(row =>
                {
                    row.RelativeItem().Text("İskonto:");
                    row.ConstantItem(100).AlignRight().Text($"- {quote.DiscountAmount:N2} ₺").FontColor(Colors.Red.Medium);
                });

                column.Item().Row(row =>
                {
                    row.RelativeItem().Text("Ara Toplam:");
                    row.ConstantItem(100).AlignRight().Text($"{quote.NetAmount:N2} ₺");
                });
            }

            column.Item().Row(row =>
            {
                row.RelativeItem().Text("KDV:");
                row.ConstantItem(100).AlignRight().Text($"{quote.VatAmount:N2} ₺");
            });

            column.Item().PaddingTop(5).LineHorizontal(1).LineColor(Colors.Grey.Medium);

            column.Item().PaddingTop(5).Row(row =>
            {
                row.RelativeItem().Text("GENEL TOPLAM:").Bold().FontSize(11);
                row.ConstantItem(100).AlignRight().Text($"{quote.TotalAmount:N2} ₺").Bold().FontSize(11).FontColor(Colors.Green.Darken2);
            });
        });
    }

    private void ComposeOdemePlani(IContainer container, Quote quote)
    {
        container.Border(1).BorderColor(Colors.Grey.Lighten2).Padding(10).Column(column =>
        {
            column.Item().Text("ÖDEME PLANI").FontSize(12).Bold().FontColor(Colors.Blue.Darken1);
            column.Item().PaddingTop(5);

            column.Item().Table(table =>
            {
                table.ColumnsDefinition(columns =>
                {
                    columns.RelativeColumn(1); // Taksit No
                    columns.RelativeColumn(2); // Ödeme Tarihi
                    columns.RelativeColumn(2); // Tutar
                    columns.RelativeColumn(2); // Ödeme Yöntemi
                });

                // Header
                table.Header(header =>
                {
                    header.Cell().Element(CellStyle).Text("Taksit").FontSize(9).Bold();
                    header.Cell().Element(CellStyle).Text("Tarih").FontSize(9).Bold();
                    header.Cell().Element(CellStyle).Text("Tutar").FontSize(9).Bold();
                    header.Cell().Element(CellStyle).Text("Ödeme Yöntemi").FontSize(9).Bold();

                    static IContainer CellStyle(IContainer container)
                    {
                        return container.Background(Colors.Green.Lighten3).Padding(5);
                    }
                });

                // Satırlar
                foreach (var item in quote.PaymentPlanItems.OrderBy(p => p.InstallmentNumber))
                {
                    table.Cell().Element(RowCellStyle).Text($"{item.InstallmentNumber}. Taksit").FontSize(9);
                    table.Cell().Element(RowCellStyle).Text(item.DueDate.ToString("dd.MM.yyyy")).FontSize(9);
                    table.Cell().Element(RowCellStyle).AlignRight().Text($"{item.Amount:N2} ₺").FontSize(9);
                    table.Cell().Element(RowCellStyle).Text(item.PaymentMethod).FontSize(9);

                    static IContainer RowCellStyle(IContainer container)
                    {
                        return container.Border(1).BorderColor(Colors.Grey.Lighten2).Padding(5);
                    }
                }
            });
        });
    }

    private void ComposeNotlar(IContainer container, Quote quote)
    {
        container.Border(1).BorderColor(Colors.Grey.Lighten2).Padding(10).Column(column =>
        {
            column.Item().Text("NOTLAR").FontSize(12).Bold().FontColor(Colors.Blue.Darken1);
            column.Item().PaddingTop(5);
            column.Item().Text(quote.Description ?? "").FontSize(9);

            if (!string.IsNullOrWhiteSpace(quote.Notes))
            {
                column.Item().PaddingTop(5);
                column.Item().Text("İç Notlar:").FontSize(9).Italic();
                column.Item().Text(quote.Notes).FontSize(9).Italic().FontColor(Colors.Grey.Darken1);
            }
        });
    }
}