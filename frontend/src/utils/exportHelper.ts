
/**
 * Verilen veriyi CSV formatında dışa aktarır.
 * 
 * @param data Dışa aktarılacak veri listesi
 * @param headers CSV başlıkları
 * @param rowMapper Veri nesnesini CSV satırına dönüştüren fonksiyon
 * @param filename Dosya adı (varsayılan: export.csv)
 */
export const exportToCSV = <T>(
    data: T[],
    headers: string[],
    rowMapper: (item: T) => (string | number)[],
    filename: string = 'export.csv'
) => {
    const csvContent = [
        headers.join(','),
        ...data.map(item => rowMapper(item).join(','))
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

/**
 * Verilen veri listesi için basit bir yazdırma penceresi açar.
 * 
 * @param title Sayfa başlığı
 * @param data Yazdırılacak veri listesi
 * @param columns Tablo sütunları (başlık ve veri erişimi)
 */
export interface PrintColumn<T> {
    header: string;
    accessor: (item: T) => string | number;
    align?: 'left' | 'right' | 'center';
}

export const printTable = <T>(
    title: string,
    data: T[],
    columns: PrintColumn<T>[]
) => {
    const printContent = `
        <html>
        <head>
            <title>${title}</title>
            <style>
                body { font-family: Arial, sans-serif; font-size: 12px; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 6px; }
                th { background-color: #f5f5f5; font-weight: bold; text-align: left; }
                .header { text-align: center; margin-bottom: 20px; }
                .text-right { text-align: right; }
                .text-center { text-align: center; }
                .text-left { text-align: left; }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>${title}</h1>
                <p>Tarih: ${new Date().toLocaleDateString('tr-TR')}</p>
                <p>Toplam: ${data.length} kayıt</p>
            </div>
            <table>
                <thead>
                    <tr>
                        ${columns.map(col => `<th class="text-${col.align || 'left'}">${col.header}</th>`).join('')}
                    </tr>
                </thead>
                <tbody>
                    ${data.map(item => `
                        <tr>
                            ${columns.map(col => `
                                <td class="text-${col.align || 'left'}">
                                    ${col.accessor(item)}
                                </td>
                            `).join('')}
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </body>
        </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
        printWindow.document.write(printContent);
        printWindow.document.close();
        printWindow.print();
    }
};
