import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/apiClient';
import { quoteApi, CreateQuoteDto, CreateQuoteLineDto, CreatePaymentPlanItemDto } from '../../api/quoteApi';
import { productGroupPriceApi } from '../../api/productGroupPriceApi';
import ProductGroupSelector from '../../components/ProductGroupSelector';
import ModelSelector from '../../components/ModelSelector';
import { useTheme } from '../../contexts/ThemeContext';
import { alpha, createTheme, ThemeProvider } from '@mui/material/styles';
import CustomerSelect, { Customer } from '../../components/CustomerSelect';
import { getTodayLocalDate, toLocalISOString } from '../../utils/dateUtils';
import RevisionDiffPanel from '../../components/RevisionDiffPanel';

// ==================== INTERFACES ====================

interface QuoteLine {
  id: string;
  lineNumber: number;
  productGroupCode: string;
  productGroupDescription: string;
  modelCode: string;
  modelDescription: string;
  qty: number;
  unitPrice: number;
  netPrice: number;
  discountRate: number;
  vatRate: number;
  currencyCode: string;
  exchangeRate: number;
  lineAmount: number;
  netAmount: number;
  vatAmount: number;
  totalAmount: number;
  totalAmountInTRY: number;
}

interface PaymentPlanItem {
  id?: string;
  installmentNumber: number;
  dueDate: string;
  amount: number;
  notes?: string;
  currencyCode: string;
  exchangeRate: number;
  amountInTRY: number;
}

const VAT_RATE = 10;

const QuoteCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const { theme } = useTheme();

  // ==================== STATE ====================

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [quoteDate, setQuoteDate] = useState(getTodayLocalDate());
  const [validUntil, setValidUntil] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');

  // Notlar bölümünü açıp kapatmak için state
  const [showNotes, setShowNotes] = useState(false);

  const [quoteLines, setQuoteLines] = useState<QuoteLine[]>([]);

  // Yeni satır state'leri (Başlangıç değerleri boş string yapıldı)
  const [newLineProductGroupCode, setNewLineProductGroupCode] = useState('');
  const [newLineProductGroupDesc, setNewLineProductGroupDesc] = useState('');
  const [newLineModelCode, setNewLineModelCode] = useState('');
  const [newLineModelDesc, setNewLineModelDesc] = useState('');

  // Değişiklik: Sayı yerine string | number yapıldı ki boş kalabilsin
  const [newLineQty, setNewLineQty] = useState<string | number>('');
  const [newLineUnitPrice, setNewLineUnitPrice] = useState<string | number>('');
  const [newLineNetPrice, setNewLineNetPrice] = useState<string | number>('');

  const [newLineCurrencyCode, setNewLineCurrencyCode] = useState('TRY');
  const [newLineExchangeRate, setNewLineExchangeRate] = useState<number>(1);

  // Ödeme Planı State'leri
  const [paymentInstallmentCount, setPaymentInstallmentCount] = useState<number>(1);
  const [paymentFirstDate, setPaymentFirstDate] = useState(getTodayLocalDate());
  const [paymentDayOfMonth, setPaymentDayOfMonth] = useState<number>(new Date().getDate());
  const [paymentMethod, setPaymentMethod] = useState('Çek');
  const [generatedPaymentPlan, setGeneratedPaymentPlan] = useState<PaymentPlanItem[]>([]);

  // ✅ BAKIYE KONTROL MODELI: "DENETÇİ" STATE'LERİ
  const [paymentPlanTotal, setPaymentPlanTotal] = useState(0);
  const [paymentPlanBalance, setPaymentPlanBalance] = useState(0);

  // Toplamlar
  const [grossAmount, setGrossAmount] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [netAmount, setNetAmount] = useState(0);
  const [vatAmount, setVatAmount] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0); // Bu bizim "HEDEF" tutarımız

  // Bakım Ücreti
  const [softwareVersionCode, setSoftwareVersionCode] = useState('');
  const [campaignDiscountAmount, setCampaignDiscountAmount] = useState<string | number>('');

  const [loading, setLoading] = useState(false);
  const [loadingQuote, setLoadingQuote] = useState(isEditMode);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [revisionNote, setRevisionNote] = useState<string | null>(null);


  const quoteDateRef = useRef<HTMLInputElement>(null);
  const validUntilRef = useRef<HTMLInputElement>(null);

  // ==================== HELPER FUNCTIONS ====================
  const formatDateForInput = (dateString: string | null | Date): string => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatDateForAPI = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    return `${dateString}T12:00:00.000Z`;
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(price);
  };

  // ==================== QUOTE LOADING (EDIT MODE) ====================
  const loadQuoteForEdit = async (quoteId: string) => {
    setLoadingQuote(true);
    try {
      const quote = await quoteApi.getById(quoteId);

      setSelectedCustomer({
        id: quote.customerId || '',
        currAccCode: quote.customerCode,
        currAccDescription: quote.customerName,
        customerType: 0,
        creditLimit: 0,
      });

      setQuoteDate(formatDateForInput(quote.quoteDate));
      setValidUntil(quote.validUntil ? formatDateForInput(quote.validUntil) : '');
      setDescription(quote.description || '');
      setNotes(quote.notes || '');
      setRevisionNote(quote.revisionNote || null);
      setSoftwareVersionCode(quote.softwareVersionCode || '');
      setCampaignDiscountAmount(quote.campaignDiscountAmount || '');

      const lines: QuoteLine[] = quote.quoteLines
        .slice()
        .sort((a, b) => a.lineNumber - b.lineNumber)
        .map((line) => {
          const lineVatRate = line.vatRate ?? VAT_RATE;
          const lineNetAmount = line.netAmount ?? (line.qty * (line.netPrice ?? line.unitPrice));
          const lineVatAmount = line.vatAmount ?? lineNetAmount * (lineVatRate / 100);
          const totalAmount = line.totalAmount ?? lineNetAmount + lineVatAmount;
          const exchangeRate = line.exchangeRate ?? 1;
          const totalAmountInTRY = line.totalAmountInTRY ?? totalAmount * exchangeRate;

          return {
            id: line.id,
            lineNumber: line.lineNumber,
            productGroupCode: line.productGroupCode || '',
            productGroupDescription: line.productGroupDescription || '',
            modelCode: line.modelCode || '',
            modelDescription: line.modelDescription || '',
            qty: line.qty,
            unitPrice: line.unitPrice,
            netPrice: line.netPrice ?? line.unitPrice,
            discountRate: line.discountRate ?? 0,
            vatRate: lineVatRate,
            currencyCode: line.currencyCode || 'TRY',
            exchangeRate: exchangeRate,
            lineAmount: line.lineAmount ?? (line.qty * line.unitPrice),
            netAmount: lineNetAmount,
            vatAmount: lineVatAmount,
            totalAmount: totalAmount,
            totalAmountInTRY: totalAmountInTRY
          };
        });
      setQuoteLines(lines);
      calculateTotals(lines);

      if (quote.paymentPlan && quote.paymentPlan.length > 0) {
        const loadedPlan: PaymentPlanItem[] = quote.paymentPlan
          .slice()
          .sort((a, b) => a.installmentNumber - b.installmentNumber)
          .map(item => {
            const currencyCode = item.currencyCode || 'TRY';
            const exchangeRate = (currencyCode === 'TRY') ? 1 : (item.exchangeRate || 1);
            const amountInTRY = item.amountInTRY ?? (item.amount * exchangeRate);

            return {
              id: item.id?.toString(),
              installmentNumber: item.installmentNumber,
              dueDate: formatDateForInput(item.dueDate),
              amount: item.amount,
              currencyCode: currencyCode,
              exchangeRate: exchangeRate,
              amountInTRY: amountInTRY
            };
          });
        setGeneratedPaymentPlan(loadedPlan);
        setPaymentInstallmentCount(loadedPlan.length);
        setPaymentFirstDate(loadedPlan[0].dueDate);
        setPaymentDayOfMonth(new Date(loadedPlan[0].dueDate).getUTCDate());
        setPaymentMethod(quote.paymentPlan[0].paymentMethod || 'Çek');
      }

    } catch (err: any) {
      console.error('❌ Quote load error:', err);
      setError('Teklif yüklenemedi: ' + (err.response?.data?.message || err.message));
    } finally {
      setLoadingQuote(false);
    }
  };

  useEffect(() => {
    if (isEditMode && id) {
      loadQuoteForEdit(id);
    }
  }, [id, isEditMode]);

  // ==================== CUSTOMER SEARCH ====================




  useEffect(() => {
    if (newLineCurrencyCode === 'TRY') {
      setNewLineExchangeRate(1);
    }
  }, [newLineCurrencyCode]);

  useEffect(() => {
    if (paymentFirstDate) {
      const day = new Date(paymentFirstDate + 'T12:00:00Z').getUTCDate();
      setPaymentDayOfMonth(day);
    }
  }, [paymentFirstDate]);

  // ✅ BAKIYE KONTROL MODELI: "DENETÇİ"
  useEffect(() => {
    const planTotalInTRY = generatedPaymentPlan.reduce((sum, item) => sum + (item.amountInTRY || 0), 0);
    setPaymentPlanTotal(planTotalInTRY);

    const balance = parseFloat((totalAmount - planTotalInTRY).toFixed(2));
    setPaymentPlanBalance(balance);

  }, [totalAmount, generatedPaymentPlan]);

  // Yeni Özellik: Ürün Grubu Seçildiğinde Fiyat Getir
  useEffect(() => {
    if (newLineProductGroupCode) {
      const fetchPrice = async () => {
        try {
          // Model seçimi fiyatı etkilemez, sadece Grup bazlı
          const priceDto = await productGroupPriceApi.getByCode(newLineProductGroupCode);
          if (priceDto) {
            setNewLineUnitPrice(priceDto.price);
            // Kullanıcı isteği: Sadece birim fiyat listeden gelsin.
            // Diğer alanları (Net Fiyat, Para Birimi) manuel bırakıyoruz veya kullanıcının seçimine dokunmuyoruz.

            // setNewLineNetPrice(priceDto.price); 
            setNewLineCurrencyCode(priceDto.currencyCode || 'TRY');
            if (priceDto.currencyCode === 'TRY') {
              setNewLineExchangeRate(1);
            }
          }
        } catch (error) {
          console.log("Fiyat bulunamadı, manuel giriş bekleniyor.", error);
          // Fiyat bulunamazsa sıfırlamıyoruz, kullanıcının girmesine izin veriyoruz.
        }
      };
      fetchPrice();
    }
  }, [newLineProductGroupCode]);

  // ==================== LINE ACTIONS ====================
  const selectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);

  };

  const addLine = () => {
    // String inputları sayıya çeviriyoruz
    const qtyVal = Number(newLineQty);
    const unitPriceVal = Number(newLineUnitPrice);
    const netPriceVal = Number(newLineNetPrice);

    if (!newLineProductGroupCode) {
      setError('Ürün ana grubu seçiniz');
      setTimeout(() => setError(null), 3000);
      return;
    }
    if (!newLineModelCode) {
      setError('Model seçiniz');
      setTimeout(() => setError(null), 3000);
      return;
    }
    if (qtyVal <= 0) {
      setError('Miktar 0\'dan büyük olmalı');
      setTimeout(() => setError(null), 3000);
      return;
    }
    // Fiyat 0 olabilir mi? Genelde evet, ama boş olmamalı
    if (newLineUnitPrice === '' || unitPriceVal < 0) {
      setError('Geçerli bir Birim Fiyat giriniz');
      setTimeout(() => setError(null), 3000);
      return;
    }
    if (netPriceVal > unitPriceVal) {
      setError('Net Fiyat, Birim Fiyattan büyük olamaz');
      setTimeout(() => setError(null), 3000);
      return;
    }
    if (newLineCurrencyCode !== 'TRY' && newLineExchangeRate <= 0) {
      setError('Döviz kuru 0\'dan büyük olmalı');
      setTimeout(() => setError(null), 3000);
      return;
    }

    const vatRate = VAT_RATE;
    const lineAmount = qtyVal * unitPriceVal;
    const lineNetAmount = qtyVal * netPriceVal;
    const lineVatAmount = lineNetAmount * (vatRate / 100);
    const totalAmount = lineNetAmount + lineVatAmount;
    const exchangeRate = newLineCurrencyCode === 'TRY' ? 1 : newLineExchangeRate;
    const totalAmountInTRY = totalAmount * exchangeRate;

    const discountRate = (unitPriceVal > 0 && netPriceVal < unitPriceVal)
      ? ((unitPriceVal - netPriceVal) / unitPriceVal) * 100
      : 0;

    const newLine: QuoteLine = {
      id: Math.random().toString(36).substr(2, 9),
      lineNumber: quoteLines.length + 1,
      productGroupCode: newLineProductGroupCode,
      productGroupDescription: newLineProductGroupDesc,
      modelCode: newLineModelCode,
      modelDescription: newLineModelDesc,
      qty: qtyVal,
      unitPrice: unitPriceVal,
      netPrice: netPriceVal,
      discountRate: discountRate,
      vatRate: vatRate,
      currencyCode: newLineCurrencyCode,
      exchangeRate: exchangeRate,
      lineAmount: lineAmount,
      netAmount: lineNetAmount,
      vatAmount: lineVatAmount,
      totalAmount: totalAmount,
      totalAmountInTRY: totalAmountInTRY
    };

    const updated = [...quoteLines, newLine];
    setQuoteLines(updated);
    calculateTotals(updated);
    setGeneratedPaymentPlan([]);

    // Reset form - Inputları boş string yapıyoruz
    setNewLineProductGroupCode('');
    setNewLineProductGroupDesc('');
    setNewLineModelCode('');
    setNewLineModelDesc('');
    setNewLineQty('');
    setNewLineUnitPrice('');
    setNewLineNetPrice('');
    setNewLineCurrencyCode('TRY');
    setNewLineExchangeRate(1);
  };

  const removeLine = (id: string) => {
    const updated = quoteLines.filter(l => l.id !== id);
    const renumbered = updated.map((line, index) => ({
      ...line,
      lineNumber: index + 1
    }));
    setQuoteLines(renumbered);
    calculateTotals(renumbered);
    setGeneratedPaymentPlan([]);
  };

  const updateLine = (id: string, field: keyof QuoteLine, value: any) => {
    const vatRate = VAT_RATE;

    const updated = quoteLines.map(line => {
      if (line.id === id) {
        const updatedLine = { ...line, [field]: value };

        updatedLine.qty = parseFloat(updatedLine.qty.toString()) || 0;
        updatedLine.unitPrice = parseFloat(updatedLine.unitPrice.toString()) || 0;
        updatedLine.netPrice = parseFloat(updatedLine.netPrice.toString()) || 0;
        updatedLine.exchangeRate = parseFloat(updatedLine.exchangeRate.toString()) || 1;

        const lineAmount = updatedLine.qty * updatedLine.unitPrice;
        const lineNetAmount = updatedLine.qty * updatedLine.netPrice;
        const lineVatAmount = lineNetAmount * (vatRate / 100);
        const totalAmount = lineNetAmount + lineVatAmount;
        const exchangeRate = updatedLine.currencyCode === 'TRY' ? 1 : updatedLine.exchangeRate;
        const totalAmountInTRY = totalAmount * exchangeRate;

        const discountRate = (updatedLine.unitPrice > 0 && updatedLine.netPrice < updatedLine.unitPrice)
          ? ((updatedLine.unitPrice - updatedLine.netPrice) / updatedLine.unitPrice) * 100
          : 0;

        return {
          ...updatedLine,
          vatRate,
          exchangeRate,
          discountRate,
          lineAmount,
          netAmount: lineNetAmount,
          vatAmount: lineVatAmount,
          totalAmount: totalAmount,
          totalAmountInTRY: totalAmountInTRY
        };
      }
      return line;
    });

    setQuoteLines(updated);
    calculateTotals(updated);
    setGeneratedPaymentPlan([]);
  };

  const calculateTotals = (lines: QuoteLine[]) => {
    const gross = lines.reduce((sum, l) => sum + (l.lineAmount * (l.currencyCode === 'TRY' ? 1 : l.exchangeRate)), 0);
    const net = lines.reduce((sum, l) => sum + (l.netAmount * (l.currencyCode === 'TRY' ? 1 : l.exchangeRate)), 0);
    const discount = gross - net;
    const vat = lines.reduce((sum, l) => sum + (l.vatAmount * (l.currencyCode === 'TRY' ? 1 : l.exchangeRate)), 0);
    const total = net + vat;

    setGrossAmount(gross);
    setDiscountAmount(discount);
    setNetAmount(net);
    setVatAmount(vat);
    setTotalAmount(total);
  };

  const MAINTENANCE_RATES: Record<string, number> = {
    Baslangic: 0.50,
    Standart: 0.35,
    Ileri: 0.24,
    Kurumsal: 0.24,
  };

  const monthlyMaintenanceFee = useMemo(() => {
    const rate = MAINTENANCE_RATES[softwareVersionCode] ?? 0;
    const campaignDisc = Number(campaignDiscountAmount) || 0;
    const base = Math.max(0, grossAmount - campaignDisc);
    return (base * rate) / 12;
  }, [grossAmount, softwareVersionCode, campaignDiscountAmount]);


  const handleGeneratePaymentPlan = () => {
    if (totalAmount <= 0 || paymentInstallmentCount <= 0) {
      setError("Ödeme planı oluşturmak için toplam tutar ve taksit sayısı 0'dan büyük olmalı.");
      setTimeout(() => setError(null), 3000);
      return;
    }

    const plan: PaymentPlanItem[] = [];
    const baseAmount = Math.floor((totalAmount / paymentInstallmentCount) * 100) / 100;
    let remainder = parseFloat((totalAmount - (baseAmount * paymentInstallmentCount)).toFixed(2));

    const firstDate = new Date(paymentFirstDate + 'T12:00:00Z');
    const startYear = firstDate.getUTCFullYear();
    const startMonth = firstDate.getUTCMonth();
    const targetDay = paymentDayOfMonth;

    for (let i = 0; i < paymentInstallmentCount; i++) {
      const amount = (i === paymentInstallmentCount - 1)
        ? baseAmount + remainder
        : baseAmount;

      const currentMonth = startMonth + i;
      const targetYear = startYear + Math.floor(currentMonth / 12);
      const finalMonth = currentMonth % 12;

      const daysInMonth = new Date(Date.UTC(targetYear, finalMonth + 1, 0)).getUTCDate();
      const paymentDay = Math.min(targetDay, daysInMonth);

      const dueDate = new Date(Date.UTC(targetYear, finalMonth, paymentDay));

      plan.push({
        installmentNumber: i + 1,
        dueDate: formatDateForInput(dueDate),
        amount: parseFloat(amount.toFixed(2)),
        currencyCode: 'TRY',
        exchangeRate: 1,
        amountInTRY: parseFloat(amount.toFixed(2)),
      });
    }
    setGeneratedPaymentPlan(plan);
  };

  const handlePaymentPlanLineChange = (
    installmentNumber: number,
    field: keyof PaymentPlanItem,
    value: any
  ) => {

    const updatedPlan = generatedPaymentPlan.map(item => {
      if (item.installmentNumber === installmentNumber) {
        let updatedItem = { ...item, [field]: value };

        if (field === 'currencyCode') {
          if (value === 'TRY') {
            updatedItem.exchangeRate = 1;
          }
        }

        const amount = parseFloat(updatedItem.amount.toString()) || 0;
        let exchangeRate = parseFloat(updatedItem.exchangeRate.toString()) || 1;

        if (updatedItem.currencyCode === 'TRY') {
          exchangeRate = 1;
        }

        const amountInTRY = amount * exchangeRate;

        return {
          ...updatedItem,
          exchangeRate,
          amountInTRY
        };
      }
      return item;
    });

    setGeneratedPaymentPlan(updatedPlan);
  };

  const handleSubmit = async () => {
    if (!selectedCustomer || (!selectedCustomer.currAccCode && !selectedCustomer.prospectCode && !selectedCustomer.id)) {
      setError('Lütfen müşteri seçin');
      return;
    }
    if (quoteLines.length === 0) {
      setError('En az 1 ürün ekleyin');
      return;
    }

    const paymentPlanItemsDto: CreatePaymentPlanItemDto[] | undefined = generatedPaymentPlan.length > 0 ?
      generatedPaymentPlan.map(item => ({
        installmentNumber: item.installmentNumber,
        dueDate: formatDateForAPI(item.dueDate),
        amount: item.amount,
        paymentMethod: paymentMethod,
        notes: item.notes || notes,
        currencyCode: item.currencyCode,
        exchangeRate: item.exchangeRate,
        amountInTRY: item.amountInTRY,
      }))
      : undefined;

    setLoading(true);
    setError(null);

    const getDateWithCurrentTime = (dateStr: string) => {
      if (!dateStr) return undefined;
      const [year, month, day] = dateStr.split('-').map(Number);
      const date = new Date(year, month - 1, day);
      const now = new Date();
      date.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
      return toLocalISOString(date);
    };

    try {
      const firstLine = quoteLines[0];

      const quoteData: CreateQuoteDto = {
        customerCode: selectedCustomer.currAccCode || selectedCustomer.prospectCode || selectedCustomer.id || "POTENTIAL",
        customerName: selectedCustomer.currAccDescription,
        productGroupCode: firstLine.productGroupCode,
        productGroupDescription: firstLine.productGroupDescription,
        modelCode: firstLine.modelCode,
        modelDescription: firstLine.modelDescription,
        quoteDate: getDateWithCurrentTime(quoteDate) || toLocalISOString(new Date()),
        validUntil: validUntil ? getDateWithCurrentTime(validUntil) : undefined,
        discountRate: 0,
        isDiscountPercentage: true,
        description: description || undefined,
        notes: notes || undefined,
        quoteLines: quoteLines.map(line => ({
          productGroupCode: line.productGroupCode,
          productGroupDescription: line.productGroupDescription,
          modelCode: line.modelCode,
          modelDescription: line.modelDescription,
          qty: line.qty,
          unitPrice: line.unitPrice,
          netPrice: line.netPrice,
          vatRate: line.vatRate,
          currencyCode: line.currencyCode,
          exchangeRate: line.currencyCode === 'TRY' ? undefined : line.exchangeRate,
        })),
        paymentPlanItems: paymentPlanItemsDto,
        softwareVersionCode: softwareVersionCode || undefined,
        campaignDiscountAmount: Number(campaignDiscountAmount) || 0,
      };

      if (isEditMode && id) {
        await quoteApi.update(id, { id, ...quoteData, paymentPlanItems: paymentPlanItemsDto });
      } else {
        await quoteApi.create(quoteData);
      }

      setSuccess(true);
      setTimeout(() => navigate('/quotes'), 2000);

    } catch (err: any) {
      console.error('❌ Quote save error:', err.response?.data);
      const errorMsg = err.response?.data?.errors
        ? Object.values(err.response.data.errors).flat().join(', ')
        : err.response?.data?.message || err.response?.data?.title || 'Teklif kaydedilemedi';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const isPaymentPlanBalanced = generatedPaymentPlan.length === 0 ||
    (generatedPaymentPlan.length > 0 && paymentPlanBalance === 0);

  const canSubmit = Boolean(
    selectedCustomer &&
    selectedCustomer.currAccCode &&
    quoteLines.length > 0 &&
    !loading &&
    !loadingQuote &&
    isPaymentPlanBalanced
  );


  // ==================== STYLES ====================
  const styles = useMemo(() => ({
    page: {
      maxWidth: '1400px',
      margin: '0 auto',
      padding: '16px', // Mobilde kenar boşluğu azaltıldı
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      backgroundColor: theme.palette.background.paper,
      color: theme.palette.text.primary,
      minHeight: '100vh',
      boxSizing: 'border-box'
    } as React.CSSProperties,

    header: {
      marginBottom: '24px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap', // Mobil için eklendi
      gap: '12px',      // Mobil için eklendi
      paddingBottom: '16px',
      borderBottom: '2px solid #dee2e6'
    } as React.CSSProperties,

    title: {
      fontSize: '24px', // Mobil için biraz küçültüldü
      fontWeight: '700',
      color: theme.palette.text.primary,
      margin: 0
    } as React.CSSProperties,

    card: {
      backgroundColor: theme.palette.background.paper,
      border: '1px solid #e9ecef',
      borderRadius: '12px',
      padding: '20px', // Padding biraz azaltıldı
      marginBottom: '20px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
    } as React.CSSProperties,

    sectionTitle: {
      fontSize: '18px',
      fontWeight: '600',
      marginBottom: '20px',
      color: theme.palette.text.primary,
      borderBottom: '2px solid #0d6efd',
      paddingBottom: '10px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      cursor: 'pointer' // Tıklanabilir olduğunu göstermek için
    } as React.CSSProperties,

    label: {
      display: 'block',
      fontSize: '14px',
      fontWeight: '500',
      marginBottom: '8px',
      color: theme.palette.text.secondary
    } as React.CSSProperties,

    input: {
      width: '100%',
      padding: '12px 14px',
      fontSize: '15px',
      border: `2px solid ${theme.palette.mode === 'dark' ? '#424242' : '#e5e7eb'}`,
      borderRadius: '8px',
      backgroundColor: theme.palette.background.paper,
      color: theme.palette.text.primary,
      outline: 'none',
      boxSizing: 'border-box',
      transition: 'all 0.2s ease',
      colorScheme: theme.palette.mode
    } as React.CSSProperties,

    dateInput: {
      width: '100%',
      padding: '12px 14px',
      fontSize: '15px',
      borderWidth: '2px',
      borderStyle: 'solid',
      borderColor: '#e5e7eb',
      borderRadius: '8px',
      backgroundColor: theme.palette.background.paper,
      color: theme.palette.text.primary,
      outline: 'none',
      boxSizing: 'border-box',
      transition: 'all 0.2s ease',
      paddingRight: '44px',
      cursor: 'pointer'
    } as React.CSSProperties,

    dateWrapper: {
      position: 'relative',
      width: '100%'
    } as React.CSSProperties,

    dateIcon: {
      position: 'absolute',
      right: '14px',
      top: '50%',
      transform: 'translateY(-50%)',
      pointerEvents: 'none',
      fontSize: '20px',
      userSelect: 'none'
    } as React.CSSProperties,

    inputFocused: {
      borderColor: '#0d6efd',
      boxShadow: '0 0 0 4px rgba(13, 110, 253, 0.1)'
    } as React.CSSProperties,

    select: {
      width: '100%',
      padding: '12px 14px',
      fontSize: '15px',
      border: `2px solid ${theme.palette.mode === 'dark' ? '#424242' : '#e5e7eb'}`,
      borderRadius: '8px',
      backgroundColor: theme.palette.background.paper,
      color: theme.palette.text.primary,
      boxSizing: 'border-box',
      cursor: 'pointer'
    } as React.CSSProperties,

    btn: {
      padding: '12px 24px',
      border: 'none',
      borderRadius: '8px',
      fontSize: '15px',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      whiteSpace: 'nowrap' // Buton metni kırılmasın
    } as React.CSSProperties,

    dropdown: {
      position: 'absolute',
      top: '100%',
      left: 0,
      right: 0,
      marginTop: '8px',
      backgroundColor: 'white',
      border: '1px solid #e5e7eb',
      borderRadius: '12px',
      boxShadow: '0 10px 40px rgba(0,0,0,0.15)',
      maxHeight: '400px',
      overflowY: 'auto',
      zIndex: 1000
    } as React.CSSProperties,

    dropdownItem: {
      padding: '16px 20px',
      cursor: 'pointer',
      borderBottom: '1px solid #f3f4f6',
      color: theme.palette.text.secondary,
      transition: 'background-color 0.15s ease'
    } as React.CSSProperties,

    table: {
      width: '100%',
      borderCollapse: 'collapse',
      fontSize: '14px',
      tableLayout: 'auto'
    } as React.CSSProperties,

    th: {
      padding: '12px 10px',
      textAlign: 'left',
      borderBottom: '2px solid #dee2e6',
      fontWeight: '600',
      backgroundColor: theme.palette.action.hover,
      color: theme.palette.text.primary,
      whiteSpace: 'nowrap'
    } as React.CSSProperties,

    td: {
      padding: '12px 10px',
      borderBottom: '1px solid #e9ecef',
      color: theme.palette.text.primary,
      verticalAlign: 'middle'
    } as React.CSSProperties,

    tdInput: {
      width: '100%',
      minWidth: '80px',
      padding: '8px',
      fontSize: '14px',
      border: `2px solid ${theme.palette.mode === 'dark' ? '#555' : '#e5e7eb'}`,
      borderRadius: '6px',
      textAlign: 'right',
      fontWeight: '600',
      boxSizing: 'border-box',
      backgroundColor: theme.palette.background.paper,
      color: theme.palette.text.primary,
    } as React.CSSProperties,

    grid2: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', // Mobilde tam satır olsun
      gap: '20px'
    } as React.CSSProperties,

    grid3: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
      gap: '20px'
    } as React.CSSProperties,

    grid4: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
      gap: '12px'
    } as React.CSSProperties,

    grid5: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', // Mobilde daha rahat sığsın
      gap: '12px'
    } as React.CSSProperties,

    totalsContainer: {
      backgroundColor: theme.palette.mode === 'dark' ? '#1e1e1e' : '#f8f9fa',
      padding: '24px',
      borderRadius: '12px',
      marginTop: '20px',
      border: `2px solid ${theme.palette.mode === 'dark' ? '#333' : '#e9ecef'}`
    } as React.CSSProperties,

    totalsRow: {
      display: 'flex',
      justifyContent: 'space-between',
      padding: '12px 0',
      fontSize: '16px',
      borderBottom: '1px solid #dee2e6',
      flexWrap: 'wrap'
    } as React.CSSProperties,

    grandTotalRow: {
      display: 'flex',
      justifyContent: 'space-between',
      paddingTop: '20px',
      marginTop: '12px',
      fontSize: '22px',
      borderTop: '3px solid #0d6efd',
      flexWrap: 'wrap'
    } as React.CSSProperties,

    spinner: {
      width: '20px',
      height: '20px',
      border: '3px solid rgba(13, 110, 253, 0.2)',
      borderTopColor: '#0d6efd',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    } as React.CSSProperties
  }), [theme]);


  if (loadingQuote) {
    return (
      <div style={styles.page}>
        <div style={{ textAlign: 'center', padding: '100px 24px' }}>
          <div style={{ ...styles.spinner, margin: '0 auto' }}></div>
          <p style={{ marginTop: '20px', fontSize: '18px', color: '#6c757d' }}>
            Teklif bilgileri yükleniyor...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page} className="page-container">
      <style>
        {`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          
          .dropdown-item:hover {
            background-color: #f8f9fa;
          }
          
          .table-input:focus {
            border-color: #0d6efd;
            background-color: #fefeff;
            box-shadow: 0 0 0 3px rgba(13, 110, 253, 0.1);
            outline: none;
          }

          input::-webkit-outer-spin-button,
          input::-webkit-inner-spin-button {
            -webkit-appearance: none;
            margin: 0;
          }

          input[type=number] {
            -moz-appearance: textfield;
          }

          /* MOBİL UYUMLULUK İÇİN CSS */
          @media (max-width: 768px) {
            .page-container {
              padding: 10px !important;
            }
            h1 {
              font-size: 20px !important;
            }
            .responsive-btn {
              width: 100%;
              margin-top: 10px;
            }
          }
        `}
      </style>

      {/* REVİZE ÖZET PANELİ — sadece edit modunda ve revizyon notu varsa */}
      {isEditMode && id && revisionNote && (
        <RevisionDiffPanel quoteId={id} />
      )}

      {/* HEADER */}
      <div style={styles.header}>
        <h1 style={styles.title}>
          {isEditMode ? '📝 Teklif Düzenle' : '➕ Yeni Teklif Oluştur'}
        </h1>
        <button
          onClick={() => navigate('/quotes')}
          style={{ ...styles.btn, backgroundColor: '#6c757d', color: 'white' }}
          className="responsive-btn"
        >
          ← Teklif Listesi
        </button>
      </div>

      {/* REVİZE NOTU BANNER'I */}
      {isEditMode && revisionNote && (
        <div style={{
          padding: '20px 24px',
          background: 'linear-gradient(135deg, #fff3e0 0%, #ffe0b2 100%)',
          borderRadius: '12px',
          marginBottom: '20px',
          border: '2px solid #ff9800',
          boxShadow: '0 4px 12px rgba(255, 152, 0, 0.15)',
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '6px',
            height: '100%',
            backgroundColor: '#ff9800',
            borderRadius: '12px 0 0 12px',
          }} />
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', paddingLeft: '10px' }}>
            <span style={{ fontSize: '28px', flexShrink: 0, lineHeight: 1 }}>📋</span>
            <div style={{ flex: 1 }}>
              <div style={{
                fontSize: '16px',
                fontWeight: '700',
                color: '#e65100',
                marginBottom: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}>
                ⚠️ Düzeltme İstendi
              </div>
              <div style={{
                fontSize: '15px',
                fontWeight: '500',
                color: '#bf360c',
                lineHeight: '1.6',
                padding: '12px 16px',
                backgroundColor: 'rgba(255, 255, 255, 0.7)',
                borderRadius: '8px',
                border: '1px solid rgba(255, 152, 0, 0.3)',
                whiteSpace: 'pre-wrap',
              }}>
                {revisionNote}
              </div>
              <div style={{
                marginTop: '10px',
                fontSize: '13px',
                color: '#9e6b00',
                fontStyle: 'italic',
              }}>
                Lütfen yukarıdaki düzeltme notuna göre teklifi güncelleyip tekrar onaya sunun.
              </div>
            </div>
          </div>
        </div>
      )}
      {error && (
        <div style={{
          padding: '16px 20px',
          backgroundColor: '#f8d7da',
          color: '#721c24',
          borderRadius: '8px',
          marginBottom: '20px',
          border: '2px solid #f5c6cb',
          fontSize: '15px',
          fontWeight: '500'
        }}>
          ❌ {error}
        </div>
      )}

      {success && (
        <div style={{
          padding: '16px 20px',
          backgroundColor: '#d1f2eb',
          color: '#0f5132',
          borderRadius: '8px',
          marginBottom: '20px',
          border: '2px solid #badbcc',
          fontSize: '15px',
          fontWeight: '500'
        }}>
          ✓ Teklif başarıyla {isEditMode ? 'güncellendi' : 'oluşturuldu'}!
        </div>
      )}

      {/* 1. MÜŞTERİ VE TEMEL BİLGİLER */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>1. Teklif Detayları</h3>

        <div style={styles.grid2}>
          {/* SOL TARA: Müşteri Seçimi */}
          <div>

            <CustomerSelect
              onCustomerSelect={(c) => setSelectedCustomer(c)}
              initialCustomer={selectedCustomer}
              key={selectedCustomer?.id || 'new'}
            />
          </div>

          {/* SAĞ TARAF: Vergi Durumu */}
          <div>
            <label style={styles.label}>Vergi Durumu</label>
            <div style={{
              ...styles.input,
              backgroundColor: theme.palette.background.paper,
              color: '#495057',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center'
            }}>
              ✓ KDV Dahil (%{VAT_RATE})
            </div>
          </div>

        </div>

        <div style={{ ...styles.grid2, marginTop: '20px' }}>
          <div>
            <label style={styles.label}>Teklif Tarihi *</label>
            <div style={styles.dateWrapper}>
              <input
                ref={quoteDateRef}
                type="date"
                value={quoteDate}
                onChange={(e) => setQuoteDate(e.target.value)}
                style={styles.dateInput}
                onClick={() => quoteDateRef.current?.showPicker?.()}
              />
              <span style={styles.dateIcon}>📅</span>
            </div>
          </div>

          <div>
            <label style={styles.label}>Geçerlilik Tarihi</label>
            <div style={styles.dateWrapper}>
              <input
                ref={validUntilRef}
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                style={styles.dateInput}
                onClick={() => validUntilRef.current?.showPicker?.()}
              />
              <span style={styles.dateIcon}>📅</span>
            </div>
          </div>
        </div>

        {/* Bakım Ücreti Girdileri */}
        <div style={{ ...styles.grid2, marginTop: '20px' }}>
          <div>
            <label style={styles.label}>Müşteri Sürümü / Paketi</label>
            <select
              value={softwareVersionCode}
              onChange={(e) => setSoftwareVersionCode(e.target.value)}
              style={styles.input}
            >
              <option value="">-- Seçiniz (Bakım ücreti hesabı için) --</option>
              <option value="Baslangic">Başlangıç Sürümü (%50)</option>
              <option value="Standart">Standart Sürüm (%35)</option>
              <option value="Ileri">İleri Sürüm (%24)</option>
              <option value="Kurumsal">Kurumsal Sürüm (%24)</option>
            </select>
          </div>

          <div>
            <label style={styles.label}>İlk Alım Kampanya İndirimi (TRY)</label>
            <input
              type="number"
              value={campaignDiscountAmount}
              onChange={(e) => setCampaignDiscountAmount(e.target.value)}
              onFocus={(e) => e.target.select()}
              style={styles.input}
              min="0"
              placeholder="0.00"
            />
          </div>
        </div>
      </div>

      {/* NOTLAR BÖLÜMÜ BURADAN KALDIRILDI VE AŞAĞI TAŞINDI */}

      {/* 2. ÜRÜN EKLEME (Önceki sıra 3 idi) */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>2. Ürün Ekle</h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', marginBottom: '20px' }}>
          <div>
            <ProductGroupSelector
              value={newLineProductGroupCode}
              onChange={(code, description) => {
                setNewLineProductGroupCode(code);
                setNewLineProductGroupDesc(description);
              }}
              required
            />
          </div>
          <div>
            <ModelSelector
              value={newLineModelCode}
              onChange={(code, description) => {
                setNewLineModelCode(code);
                setNewLineModelDesc(description);
              }}
              required
            />
          </div>
        </div>

        <div style={styles.grid5}>
          <div>
            <label style={styles.label}>Miktar *</label>
            <input
              type="number"
              value={newLineQty}
              // Boş stringe izin veriyoruz
              onChange={(e) => setNewLineQty(e.target.value === '' ? '' : parseFloat(e.target.value))}
              onFocus={(e) => e.target.select()}
              style={styles.input}
              min="0.01"
              step="1"
              placeholder="" // Placeholder boş
            />
          </div>

          <div>
            <label style={styles.label}>Birim Fiyat (Liste) *</label>
            <input
              type="number"
              value={newLineUnitPrice}
              // Boş stringe izin veriyoruz
              onChange={(e) => setNewLineUnitPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
              onFocus={(e) => e.target.select()}
              style={styles.input}
              min="0"
              step="0.01"
              placeholder="" // Placeholder boş
            />
          </div>

          <div>
            <label style={styles.label}>Net Fiyat (İskontolu) *</label>
            <input
              type="number"
              value={newLineNetPrice}
              // Boş stringe izin veriyoruz
              onChange={(e) => setNewLineNetPrice(e.target.value === '' ? '' : parseFloat(e.target.value))}
              onFocus={(e) => e.target.select()}
              style={styles.input}
              min="0"
              step="0.01"
              placeholder="" // Placeholder boş
            />
          </div>

          <div>
            <label style={styles.label}>Para Birimi *</label>
            <select
              value={newLineCurrencyCode}
              onChange={(e) => setNewLineCurrencyCode(e.target.value)}
              style={styles.select}
            >
              <option value="TRY">🇹🇷 Türk Lirası (TRY)</option>
              <option value="EUR">🇪🇺 Euro (EUR)</option>
              <option value="USD">🇺🇸 Dolar (USD)</option>
            </select>
          </div>

          {newLineCurrencyCode !== 'TRY' && (
            <div>
              <label style={styles.label}>Döviz Kuru (TRY) *</label>
              <input
                type="number"
                value={newLineExchangeRate}
                onChange={(e) => setNewLineExchangeRate(parseFloat(e.target.value) || 0)}
                onFocus={(e) => e.target.select()}
                style={{ ...styles.input, borderColor: '#0d6efd', borderWidth: '2px' }}
                min="0.0001"
                step="0.0001"
              />
            </div>
          )}
        </div>

        <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={addLine}
            style={{ ...styles.btn, backgroundColor: '#198754', color: 'white' }}
            className="responsive-btn"
          >
            ➕ Satır Ekle
          </button>
        </div>
      </div>

      {/* 3. ÜRÜN LİSTESİ */}
      {
        quoteLines.length > 0 && (
          <div style={styles.card}>
            <h3 style={styles.sectionTitle}>
              📋 Teklif Satırları ({quoteLines.length})
            </h3>

            <div style={{ overflowX: 'auto' }}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>#</th>
                    <th style={styles.th}>Ürün Grubu</th>
                    <th style={styles.th}>Model</th>
                    <th style={styles.th} align="right">Miktar</th>
                    <th style={styles.th} align="right">Birim Fiyat</th>
                    <th style={styles.th} align="right">Net Fiyat</th>
                    <th style={styles.th} align="right">İsk %</th>
                    <th style={styles.th}>Döviz Kuru</th>
                    <th style={styles.th} align="right">Kur</th>
                    <th style={styles.th} align="right">KDV %</th>
                    <th style={styles.th} align="right">Toplam Tutar</th>
                    <th style={styles.th}></th>
                  </tr>
                </thead>
                <tbody>
                  {quoteLines.map(line => (
                    <tr key={line.id}>
                      <td style={styles.td}>{line.lineNumber}</td>
                      <td style={styles.td}>{line.productGroupDescription || '-'}</td>
                      <td style={styles.td}>{line.modelDescription || '-'}</td>

                      <td style={styles.td} align="right">
                        <input
                          type="number"
                          value={line.qty}
                          onChange={(e) => updateLine(line.id, 'qty', e.target.value)}
                          onFocus={(e) => e.target.select()}
                          style={styles.tdInput}
                          className="table-input"
                          min="0.01" step="1"
                        />
                      </td>
                      <td style={styles.td} align="right">
                        <input
                          type="number"
                          value={line.unitPrice}
                          onChange={(e) => updateLine(line.id, 'unitPrice', e.target.value)}
                          onFocus={(e) => e.target.select()}
                          style={{ ...styles.tdInput, minWidth: '100px' }}
                          className="table-input"
                          step="0.01"
                        />
                      </td>
                      <td style={styles.td} align="right">
                        <input
                          type="number"
                          value={line.netPrice}
                          onChange={(e) => updateLine(line.id, 'netPrice', e.target.value)}
                          onFocus={(e) => e.target.select()}
                          style={{ ...styles.tdInput, minWidth: '100px', borderColor: '#198754' }}
                          className="table-input"
                          step="0.01"
                        />
                      </td>
                      <td style={styles.td} align="right">
                        <div style={{
                          padding: '4px 8px',
                          backgroundColor: '#fff3cd',
                          borderRadius: '6px',
                          color: '#856404',
                          fontWeight: '700',
                          fontSize: '13px'
                        }}>
                          {formatPrice(line.discountRate)}%
                        </div>
                      </td>
                      <td style={styles.td}>
                        <select
                          value={line.currencyCode}
                          onChange={(e) => updateLine(line.id, 'currencyCode', e.target.value)}
                          style={{ ...styles.tdInput, width: '90px', minWidth: '90px', textAlign: 'left', padding: '8px 4px' }}
                          className="table-input"
                        >
                          <option value="TRY">TRY</option>
                          <option value="EUR">EUR</option>
                          <option value="USD">USD</option>
                        </select>
                      </td>
                      <td style={styles.td} align="right">
                        {line.currencyCode !== 'TRY' ? (
                          <input
                            type="number"
                            value={line.exchangeRate}
                            onChange={(e) => updateLine(line.id, 'exchangeRate', e.target.value)}
                            onFocus={(e) => e.target.select()}
                            style={{ ...styles.tdInput, minWidth: '90px' }}
                            className="table-input"
                            step="0.0001"
                          />
                        ) : (
                          <span style={{ color: '#6c757d', fontSize: '13px' }}>1.00</span>
                        )}
                      </td>
                      <td style={styles.td} align="right">
                        <div style={{ ...styles.tdInput, border: 'none', backgroundColor: '#e7f3ff', color: '#0d6efd', fontWeight: '700', padding: '8px 0' }}>
                          {line.vatRate}%
                        </div>
                      </td>
                      <td style={{ ...styles.td, fontWeight: '700', color: '#198754', fontSize: '16px', minWidth: '150px' }} align="right">
                        {formatPrice(line.totalAmount)} {line.currencyCode}
                      </td>
                      <td style={styles.td}>
                        <button
                          onClick={() => removeLine(line.id)}
                          style={{ ...styles.btn, backgroundColor: '#dc3545', color: 'white', padding: '8px 14px', fontSize: '13px' }}
                        >
                          🗑️ Sil
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* TOTALS */}
            <div style={styles.totalsContainer}>
              <div style={styles.totalsRow}>
                <span style={{ color: theme.palette.text.secondary, fontWeight: '500' }}>Brüt Tutar (TL Karşılığı):</span>
                <span style={{ color: theme.palette.text.primary, fontWeight: '700', fontSize: '17px' }}>
                  {formatPrice(grossAmount)} TRY
                </span>
              </div>
              <div style={styles.totalsRow}>
                <span style={{ color: theme.palette.text.secondary, fontWeight: '500' }}>Toplam İskonto (TL Karşılığı):</span>
                <span style={{ color: theme.palette.text.primary, fontWeight: '700', fontSize: '17px' }}>
                  {formatPrice(discountAmount)} TRY
                </span>
              </div>
              <div style={styles.totalsRow}>
                <span style={{ color: theme.palette.text.secondary, fontWeight: '500' }}>Ara Toplam (TL Karşılığı):</span>
                <span style={{ color: theme.palette.text.primary, fontWeight: '700', fontSize: '17px' }}>
                  {formatPrice(netAmount)} TRY
                </span>
              </div>
              <div style={styles.totalsRow}>
                <span style={{ color: theme.palette.text.secondary, fontWeight: '500' }}>
                  KDV Tutarı ({VAT_RATE}%) (TL Karşılığı):
                </span>
                <span style={{ color: theme.palette.text.primary, fontWeight: '700', fontSize: '17px' }}>
                  {formatPrice(vatAmount)} TRY
                </span>
              </div>
              <div style={styles.grandTotalRow}>
                <span style={{ fontWeight: '700', color: theme.palette.text.primary }}>
                  Genel Toplam (TL Karşılığı):
                </span>
                <span style={{ fontWeight: '800', color: '#0d6efd', fontSize: '24px' }}>
                  {formatPrice(totalAmount)} TRY
                </span>
              </div>

              {/* Aylık Bakım Ücreti - sürüm seçildiyse göster */}
              {monthlyMaintenanceFee > 0 && (
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '12px',
                  padding: '12px 16px',
                  backgroundColor: theme.palette.mode === 'dark' ? '#1a3a2a' : '#e8f5e9',
                  border: `2px solid ${theme.palette.mode === 'dark' ? '#2e7d52' : '#4caf50'}`,
                  borderRadius: '8px',
                }}>
                  <div>
                    <div style={{ fontWeight: '600', color: theme.palette.text.primary, fontSize: '15px' }}>
                      Aylık Bakım Ücreti
                    </div>
                    <div style={{ fontSize: '12px', color: theme.palette.text.secondary }}>
                      {Number(campaignDiscountAmount) > 0
                        ? `${formatPrice(grossAmount)} − ${formatPrice(Number(campaignDiscountAmount))} (kampanya) = ${formatPrice(Math.max(0, grossAmount - Number(campaignDiscountAmount)))} TRY baz`
                        : `${formatPrice(grossAmount)} TRY baz`
                      }
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: '800', color: '#2e7d32', fontSize: '22px' }}>
                      {formatPrice(monthlyMaintenanceFee)} TRY/ay
                    </div>
                    <div style={{ fontSize: '12px', color: theme.palette.text.secondary }}>
                      Yıllık: {formatPrice(monthlyMaintenanceFee * 12)} TRY
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      }

      {/* 4. ÖDEME PLANI */}
      {
        totalAmount > 0 && (
          <div style={styles.card}>
            <h3 style={styles.sectionTitle}>4. Ödeme Planı (Opsiyonel)</h3>

            <div style={styles.grid4}>
              <div>
                <label style={styles.label}>Taksit Sayısı</label>
                <input
                  type="number"
                  value={paymentInstallmentCount}
                  onChange={(e) => setPaymentInstallmentCount(parseInt(e.target.value) || 1)}
                  onFocus={(e) => e.target.select()}
                  style={styles.input}
                  min="1"
                  step="1"
                />
              </div>
              <div>
                <label style={styles.label}>İlk Vade Tarihi</label>
                <input
                  type="date"
                  value={paymentFirstDate}
                  onChange={(e) => setPaymentFirstDate(e.target.value)}
                  style={styles.dateInput}
                />
              </div>
              <div>
                <label style={styles.label}>Ödeme Günü (Ayın)</label>
                <input
                  type="number"
                  value={paymentDayOfMonth}
                  onChange={(e) => setPaymentDayOfMonth(parseInt(e.target.value) || 1)}
                  onFocus={(e) => e.target.select()}
                  style={styles.input}
                  min="1" max="31"
                />
              </div>
              <div>
                <label style={styles.label}>Ödeme Metodu</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  style={styles.select}
                >
                  <option value="Çek">Çek</option>
                  <option value="Havale/EFT">Havale/EFT</option>
                  <option value="Kredi Kartı">Kredi Kartı</option>
                  <option value="Nakit">Nakit</option>
                  <option value="Senet">Senet</option>
                  <option value="Diğer">Diğer</option>
                </select>
              </div>
            </div>

            <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center' }}>
              <button
                onClick={handleGeneratePaymentPlan}
                style={{ ...styles.btn, backgroundColor: '#0d6efd', color: 'white', padding: '12px 32px' }}
                className="responsive-btn"
              >
                🔄 Ödeme Planını Otomatik Oluştur / Sıfırla
              </button>
            </div>

            {generatedPaymentPlan.length > 0 && (
              <div style={{ marginTop: '24px', overflowX: 'auto' }}>
                <h4 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '12px', color: '#343a40' }}>
                  Oluşturulan Plan (Tutarları manuel düzenleyebilirsiniz)
                </h4>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>#</th>
                      <th style={styles.th}>Vade Tarihi</th>
                      <th style={{ ...styles.th, textAlign: 'right' }}>Tutar</th>
                      <th style={styles.th}>P.B.</th>
                      <th style={{ ...styles.th, textAlign: 'right' }}>Döviz Kuru</th>
                      <th style={{ ...styles.th, textAlign: 'right' }}>Tutar (TRY)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {generatedPaymentPlan.map(item => (
                      <tr key={item.installmentNumber}>
                        {/* # */}
                        <td style={styles.td}>{item.installmentNumber}</td>

                        {/* Vade Tarihi (Düzenlenebilir) */}
                        <td style={{ ...styles.td, padding: '4px' }}>
                          <input
                            type="date"
                            value={item.dueDate}
                            onChange={(e) => handlePaymentPlanLineChange(item.installmentNumber, 'dueDate', e.target.value)}
                            style={{ ...styles.tdInput, minWidth: '130px', textAlign: 'left' }}
                            className="table-input"
                          />
                        </td>

                        {/* Tutar (Düzenlenebilir) */}
                        <td style={{ ...styles.td, padding: '4px' }}>
                          <input
                            type="number"
                            value={item.amount}
                            onChange={(e) => handlePaymentPlanLineChange(item.installmentNumber, 'amount', e.target.value)}
                            onFocus={(e) => e.target.select()}
                            style={{ ...styles.tdInput, minWidth: '120px', borderColor: '#0d6efd' }}
                            className="table-input"
                            step="0.01"
                          />
                        </td>

                        {/* Para Birimi (Düzenlenebilir) */}
                        <td style={{ ...styles.td, padding: '4px' }}>
                          <select
                            value={item.currencyCode}
                            onChange={(e) => handlePaymentPlanLineChange(item.installmentNumber, 'currencyCode', e.target.value)}
                            style={{ ...styles.tdInput, width: '90px', minWidth: '90px', textAlign: 'left', padding: '8px 4px' }}
                            className="table-input"
                          >
                            <option value="TRY">TRY</option>
                            <option value="EUR">EUR</option>
                            <option value="USD">USD</option>
                          </select>
                        </td>

                        {/* Döviz Kuru (Düzenlenebilir) */}
                        <td style={{ ...styles.td, padding: '4px' }}>
                          {item.currencyCode !== 'TRY' ? (
                            <input
                              type="number"
                              value={item.exchangeRate}
                              onChange={(e) => handlePaymentPlanLineChange(item.installmentNumber, 'exchangeRate', e.target.value)}
                              onFocus={(e) => e.target.select()}
                              style={{ ...styles.tdInput, minWidth: '90px' }}
                              className="table-input"
                              step="0.0001"
                            />
                          ) : (
                            <span style={{ ...styles.tdInput, border: 'none', backgroundColor: 'transparent', color: theme.palette.text.secondary }}>1.00</span>
                          )}
                        </td>

                        {/* Tutar (TRY) (Sadece Gösterim) */}
                        <td style={{ ...styles.td, fontWeight: '700', color: '#198754', fontSize: '15px' }} align="right">
                          {formatPrice(item.amountInTRY)}
                        </td>

                      </tr>
                    ))}
                  </tbody>

                  {/* ✅ BAKIYE KONTROL (DENETÇİ) ARAYÜZÜ */}
                  <tfoot>
                    <tr style={{ backgroundColor: '#f8f9fa' }}>
                      <td colSpan={2} style={{ ...styles.td, fontWeight: '700', textAlign: 'right', padding: '16px' }}>
                        Plan Toplamı:
                      </td>
                      <td style={{ ...styles.td, fontWeight: '700', textAlign: 'right', padding: '16px', fontSize: '16px' }}>
                        {formatPrice(paymentPlanTotal)} TRY
                      </td>
                    </tr>

                    {/* DENETÇİ RAPORU */}
                    <tr style={{
                      backgroundColor: paymentPlanBalance === 0 ? '#d1f2eb' : '#f8d7da',
                      borderTop: '2px solid #6c757d'
                    }}>
                      <td colSpan={2} style={{ ...styles.td, fontWeight: '700', textAlign: 'right', padding: '16px' }}>
                        Teklif Toplamı (Hedef):
                      </td>
                      <td style={{ ...styles.td, fontWeight: '700', textAlign: 'right', padding: '16px', fontSize: '16px' }}>
                        {formatPrice(totalAmount)} TRY
                      </td>
                    </tr>
                    <tr style={{
                      backgroundColor: paymentPlanBalance === 0 ? '#d1f2eb' : '#f8d7da',
                    }}>
                      <td colSpan={2} style={{
                        ...styles.td,
                        fontWeight: '800',
                        textAlign: 'right',
                        padding: '16px',
                        fontSize: '18px',
                        color: paymentPlanBalance === 0 ? '#0f5132' : '#721c24'
                      }}>
                        DAĞITILACAK BAKİYE:
                      </td>
                      <td style={{
                        ...styles.td,
                        fontWeight: '800',
                        textAlign: 'right',
                        padding: '16px',
                        fontSize: '18px',
                        color: paymentPlanBalance === 0 ? '#0f5132' : '#721c24'
                      }}>
                        {formatPrice(paymentPlanBalance)} TRY
                      </td>
                    </tr>
                  </tfoot>

                </table>
              </div>
            )}
          </div>
        )
      }

      {/* 5. NOTLAR (EN AŞAĞIYA TAŞINDI, ACCORDION YAPILDI) */}
      <div style={styles.card}>
        <h3
          style={styles.sectionTitle}
          onClick={() => setShowNotes(!showNotes)}
        >
          <span>5. Notlar & Açıklama</span>
          <span>{showNotes ? '▲' : '▼'}</span>
        </h3>

        {showNotes && (
          <div style={styles.grid2}>
            <div>
              <label style={styles.label}>Açıklama</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={{ ...styles.input, minHeight: '100px', resize: 'vertical', fontFamily: 'inherit' }}
                placeholder="Teklif açıklaması..."
              />
            </div>
            <div>
              <label style={styles.label}>Notlar</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{ ...styles.input, minHeight: '100px', resize: 'vertical', fontFamily: 'inherit' }}
                placeholder="İç notlar..."
              />
            </div>
          </div>
        )}
        {!showNotes && (
          <div style={{ color: '#6c757d', fontSize: '14px', fontStyle: 'italic' }}>
            Not eklemek için başlığa tıklayınız...
          </div>
        )}
      </div>

      {/* 6. KAYDET BUTONU */}
      <div style={{
        marginTop: '30px',
        padding: '24px',
        backgroundColor: theme.palette.background.paper,
        borderTop: `1px solid ${theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.12)' : '#e9ecef'}`,
        border: `1px solid ${theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.12)' : '#e9ecef'}`,
        borderRadius: '12px',
        boxShadow: '0 -4px 12px rgba(0,0,0,0.05)',
        position: 'sticky',
        bottom: 0,
        zIndex: 100
      }}>

        {/* Bakiye Uyarısı (Hata Önleme) */}
        {!isPaymentPlanBalanced && generatedPaymentPlan.length > 0 && (
          <div style={{
            color: '#721c24',
            fontWeight: '600',
            fontSize: '15px',
            marginBottom: '16px',
            textAlign: 'center',
            padding: '10px',
            backgroundColor: '#f8d7da',
            borderRadius: '8px',
            border: '1px solid #f5c6cb'
          }}>
            "Kaydet" butonu devre dışı.
            <br />
            Ödeme planı bakiyesi 0.00 TL değil! (Mevcut Bakiye: {formatPrice(paymentPlanBalance)} TL)
            <br />
            Lütfen kaydetmek için plandaki tutarları teklif toplamına eşitleyin.
          </div>
        )}

        <div style={{ textAlign: 'right' }}>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit || loading}
            style={{
              ...styles.btn,
              backgroundColor: canSubmit ? '#0d6efd' : '#adb5bd',
              color: 'white',
              width: '100%',
              maxWidth: '300px',
              padding: '16px 24px',
              fontSize: '18px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px'
            }}
            className="responsive-btn"
          >
            {loading ? (
              <>
                <div style={styles.spinner}></div>
                <span>Kaydediliyor...</span>
              </>
            ) : (
              isEditMode ? '✓ Teklifi Güncelle' : '✓ Teklifi Kaydet'
            )}
          </button>
        </div>
      </div>

    </div >
  );
};

export default QuoteCreatePage;