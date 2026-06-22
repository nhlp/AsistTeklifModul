-- =====================================================================
-- RENEV PROJESİ - NEBİM V3 STORED PROCEDURE'LAR (GÜNCEL - ANLIK VERİ)
-- Bu SP'leri Nebim veritabanında (AsistWP_V3) çalıştırın.
-- =====================================================================

-- 1. sp_Renev_SearchProducts
-- Genel ürün arama (Keyword, Kategori, Marka bazlı)
-- Hem autocomplete hem de ana ürün aramada kullanılır.
IF EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[sp_Renev_SearchProducts]') AND type = N'P')
    DROP PROCEDURE [dbo].[sp_Renev_SearchProducts]
GO

CREATE PROCEDURE [dbo].[sp_Renev_SearchProducts]
    @SearchTerm NVARCHAR(200) = '',
    @Category NVARCHAR(100) = '',
    @Brand NVARCHAR(100) = '',
    @WarehouseCode NVARCHAR(50) = '1-1-1',
    @Skip INT = 0,
    @Take INT = 50
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        I.ItemCode,
        I.ItemDescription,
        I.ProductAtt01Desc, -- Marka
        I.ProductHierarchyLevel01, -- Kategori
        I.ItemDimTypeCode,
        ISNULL(SUM(Inv.Qty1 - Inv.ResQty1), 0) AS StockQty,
        0 AS SalePrice, -- Fiyat listesi mantığına göre ayrıca çekilebilir
        I.ProductAtt01,
        I.ProductAtt05,
        (SELECT TOP 1 Barcode FROM cdItemBarcode WITH(NOLOCK) WHERE ItemCode = I.ItemCode) AS Barcode
    FROM ivItem I WITH(NOLOCK)
    LEFT JOIN trInventory Inv WITH(NOLOCK) ON I.ItemCode = Inv.ItemCode AND Inv.WarehouseCode = @WarehouseCode
    WHERE (@SearchTerm = '' OR I.ItemDescription LIKE '%' + @SearchTerm + '%' OR I.ItemCode LIKE '%' + @SearchTerm + '%')
      AND (@Category = '' OR I.ProductHierarchyLevelCode01 = @Category)
      AND (@Brand = '' OR I.ProductAtt01 = @Brand)
    GROUP BY 
        I.ItemCode, I.ItemDescription, I.ProductAtt01Desc, I.ProductHierarchyLevel01, 
        I.ItemDimTypeCode, I.ProductAtt01, I.ProductAtt05
    ORDER BY I.ItemCode
    OFFSET @Skip ROWS FETCH NEXT @Take ROWS ONLY;
END
GO

-- 2. sp_Renev_GetProductStock
-- Tek ürün için anlık stok detayı
IF EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[sp_Renev_GetProductStock]') AND type = N'P')
    DROP PROCEDURE [dbo].[sp_Renev_GetProductStock]
GO

CREATE PROCEDURE [dbo].[sp_Renev_GetProductStock]
    @ItemCode NVARCHAR(100),
    @WarehouseCode NVARCHAR(50) = '1-1-1',
    @ColorCode NVARCHAR(50) = '',
    @ItemDim1Code NVARCHAR(50) = ''
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        ISNULL(SUM(Qty1 - ResQty1), 0) AS AvailableStock,
        ISNULL(SUM(ResQty1), 0) AS ReservedStock
    FROM trInventory WITH(NOLOCK)
    WHERE ItemCode = @ItemCode
      AND WarehouseCode = @WarehouseCode
      AND (@ColorCode = '' OR ColorCode = @ColorCode)
      AND (@ItemDim1Code = '' OR ItemDim1Code = @ItemDim1Code)
END
GO

-- 3. sp_Renev_GetCustomerFinancialStatus
CREATE OR ALTER     PROCEDURE [dbo].[sp_Renev_GetCustomerFinancialStatus] (
    @CurrAccCode VARCHAR(30),
    @CurrAccTypeCode TINYINT = NULL, 
    @CompanyCode INT = 1
)
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Determine Type if NULL
    IF @CurrAccTypeCode IS NULL
    BEGIN
        SELECT TOP 1 @CurrAccTypeCode = CurrAccTypeCode
        FROM cdCurrAcc (NOLOCK)
        WHERE CurrAccCode = @CurrAccCode
    END

    IF @CurrAccTypeCode IS NULL RETURN;

    -- 2. Variables
    DECLARE @CustomerName NVARCHAR(200)
    DECLARE @TotalDebits DECIMAL(18,4) = 0
    DECLARE @TotalCredits DECIMAL(18,4) = 0
    DECLARE @CreditLimit DECIMAL(18,4) = 0
    DECLARE @Email NVARCHAR(100)
    DECLARE @Phone NVARCHAR(100)

    -- 3. Basic Info (Name & Credit Limit)
    SELECT TOP 1 
        @CustomerName = ISNULL(D.CurrAccDescription, C.CurrAccCode),
        @CreditLimit = ISNULL(C.CreditLimit, 0)
    FROM cdCurrAcc AS C WITH(NOLOCK)
    LEFT JOIN cdCurrAccDesc AS D WITH(NOLOCK) 
        ON C.CurrAccTypeCode = D.CurrAccTypeCode 
        AND C.CurrAccCode = D.CurrAccCode
        AND D.LangCode = 'TR'
    WHERE C.CurrAccTypeCode = @CurrAccTypeCode AND C.CurrAccCode = @CurrAccCode

    -- Contact Info
    SET @Email = ISNULL((SELECT TOP 1 CommAddress FROM prCurrAccCommunication WITH(NOLOCK)
                         WHERE CurrAccCode = @CurrAccCode AND CurrAccTypeCode = @CurrAccTypeCode
                         AND CommunicationTypeCode = 3 AND IsBlocked = 0 ORDER BY CommunicationID DESC), '')

    SET @Phone = ISNULL((SELECT TOP 1 CommAddress FROM prCurrAccCommunication WITH(NOLOCK)
                         WHERE CurrAccCode = @CurrAccCode AND CurrAccTypeCode = @CurrAccTypeCode
                         AND CommunicationTypeCode = 7 AND IsBlocked = 0 ORDER BY CommunicationID DESC), '')

    -- 4. Calculate Debits (Orders Included)
    CREATE TABLE #TempDebits (
        DocumentDate DATETIME, DocumentNumber NVARCHAR(50), RefNumber NVARCHAR(50), DueDate DATETIME, 
        LineDescription NVARCHAR(MAX), OfficeCode NVARCHAR(20), Doc_CurrencyCode NVARCHAR(10), 
        Doc_Debit DECIMAL(18,4), Loc_CurrencyCode NVARCHAR(10), Loc_Debit DECIMAL(18,4), 
        Loc_Balance DECIMAL(18,4), DebitLineID UNIQUEIDENTIFIER, ApplicationCode NVARCHAR(20), 
        ApplicationID UNIQUEIDENTIFIER, ATAtt01 NVARCHAR(50), ATAtt02 NVARCHAR(50), ATAtt03 NVARCHAR(50), 
        ATAtt04 NVARCHAR(50), ATAtt05 NVARCHAR(50), CompanyCode INT, OfficeCode2 NVARCHAR(20), ContactID UNIQUEIDENTIFIER
    )

    INSERT INTO #TempDebits
    EXEC [dbo].[qry_GetCurrAccDebits] @CurrAccTypeCode = @CurrAccTypeCode, @CurrAccCode = @CurrAccCode, @IncludeOrders = 1, @CompanyCode = @CompanyCode

    SELECT @TotalDebits = ISNULL(SUM(Loc_Balance), 0) FROM #TempDebits

    -- 5. Calculate Credits
    CREATE TABLE #TempCredits (
        DocumentDate DATETIME, DocumentNumber NVARCHAR(50), RefNumber NVARCHAR(50), DueDate DATETIME, 
        OfficeCode NVARCHAR(20), Doc_CurrencyCode NVARCHAR(10), Doc_Amount DECIMAL(18,4), 
        Loc_CurrencyCode NVARCHAR(10), Loc_Amount DECIMAL(18,4), Loc_Balance DECIMAL(18,4), 
        ApplicationCode NVARCHAR(20), ApplicationLineID UNIQUEIDENTIFIER, PaymentTypeCode INT, 
        ATAtt01 NVARCHAR(50), ATAtt02 NVARCHAR(50), ATAtt03 NVARCHAR(50), ATAtt04 NVARCHAR(50), 
        ATAtt05 NVARCHAR(50), CompanyCode INT, OfficeCode2 NVARCHAR(20)
    )

    INSERT INTO #TempCredits
    EXEC [dbo].[qry_GetCurrAccCredits] @CurrAccTypeCode = @CurrAccTypeCode, @CurrAccCode = @CurrAccCode

    SELECT @TotalCredits = ISNULL(SUM(Loc_Balance), 0) FROM #TempCredits

    -- 6. Return Result
    SELECT 
        @CurrAccCode AS CustomerCode,
        @CustomerName AS CustomerName,
        @Email AS Email,
        @Phone AS Phone,
        @TotalDebits AS TotalDebit,
        @TotalCredits AS TotalCredit,
        (@TotalDebits - @TotalCredits) AS CurrentBalance,
        @CreditLimit AS CreditLimit,
        (@CreditLimit - (@TotalDebits - @TotalCredits)) AS RemainingLimit
    
    DROP TABLE #TempDebits
    DROP TABLE #TempCredits
END
GO

-- 4. sp_Renev_CustomerSearch
CREATE OR ALTER     PROCEDURE [dbo].[sp_Renev_CustomerSearch]
    @Search NVARCHAR(100) = ''
AS
BEGIN
    SET NOCOUNT ON;

    -- Arama terimi varsa başına ve sonuna % ekle
    DECLARE @SearchTerm NVARCHAR(102) = '%' + @Search + '%'

    SELECT TOP 500
        C.CurrAccCode,
		C.CustomerTypeCode,
        ISNULL(D.CurrAccDescription, C.CurrAccCode) AS CurrAccDescription,
        C.CurrAccTypeCode,                            -- ← YENİ: Müşteri tipi kodu (2=KonsinyeBayi vb.)
        ISNULL(C.OfficeCode, '') AS OfficeCode,
        ISNULL(C.CreditLimit, 0) AS CreditLimit,
        
        -- E-POSTA (Type 3)
        ISNULL((
            SELECT TOP 1 CommAddress 
            FROM prCurrAccCommunication WITH(NOLOCK)
            WHERE CurrAccCode = C.CurrAccCode 
              AND CurrAccTypeCode = C.CurrAccTypeCode
              AND CommunicationTypeCode = 3 
              AND IsBlocked = 0 
            ORDER BY CommunicationID DESC 
        ), '') AS Email,

        -- TELEFON (Type 7)
        ISNULL((
            SELECT TOP 1 CommAddress 
            FROM prCurrAccCommunication WITH(NOLOCK)
            WHERE CurrAccCode = C.CurrAccCode 
              AND CurrAccTypeCode = C.CurrAccTypeCode
              AND CommunicationTypeCode = 7
              AND IsBlocked = 0 
            ORDER BY CommunicationID DESC 
        ), '') AS Phone

    FROM cdCurrAcc AS C WITH(NOLOCK)
    LEFT JOIN cdCurrAccDesc AS D WITH(NOLOCK) 
        ON C.CurrAccTypeCode = D.CurrAccTypeCode 
        AND C.CurrAccCode = D.CurrAccCode
        AND D.LangCode = 'TR'

    WHERE 
        C.IsBlocked = 0 
        AND C.CurrAccTypeCode = 3 -- Sadece Müşteriler
        AND (
            @Search = ''  -- ARAMA BOŞSA BU SATIR SAYESİNDE TÜMÜ (TOP 50) GELİR
            OR C.CurrAccCode LIKE @SearchTerm
            OR D.CurrAccDescription LIKE @SearchTerm
        )
    ORDER BY 
        CASE WHEN @Search = '' THEN C.LastUpdatedDate END DESC,
        CASE WHEN @Search <> '' THEN C.CurrAccCode END ASC
END
GO

-- 5. sp_Renev_SearchTaxOffices
IF EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[sp_Renev_SearchTaxOffices]') AND type = N'P')
    DROP PROCEDURE [dbo].[sp_Renev_SearchTaxOffices]
GO

CREATE PROCEDURE [dbo].[sp_Renev_SearchTaxOffices]
    @SearchTerm NVARCHAR(200) = ''
AS
BEGIN
    SET NOCOUNT ON;

    SELECT TOP 50
        TaxOfficeCode,
        TaxOfficeDescription
    FROM cdTaxOfficeDesc WITH(NOLOCK)
    WHERE TaxOfficeDescription LIKE '%' + @SearchTerm + '%'
       OR TaxOfficeCode LIKE '%' + @SearchTerm + '%'
    ORDER BY TaxOfficeDescription
END
GO

-- 6. sp_Renev_GetWaybillDetails
IF EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[dbo].[sp_Renev_GetWaybillDetails]') AND type = N'P')
    DROP PROCEDURE [dbo].[sp_Renev_GetWaybillDetails]
GO

CREATE PROCEDURE [dbo].[sp_Renev_GetWaybillDetails]
    @ShippingNumber NVARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        H.HeaderID, H.ShippingNumber,
        L.LineID, L.ItemCode, L.ItemDescription, L.Qty1, L.UsedBarcode, 
        L.ColorCode, L.ItemDim1Code, L.UnitOfMeasureCode1, L.PriceVI
    FROM trShippingHeader H WITH(NOLOCK)
    JOIN trShippingLine L WITH(NOLOCK) ON H.HeaderID = L.HeaderID
    WHERE H.ShippingNumber = @ShippingNumber
END
GO

-- 7. sp_Renev_GetCustomerWarehouses
CREATE OR ALTER   PROCEDURE [dbo].[sp_Renev_GetCustomerWarehouses]
    @CurrAccCode nvarchar(30)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        W.WarehouseCode,
        ISNULL(D.WarehouseDescription, W.WarehouseCode) as WarehouseDescription
    FROM cdWarehouse as W WITH(NOLOCK)
    LEFT JOIN cdWarehouseDesc as D WITH(NOLOCK) 
        ON W.WarehouseCode = D.WarehouseCode 
        AND D.LangCode = 'TR'
    WHERE 
        W.CurrAccCode = @CurrAccCode
        AND W.IsBlocked = 0
    ORDER BY W.WarehouseCode
END
GO

-- 8. sp_Renev_GetOrderDetails
CREATE OR ALTER   PROCEDURE [dbo].[sp_Renev_GetOrderDetails]
    @OrderNumber NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        H.OrderHeaderID AS HeaderID,
        H.OrderNumber,
        L.OrderLineID AS LineID,
        L.ItemCode,
        L.Qty1,
        L.UsedBarcode,
        L.LineDescription
    FROM 
        trOrderHeader H WITH(NOLOCK)
    INNER JOIN 
        trOrderLine L WITH(NOLOCK) ON H.OrderHeaderID = L.OrderHeaderID
    WHERE 
        H.OrderNumber = @OrderNumber
END
GO

-- 9. sp_Renev_GetProductsByContract
CREATE OR ALTER     PROCEDURE [dbo].[sp_Renev_GetProductsByContract]
    @CriteriaJson  NVARCHAR(MAX) = '[]',
    @Search        NVARCHAR(200) = '',
    @WarehouseCode NVARCHAR(30)  = '1-1-1'
AS
BEGIN
    SET NOCOUNT ON;

    SELECT DISTINCT
        -- === KRİTİK: Ürün Kimlik Bilgileri (Backend mapping bunları bekliyor) ===
        I.ItemCode,
        ISNULL(D.ItemDescription, I.ItemCode)  AS ItemDescription,

        -- === Attribute KODLARI (Sözleşme eşleştirmesi için şart) ===
        PA.ProductAtt01                         AS ProductAtt01,
        PA.ProductAtt05                         AS ProductAtt05,

        -- === Attribute AÇIKLAMALARI (Gösterim için) ===
        ISNULL(AD1.AttributeDescription, PA.ProductAtt01) AS ProductAtt01Desc,
        ISNULL(AD5.AttributeDescription, PA.ProductAtt05) AS ProductAtt05Desc,

        -- === Geriye Dönük Uyumluluk (Eski sync mantığı için) ===
        ISNULL(AD1.AttributeDescription, PA.ProductAtt01) AS Urun_Ana_Grubu_Att01,
        ISNULL(AD5.AttributeDescription, PA.ProductAtt05) AS Model_Att05,

        -- === Ürün Tipi ===
        I.ItemDimTypeCode,

        -- === Merkez Depo Stoğu ===
 -- === Merkez Depo Stoğu ===
ISNULL((
    SELECT SUM(In_Qty1) - SUM(Out_Qty1)
    FROM trStock WITH (NOLOCK)
    WHERE ItemCode      = I.ItemCode
      AND WarehouseCode = @WarehouseCode
), 0) AS StockQty,


        -- === Fiyat (Sözleşme fiyatı zaten üzerine yazılıyor, 0 yeterli) ===
        CAST(0 AS DECIMAL(18,4)) AS SalePrice,

        -- === İlk Barkod (Sipariş için ZORUNLU) ===
        ISNULL((
            SELECT TOP 1 Barcode
            FROM prItemBarcode WITH (NOLOCK)
            WHERE ItemCode = I.ItemCode
            ORDER BY Barcode
        ), '') AS Barcode,

        -- === Kategori (Opsiyonel) ===
        '' AS ProductHierarchyLevel01

    FROM cdItem AS I WITH (NOLOCK)
    INNER JOIN ProductAttributes AS PA WITH (NOLOCK)
        ON I.ItemTypeCode = PA.ItemTypeCode
        AND I.ItemCode    = PA.ItemCode

    -- Ürün Açıklaması (EN → TR → herhangi bir dil)
    LEFT JOIN cdItemDesc AS D WITH (NOLOCK)
        ON D.ItemCode     = I.ItemCode
        AND D.ItemTypeCode = I.ItemTypeCode
        AND D.LangCode    = 'EN'

    -- Ana Grup Açıklaması
    LEFT JOIN cdItemAttributeDesc AS AD1 WITH (NOLOCK)
        ON AD1.AttributeTypeCode = '1'
        AND AD1.AttributeCode    = PA.ProductAtt01
        AND AD1.LangCode         = 'TR'

    -- Model Açıklaması
    LEFT JOIN cdItemAttributeDesc AS AD5 WITH (NOLOCK)
        ON AD5.AttributeTypeCode = '5'
        AND AD5.AttributeCode    = PA.ProductAtt05
        AND AD5.LangCode         = 'TR'

    WHERE
        I.IsBlocked = 0
        -- Ana Grup boş veya 'Tanımsız' olanları ele
        AND NULLIF(LTRIM(RTRIM(ISNULL(PA.ProductAtt01, ''))), '') IS NOT NULL
        AND PA.ProductAtt01 <> 'Tanımsız'
        -- Model boş veya 'Tanımsız' olanları ele
        AND NULLIF(LTRIM(RTRIM(ISNULL(PA.ProductAtt05, ''))), '') IS NOT NULL
        AND PA.ProductAtt05 <> 'Tanımsız'

        -- Arama filtresi
        AND (
            @Search = ''
            OR I.ItemCode          LIKE '%' + @Search + '%'
            OR D.ItemDescription   LIKE '%' + @Search + '%'
            OR PA.ProductAtt01     LIKE '%' + @Search + '%'
            OR PA.ProductAtt05     LIKE '%' + @Search + '%'
        )

        -- Sözleşme kriterleri (ProductAtt01=Ana Grup Kodu, ProductAtt05=Model Kodu)
        AND (
            @CriteriaJson = '[]'
            OR @CriteriaJson = ''
            OR @CriteriaJson IS NULL
            OR EXISTS (
                SELECT 1
                FROM OPENJSON(@CriteriaJson) WITH (
                    [Group] NVARCHAR(200) '$.Group',
                    [Model] NVARCHAR(200) '$.Model'
                ) AS C
                WHERE
                    (C.[Group] = '' OR C.[Group] IS NULL OR PA.ProductAtt01 = C.[Group])
                    AND (C.[Model] = '' OR C.[Model] IS NULL OR PA.ProductAtt05 = C.[Model])
            )
        )

    ORDER BY
        PA.ProductAtt01 ASC,
        PA.ProductAtt05 ASC,
        I.ItemCode ASC;
END
GO

PRINT 'Tüm SP''ler başarıyla güncellendi!'
GO
