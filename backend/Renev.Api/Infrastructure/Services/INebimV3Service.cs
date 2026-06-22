// Dosya: Renev.Api/Services/INebimV3Service.cs
using Renev.Api.Domain.Entities;
using Renev.Api.Dtos;
using Renev.Api.Integration.NebimV3.Models;

namespace Renev.Api.Services;

public interface INebimV3Service
{
    // === Müşteri Metodları ===
    Task<NebimApiResponse<CustomerActionResponse>?> CreateCustomerAsync(Customer customer);
    Task<NebimApiResponse<CustomerActionResponse>?> UpdateCustomerAsync(Customer customer);
    Task<NebimApiResponse<CustomerActionResponse>?> DeactivateCustomerAsync(Customer customer);
    Task<List<NebimPostalAddressDto>> GetCustomerPostalAddressesAsync(string currAccCode);
    Task<FinancialStatusDto> GetCustomerFinancialStatusAsync(string currAccCode);

    // === Ödeme Metodları (Tümü NebimPaymentResponse döndürecek şekilde birleştirildi) ===
    Task<NebimApiResponse<NebimPaymentResponse>> CreateChequeAsync(NebimChequeRequest request);
    Task<NebimApiResponse<NebimPaymentResponse>> CreatePromissoryNoteAsync(NebimPromissoryNoteRequest request);
    Task<NebimApiResponse<NebimPaymentResponse>> CreateCashPaymentAsync(NebimCashPaymentRequest request);
    Task<NebimApiResponse<NebimPaymentResponse>> CreateCreditCardPaymentAsync(NebimCreditCardPaymentRequest request);
    Task<NebimApiResponse<NebimPaymentResponse>> CreateBankTransferAsync(NebimBankTransferRequest request);

    // === Waybill (İrsaliye) Metodu ===
    Task<NebimApiResponse<NebimWaybillResponse>> CreateWaybillAsync(NebimWaybillRequest request);
    Task<NebimApiResponse<NebimWaybillResponse>> CreateWholesaleWaybillAsync(NebimWholesaleWaybillRequest request);
    Task<NebimFetchedWaybillDto?> GetWaybillDetailsFromNebimAsync(string shippingNumber);

    // === Sipariş / Fatura Metodları ===
    Task<NebimOrderResponseDto> CreateOrderInNebimAsync(NebimOrderRequestDto orderRequest);

    // === Sorgu / Prosedür Metodları ===
    Task<NebimProductQueryResponseDto> RunQueryAsync(NebimProductQueryDto queryRequest);
    Task<ProductSearchResponseDto> SearchProductsAsync(ProductSearchFilterDto filter);
    Task<List<ProductAutocompleteDto>> GetProductAutocompleteAsync(string searchTerm, int maxResults = 20);
    Task<NebimGenericResponseDto> RunProcedureAsync(NebimProcedureRequestDto procRequest);

    Task<NebimApiResponse<NebimPaymentResponse>> CreateChequeTransactionAsync(NebimChequeTransactionRequest request);

    Task<List<ProductAutocompleteDto>> GetProductsByContractCriteriaAsync(List<ProductContractCriteriaDto> criteriaList, string searchTerm = "", string warehouseCode = "1-1-1");
    Task<NebimApiResponse<NebimStoreOrderResponse>> CreateStoreOrderAsync(NebimStoreOrderRequest request);

    Task<List<NebimCustomerDto>> SearchNebimCustomersAsync(string searchTerm);
    Task<List<NebimWarehouseDto>> GetCustomerWarehousesAsync(string currAccCode);
    Task<NebimFetchedOrderDto?> GetOrderDetailsFromNebimAsync(string orderNumber);

    // Stok Sorgulama
    Task<NebimStockResult> GetProductStockAsync(string itemCode, string? colorCode = null, string? itemDim1Code = null, string? warehouseCode = null, string? lotCode = null);
    
    // Toplu Veri Çekme (Sync Jobs)
    Task<List<NebimStockDto>> GetBatchStockAsync(string warehouseCode);
    Task<List<NebimBalanceDto>> GetBatchCustomerBalancesAsync();

    // === Test Metodu ===

    Task<string> SendRawJsonToNebimAsync(Dictionary<string, object> payload);

    // === Kontrol Metodları ===
    Task<List<string>> CheckOrderLinesExistInNebimAsync(List<string> orderLineIds);

    // === Vergi Dairesi Metodları ===
    Task<List<TaxOfficeDto>> SearchTaxOfficesAsync(string searchTerm);
}