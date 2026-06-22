USE [AsistWP_V3] -- DB adını AsistWP_V3 olarak güncelledik
GO

SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO

CREATE OR ALTER PROCEDURE [dbo].[SearchTaxOffices]
    @SearchTerm NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;
    
    SELECT TOP 20
        [TaxOfficeCode],
        [TaxOfficeDescription]
    FROM [dbo].[cdTaxOfficeDesc] WITH(NOLOCK)
    WHERE [TaxOfficeDescription] LIKE '%' + @SearchTerm + '%'
    ORDER BY [TaxOfficeDescription];
END
GO
