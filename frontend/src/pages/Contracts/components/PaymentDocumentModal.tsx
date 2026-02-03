import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Stack,
  Alert,
  CircularProgress,
  Box,
  Typography,
  Divider,
  Tabs,
  Tab,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Grid,
  InputAdornment,
  IconButton,
  Tooltip,
  useTheme,
  useMediaQuery
} from '@mui/material';
import {
  AttachMoney,
  History,
  ExpandMore,
  AccountBalance,
  CreditCard,
  Description,
  Refresh,
  Info,
  Close as ClearIcon
} from '@mui/icons-material';
import FileUploader from '../../../components/FileUploader';
import PaymentHistoryList from './PaymentHistoryList';
import {
  PaymentHistoryDto,
  contractApi,
} from '../../../api/contractApi';
import api from '../../../api/apiClient';
import { toLocalISOString } from '../../../utils/dateUtils';


// Mock data için tip tanımları
interface ContractListItemDto {
  id: string;
  contractNumber: string;
  customerCode: string;
  customerName: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  currencyCode: string;
}
interface PaymentDocumentModalProps {
  open: boolean;
  onClose: () => void;
  contract: ContractListItemDto;
  onSuccess: () => void;
}
/*interface PaymentHistoryDto {
  payments: any[];
  totalPaid: number;
  remainingAmount: number;
  paymentCount: number;
} */

// Ödeme Tipi Enum

interface BankListItemDto {
  bankCode: string;
  bankDescription: string;
}

interface BankBranchListItemDto {
  bankBranchCode: string;
  description: string;
}

enum PaymentMethodType {
  Cash = 99,              // Nakit
  CreditCard = 91,        // Kredi Kartı
  BankTransfer = 160,     // Banka Havalesi/EFT
  Check = 130,            // Çek
  PromissoryNote = 145    // Senet
}

// Kredi Kartı Tip Kodları
const CREDIT_CARD_TYPES = [

  { code: 'Unicredit', name: 'MasterCard' },

];

/*// Örnek Banka Kodları
const BANK_CODES = [
  { code: 'TR0001', name: 'T.C.MERKEZ BANKASI A.Ş.' },
  { code: 'TR0004', name: 'İLLER BANKASI' },
  { code: 'TR0010', name: 'TC ZIRAAT BANKASI' },
  { code: 'TR0012', name: 'HALK BANKASI' },
  { code: 'TR0014', name: 'T.SINAİ KALK. BANKASI A.S.' },
  { code: 'TR0015', name: 'T.VAKIFLAR BANKASI T.A.O.' },

  { code: 'TR0046', name: 'AKBANK T.A.S.' },
  { code: 'TR0062', name: 'T.GARANTİ BANKASI A.S.' }
]; */

// Örnek Kasa/Hesap Kodları
const CASH_ACCOUNTS = [
  { code: 'SRBDNR', name: 'Ana Kasa TRY' },
  { code: 'SRBEUR', name: 'Şube Kasa EUR' }
];

const BANK_ACCOUNTS = [
  { code: 'SRB0001', name: 'Test 1' },
  { code: '2', name: 'Test 2' },

];

// Şube Kodları
const OFFICE_CODES = [
  { code: 'M', name: 'Merkez' },

];

// Cari Hesap Tipleri
const CURR_ACC_TYPES = [
  { code: 2, name: 'Müşteri Adayı' },
  { code: 1, name: 'Tedarikçi' },
  { code: 3, name: 'Toptan Müşteri' }
];

const formatPrice = (price: number) => {
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(price);
};


const validateIBAN = (iban: string): boolean => {
  // Türkiye IBAN kontrolü
  if (!iban || iban.length !== 26 || !iban.startsWith('TR')) {
    return false;
  }

  // IBAN checksum algoritması
  const rearrangedIBAN = iban.substring(4) + iban.substring(0, 4);
  const numericIBAN = rearrangedIBAN.replace(/[A-Z]/g, (char) =>
    (char.charCodeAt(0) - 55).toString()
  );

  // Mod 97 kontrolü
  let remainder = '';
  for (let i = 0; i < numericIBAN.length; i++) {
    remainder = (parseInt(remainder + numericIBAN[i]) % 97).toString();
  }

  return remainder === '1';
};

// Kullanıcı dostu hata mesajları için helper
const getUserFriendlyError = (error: any): string => {
  const errorMap: Record<string, string> = {
    'Network Error': 'İnternet bağlantınızı kontrol edin',
    'timeout': 'İşlem zaman aşımına uğradı, lütfen tekrar deneyin',
    '400': 'Girdiğiniz bilgileri kontrol edin',
    '401': 'Oturumunuz sonlanmış, lütfen tekrar giriş yapın',
    '403': 'Bu işlem için yetkiniz bulunmuyor',
    '404': 'İstenen kayıt bulunamadı',
    '500': 'Sunucu hatası oluştu, lütfen daha sonra tekrar deneyin'
  };

  const message = error.response?.status?.toString() || error.message;
  return errorMap[message] || 'Beklenmeyen bir hata oluştu';
};


const PaymentDocumentModal: React.FC<PaymentDocumentModalProps> = ({
  open,
  onClose,
  contract,
  onSuccess
}) => {



  const [activeTab, setActiveTab] = useState(0);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  // Genel Form Alanları
  const [officeCode, setOfficeCode] = useState('M');
  const [documentNumber, setDocumentNumber] = useState('');
  // paidAmount state'ini string yapıyoruz ki "12." veya "12," gibi ara değerleri tutabilelim
  const [paidAmount, setPaidAmount] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>(PaymentMethodType.Cash);

  // NAKİT İçin Alanlar
  const [cashAccountCode, setCashAccountCode] = useState('');
  const [cashTransTypeCode, setCashTransTypeCode] = useState(1); // 1=Tahsilat, 2=Ödeme
  const [docCurrencyCode, setDocCurrencyCode] = useState('TRY');
  const [localCurrencyCode, setLocalCurrencyCode] = useState('TRY');
  const [currAccCode, setCurrAccCode] = useState('');
  const [currAccTypeCode, setCurrAccTypeCode] = useState(3);

  // KREDİ KARTI İçin Alanlar
  const [creditCardTypeCode, setCreditCardTypeCode] = useState('');
  const [installmentCount, setInstallmentCount] = useState<number>(1);
  const [acquirerBankCode, setAcquirerBankCode] = useState(''); // Anlaşmalı Banka
  const [issuerBankCode, setIssuerBankCode] = useState(''); // Kart Sahibi Bankası
  const [creditCardPaymentTypeCode, setCreditCardPaymentTypeCode] = useState(3);

  // ÇEK/SENET İçin Alanlar
  //const [bankCode, setBankCode] = useState('');
  //const [bankBranchCode, setBankBranchCode] = useState('');
  const [bankList, setBankList] = useState<BankListItemDto[]>([]);
  const [branchList, setBranchList] = useState<BankBranchListItemDto[]>([]);
  const [loadingBankData, setLoadingBankData] = useState(false);

  const [bankCode, setBankCode] = useState('');
  const [bankBranchCode, setBankBranchCode] = useState('');
  const [dueDate, setDueDate] = useState<string>('');
  const [currencyCode, setCurrencyCode] = useState('TRY');

  // BANKA HAVALESİ İçin Alanlar
  const [receiverBankCode, setReceiverBankCode] = useState('');
  const [receiverBankBranchCode, setReceiverBankBranchCode] = useState('');
  const [bankCurrAccCode, setBankCurrAccCode] = useState('');
  const [iban, setIban] = useState('');
  //  const [receiverBankCode, setReceiverBankCode] = useState('');
  // const [receiverBankBranchCode, setReceiverBankBranchCode] = useState('');
  const [transferDueDate, setTransferDueDate] = useState<string>('');

  // UI State
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryDto | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const handleFilesChange = (files: File[]) => {
    setSelectedFiles(files);
  };
  const loadPaymentHistory = async () => {
    if (!contract.id) return; // Prop'un gelmesini bekle
    setLoadingHistory(true);
    try {
      const history = await contractApi.getPaymentHistory(contract.id);
      setPaymentHistory(history);
    } catch (err: any) {
      console.error('Ödeme geçmişi yüklenirken hata:', err);
      // Gerekirse kullanıcıya bir hata gösterebilirsiniz
    } finally {
      setLoadingHistory(false);
    }
  };

  // YENİ: Banka Listesini Çekme (DTO uyumu sağlandı)
  const loadBanks = async () => {
    setLoadingBankData(true);
    try {
      // API endpoint: /api/Contracts/banks
      const response = await api.get<BankListItemDto[]>('/api/Contracts/banks');
      setBankList(response.data);
    } catch (err) {
      console.error('Banka listesi yüklenemedi:', err);
      setBankList([]);
    } finally {
      setLoadingBankData(false);
    }
  };

  // YENİ: Şube Listesini Çekme (DTO uyumu sağlandı)
  const loadBranches = async (code: string) => {
    if (!code) {
      setBranchList([]);
      return;
    }

    setLoadingBankData(true);
    try {
      // API endpoint: /api/Contracts/banks/{bankCode}/branches
      const response = await api.get<BankBranchListItemDto[]>(`/api/Contracts/banks/${code}/branches`);
      setBranchList(response.data);
      // Seçilen banka değiştiği için şubeyi de sıfırla
      setBankBranchCode('');
      setReceiverBankBranchCode('');
    } catch (err) {
      console.error(`Şube listesi yüklenemedi (${code}):`, err);
      setBranchList([]);
    } finally {
      setLoadingBankData(false);
    }
  };


  // BAĞIMLILIK: BankCode değiştiğinde ÇEK için Şubeyi Yükle
  useEffect(() => {
    if (bankCode && paymentMethod === PaymentMethodType.Check) {
      loadBranches(bankCode);
    } else if (paymentMethod === PaymentMethodType.Check) {
      setBranchList([]);
    }
  }, [bankCode, paymentMethod]); // bankCode ve ödeme metodu değiştiğinde çalışır

  // BAĞIMLILIK: ReceiverBankCode değiştiğinde BANK TRANSFER için Şubeyi Yükle
  useEffect(() => {
    if (receiverBankCode && paymentMethod === PaymentMethodType.BankTransfer) {
      loadBranches(receiverBankCode);
    } else if (paymentMethod === PaymentMethodType.BankTransfer) {
      setBranchList([]);
    }
  }, [receiverBankCode, paymentMethod]); // receiverBankCode ve ödeme metodu değiştiğinde çalışır


  // Belge numarası otomatik oluşturma
  const generateDocumentNumber = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');

    let prefix = '';
    switch (paymentMethod) {
      case PaymentMethodType.Cash:
        prefix = 'NK';
        break;
      case PaymentMethodType.CreditCard:
        prefix = 'KK';
        break;
      case PaymentMethodType.BankTransfer:
        prefix = 'EFT';
        break;
      case PaymentMethodType.Check:
        prefix = 'ÇEK';
        break;
      case PaymentMethodType.PromissoryNote:
        prefix = 'SNT';
        break;
    }

    setDocumentNumber(`${prefix}${year}${month}${day}${random}`);
  };

  useEffect(() => {
    if (open) {
      loadPaymentHistory();
      loadBanks();
      // contract.remainingAmount'ı doğrudan number state'e atamadan önce 0 olup olmadığını kontrol ediyoruz.
      // Eğer 0 ise, null/undefined gibi bir değer ayarlayarak input'u boş bırakacağız.
      // Ancak paidAmount number olduğu için:

      // Eğer kalan tutar 0'dan büyükse ayarla, değilse 0 kalmasına izin ver (ve arayüzde boş göstereceğiz)
      // Eğer kalan tutar 0'dan büyükse ayarla, değilse boş bırak
      if (contract.remainingAmount > 0) {
        setPaidAmount(contract.remainingAmount.toString());
      } else {
        setPaidAmount('');
      }
      generateDocumentNumber();
      // Varsayılan değerler
      setCurrAccCode(contract.customerCode);
      setDocCurrencyCode(contract.currencyCode);
      setLocalCurrencyCode(contract.currencyCode);
      setCurrencyCode(contract.currencyCode);
    }
  }, [open, paymentMethod, contract.id]);

  const validateForm = (): boolean => {
    if (!documentNumber.trim()) {
      setError('Belge numarası zorunludur');
      return false;
    }

    if (actualPaidAmount <= 0) {
      setError('Ödenen tutar 0\'dan büyük olmalı');
      return false;
    }

    if (actualPaidAmount > contract.remainingAmount) {
      setError('Ödenen tutar kalan tutardan fazla olamaz');
      return false;
    }

    // Ödeme tipine göre validasyon
    switch (paymentMethod) {
      case PaymentMethodType.Cash:
        if (!cashAccountCode) {
          setError('Kasa hesap kodu seçiniz');
          return false;
        }
        if (!currAccCode) {
          setError('Cari hesap kodu seçiniz');
          return false;
        }
        break;

      case PaymentMethodType.CreditCard:
        if (!acquirerBankCode) {
          setError('Anlaşmalı banka (POS bankası) seçiniz');
          return false;
        }
        if (!issuerBankCode) {
          setError('Kart sahibi bankası seçiniz');
          return false;
        }
        if (!currAccCode) {
          setError('Cari hesap kodu seçiniz');
          return false;
        }
        break;

      case PaymentMethodType.BankTransfer:
        if (!bankCurrAccCode) {
          setError('Banka hesap kodu seçiniz');
          return false;
        }
        if (!iban) {
          setError('IBAN numarası giriniz');
          return false;
        }

        const cleanIBAN = iban.replace(/\s/g, '').toUpperCase();
        if (!validateIBAN(cleanIBAN)) {
          setError('Geçersiz IBAN numarası. Lütfen kontrol edin.');
          return false;
        }
        if (!receiverBankCode) {
          setError('Alıcı banka kodu seçiniz');
          return false;
        }
        if (!currAccCode) {
          setError('Cari hesap kodu seçiniz');
          return false;
        }
        break;

      case PaymentMethodType.Check:
        if (!bankCode) {
          setError('Banka kodu seçiniz');
          return false;
        }
        if (!dueDate) {
          setError('Vade tarihi seçiniz');
          return false;
        }
        if (!currAccCode) {
          setError('Cari hesap kodu seçiniz');
          return false;
        }
        break;

      case PaymentMethodType.PromissoryNote:
        if (!dueDate) {
          setError('Vade tarihi seçiniz');
          return false;
        }
        if (!currAccCode) {
          setError('Cari hesap kodu seçiniz');
          return false;
        }
        break;
    }

    return true;
  };

  const buildApiPayload = () => {
    const basePayload = {
      ModelType: paymentMethod,
      Amount: paidAmount,
      Description: notes || undefined
    };

    switch (paymentMethod) {
      case PaymentMethodType.Cash:
        return {
          ...basePayload,
          DocumentNumber: documentNumber,
          OfficeCode: officeCode,
          CashAccountCode: cashAccountCode,
          CashTransTypeCode: cashTransTypeCode,
          DocCurrencyCode: docCurrencyCode,
          LocalCurrencyCode: localCurrencyCode,
          Lines: [
            {
              CurrAccCode: currAccCode,
              CurrAccCurrencyCode: docCurrencyCode,
              DocCurrencyCode: docCurrencyCode,
              CurrAccTypeCode: currAccTypeCode,
              Amount: paidAmount
            }
          ]
        };

      case PaymentMethodType.CreditCard:
        return {
          ...basePayload,
          DocumentNumber: documentNumber,
          CompanyCode: 1,
          CreditCardPaymentTypeCode: creditCardPaymentTypeCode,
          CurrAccCode: currAccCode,
          CurrAccTypeCode: currAccTypeCode,
          DocCurrencyCode: docCurrencyCode,
          ExchangeRate: 1,
          IsCompleted: true,
          IsLocked: false,
          Lines: [
            {
              AcquirerBankCode: acquirerBankCode,
              Amount: paidAmount,
              CreditCardInstallmentCount: installmentCount - 1,
              CreditCardNum: '',
              CreditCardTypeCode: creditCardTypeCode,
              IssuerBankCode: issuerBankCode
            }
          ],
          OfficeCode: officeCode,
          PaymentDate: `/Date(${new Date().getTime()})/`
        };

      case PaymentMethodType.BankTransfer:
        return {
          ...basePayload,
          DocumentDate: `/Date(${new Date().getTime()})/`,
          OfficeCode: officeCode,
          BankCurrAccCode: bankCurrAccCode,
          CreateWithDocCurrencyCode: false,
          IsCompleted: true,
          Lines: [
            {
              CurrAccTypeCode: currAccTypeCode,
              CurrAccCode: currAccCode,
              BankCode: receiverBankCode,
              BankBranchCode: receiverBankBranchCode || '99999',
              BankAccNo: '',
              IBAN: iban,
              DueDate: `/Date(${new Date(transferDueDate || new Date()).getTime()})/`,
              DocCurrencyCode: docCurrencyCode,
              Amount: paidAmount,
              LineDescription: notes || 'Ödeme'
            }
          ]
        };

      case PaymentMethodType.Check:
        return {
          ...basePayload,
          CurrAccTypeCode: currAccTypeCode,
          CurrAccCode: currAccCode,
          BankCode: bankCode,
          BankBranchCode: bankBranchCode || '99999',
          CurrencyCode: currencyCode,
          DueDate: dueDate
        };

      case PaymentMethodType.PromissoryNote:
        return {
          ...basePayload,
          CurrAccTypeCode: currAccTypeCode,
          CurrAccCode: currAccCode,
          CurrencyCode: currencyCode,
          DueDate: dueDate
        };

      default:
        return basePayload;
    }
  };
  const getCleanPaidAmount = (amountStr: string) => {
    if (!amountStr) return 0;
    const val = parseFloat(amountStr.replace(',', '.'));
    return isNaN(val) ? 0 : val;
  };

  // Bu, API'a, hesaplamalara ve validasyona gidecek olan asıl değerdir.
  const actualPaidAmount = getCleanPaidAmount(paidAmount);


  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // FormData oluştur
      const formData = new FormData();

      // Temel alanları ekle
      formData.append('PaymentDocumentNumber', documentNumber.trim());
      // Backend (TR locale) virgül separator bekliyor olabilir.
      // actualPaidAmount (number) -> string convert ederken ',' kullanarak gönderiyoruz.
      // Eğer toLocaleString işe yaramazsa, replace('.', ',') garantidir.
      const formattedAmount = actualPaidAmount.toString().replace('.', ',');
      formData.append('PaidAmount', formattedAmount);
      formData.append('PaymentMethod', paymentMethod.toString());

      if (notes) {
        formData.append('Notes', notes.trim());
      }
      // C# DTO'da null olabilir DateTime'lar için kontrol
      const paymentDate = new Date();
      formData.append('PaymentDate', toLocalISOString(paymentDate));

      // Ödeme tipine göre özel alanları ekle (PascalCase)
      switch (paymentMethod) {
        case PaymentMethodType.Cash:
          formData.append('OfficeCode', officeCode);
          formData.append('CashAccountCode', cashAccountCode);
          formData.append('CashTransTypeCode', cashTransTypeCode.toString());
          formData.append('DocCurrencyCode', docCurrencyCode);
          formData.append('LocalCurrencyCode', localCurrencyCode);
          formData.append('CurrAccCode', currAccCode);
          formData.append('CurrAccTypeCode', currAccTypeCode.toString());
          break;

        case PaymentMethodType.CreditCard:
          formData.append('OfficeCode', officeCode);
          formData.append('CreditCardTypeCode', creditCardTypeCode);
          formData.append('InstallmentCount', installmentCount.toString());
          formData.append('AcquirerBankCode', acquirerBankCode);
          formData.append('IssuerBankCode', issuerBankCode);
          formData.append('CreditCardPaymentTypeCode', creditCardPaymentTypeCode.toString());
          formData.append('CurrAccCode', currAccCode);
          formData.append('CurrAccTypeCode', currAccTypeCode.toString());
          formData.append('DocCurrencyCode', docCurrencyCode);
          break;

        case PaymentMethodType.BankTransfer:
          formData.append('OfficeCode', officeCode);
          formData.append('BankCurrAccCode', bankCurrAccCode);
          formData.append('Iban', iban);
          formData.append('ReceiverBankCode', receiverBankCode);
          if (receiverBankBranchCode) {
            formData.append('ReceiverBankBranchCode', receiverBankBranchCode);
          }
          if (transferDueDate) {
            formData.append('TransferDueDate', transferDueDate);
          }
          formData.append('CurrAccCode', currAccCode);
          formData.append('CurrAccTypeCode', currAccTypeCode.toString());
          formData.append('DocCurrencyCode', docCurrencyCode);
          break;

        case PaymentMethodType.Check:
          formData.append('BankCode', bankCode);
          if (bankBranchCode) {
            formData.append('BankBranchCode', bankBranchCode);
          }
          formData.append('DueDate', dueDate);
          formData.append('CurrencyCode', currencyCode);
          formData.append('CurrAccCode', currAccCode);
          formData.append('CurrAccTypeCode', currAccTypeCode.toString());
          break;

        case PaymentMethodType.PromissoryNote:
          formData.append('DueDate', dueDate);
          formData.append('CurrencyCode', currencyCode);
          formData.append('CurrAccCode', currAccCode);
          formData.append('CurrAccTypeCode', currAccTypeCode.toString());
          break;
      }

      // Dosyalar varsa ekle (Anahtar 'files' olmalı, controller'da [FromForm] List<IFormFile>? files)
      selectedFiles.forEach((file) => {
        formData.append('files', file);
      });

      // API çağrısı - 'fetch' YERİNE 'api' (AXIOS) KULLAN
      // Bu, 'Authorization' başlığını otomatik olarak ekleyecektir.
      const response = await api.post(
        `/api/Contracts/${contract.id}/payments/with-files`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      // Başarılı (Axios 2xx dışındaki durumlar için hata fırlatır)
      onSuccess();
      onClose();

    } catch (err: any) {
      // ⬇️ KULLANICI DOSTU HATA MESAJI
      const friendlyError = getUserFriendlyError(err);
      let detailMessage = '';

      if (err.response?.data?.message) {
        detailMessage = err.response.data.message;
      } else if (err.response?.data?.errors) {
        // Validation hatalarını topla
        const errors = Object.values(err.response.data.errors).flat();
        detailMessage = errors.join(', ');
      }

      setError(friendlyError + (detailMessage ? `: ${detailMessage}` : ''));
    } finally {
      setLoading(false);
    }
  };


  const renderPaymentFields = () => {
    switch (paymentMethod) {
      case PaymentMethodType.Cash:
        return (
          <Stack spacing={2}>
            <Typography variant="subtitle2" color="primary">Nakit Ödeme Bilgileri</Typography>
            <Grid container spacing={2} alignItems="flex-start">
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Şube/Ofis Kodu</InputLabel>
                  <Select value={officeCode} label="Şube/Ofis Kodu" onChange={(e) => setOfficeCode(e.target.value)}>
                    {OFFICE_CODES.map(office => (
                      <MenuItem key={office.code} value={office.code}>{office.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Kasa Hesap Kodu</InputLabel>
                  <Select value={cashAccountCode} label="Kasa Hesap Kodu" onChange={(e) => setCashAccountCode(e.target.value)}>
                    {CASH_ACCOUNTS.map(acc => (
                      <MenuItem key={acc.code} value={acc.code}>{acc.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>İşlem Tipi</InputLabel>
                  <Select value={cashTransTypeCode} label="İşlem Tipi" onChange={(e) => setCashTransTypeCode(Number(e.target.value))}>
                    <MenuItem value={1}>Tahsilat (Gelen)</MenuItem>
                    <MenuItem value={2}>Ödeme (Giden)</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Para Birimi</InputLabel>
                  <Select value={docCurrencyCode} label="Para Birimi" onChange={(e) => {
                    const selectedCurrency = e.target.value;
                    setDocCurrencyCode(selectedCurrency);


                    setLocalCurrencyCode(selectedCurrency);
                  }}
                  >
                    <MenuItem value="TRY">TRY - Türk Lirası</MenuItem>
                    <MenuItem value="USD">USD - Amerikan Doları</MenuItem>
                    <MenuItem value="EUR">EUR - Euro</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              {/*  <Grid item xs={12} sm={6}>
                <TextField
                  label="Cari Hesap Kodu"
                  value={currAccCode}
                  onChange={(e) => setCurrAccCode(e.target.value)}
                  required
                  fullWidth
                  helperText="Müşteri/cari hesap kodu"
                />
              </Grid>
            <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Cari Hesap Tipi</InputLabel>
                  <Select value={currAccTypeCode} label="Cari Hesap Tipi" onChange={(e) => setCurrAccTypeCode(Number(e.target.value))}>
                    {CURR_ACC_TYPES.map(type => (
                      <MenuItem key={type.code} value={type.code}>{type.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid> */}
            </Grid>
          </Stack>
        );

      case PaymentMethodType.CreditCard:
        return (
          <Stack spacing={2}>
            <Typography variant="subtitle2" color="primary">Kredi Kartı Ödeme Bilgileri</Typography>
            <Grid container spacing={2} alignItems="flex-start">
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Şube/Ofis Kodu</InputLabel>
                  <Select value={officeCode} label="Şube/Ofis Kodu" onChange={(e) => setOfficeCode(e.target.value)}>
                    {OFFICE_CODES.map(office => (
                      <MenuItem key={office.code} value={office.code}>{office.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              {/*         <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Ödeme Tipi</InputLabel>
                  <Select value={creditCardPaymentTypeCode} label="Ödeme Tipi" onChange={(e) => setCreditCardPaymentTypeCode(Number(e.target.value))}>
                    <MenuItem value={1}>POS</MenuItem>
                    <MenuItem value={2}>Sanal POS</MenuItem>
                    <MenuItem value={3}>Manuel Giriş</MenuItem>
                  </Select>
                </FormControl>
              </Grid> */}
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Kart Tipi</InputLabel>
                  <Select value={creditCardTypeCode} label="Kart Tipi" onChange={(e) => setCreditCardTypeCode(e.target.value)}>
                    {CREDIT_CARD_TYPES.map(type => (
                      <MenuItem key={type.code} value={type.code}>{type.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Taksit Sayısı"
                  type="number"
                  value={installmentCount}
                  onChange={(e) => setInstallmentCount(parseInt(e.target.value) || 1)}
                  required
                  fullWidth
                  InputProps={{ inputProps: { min: 1, max: 12 } }}
                  helperText="1 = Peşin"
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Anlaşmalı Banka (POS)</InputLabel>
                  <Select
                    value={acquirerBankCode}
                    label="Anlaşmalı Banka (POS)"
                    onChange={(e) => setAcquirerBankCode(e.target.value)}
                    disabled={loadingBankData}
                  >
                    {bankList.map(bank => (
                      <MenuItem key={bank.bankCode} value={bank.bankCode}>{bank.bankDescription}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Kart Sahibi Bankası</InputLabel>
                  <Select
                    value={issuerBankCode}
                    label="Kart Sahibi Bankası"
                    onChange={(e) => setIssuerBankCode(e.target.value)}
                    disabled={loadingBankData}
                  >
                    {bankList.map(bank => (
                      <MenuItem key={bank.bankCode} value={bank.bankCode}>{bank.bankDescription}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              {/*  <Grid item xs={12} sm={6}>
                <TextField
                  label="Cari Hesap Kodu"
                  value={currAccCode}
                  onChange={(e) => setCurrAccCode(e.target.value)}
                  required
                  fullWidth
                />
              </Grid>
             <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Cari Hesap Tipi</InputLabel>
                  <Select value={currAccTypeCode} label="Cari Hesap Tipi" onChange={(e) => setCurrAccTypeCode(Number(e.target.value))}>
                    {CURR_ACC_TYPES.map(type => (
                      <MenuItem key={type.code} value={type.code}>{type.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid> */}
            </Grid>
          </Stack>
        );

      // EKLENDİ: Banka Havalesi / EFT
      case PaymentMethodType.BankTransfer:
        return (
          <Stack spacing={2}>
            <Typography variant="subtitle2" color="primary">Banka Havalesi / EFT Bilgileri</Typography>
            <Grid container spacing={2} alignItems="flex-start">
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Şube/Ofis Kodu</InputLabel>
                  <Select value={officeCode} label="Şube/Ofis Kodu" onChange={(e) => setOfficeCode(e.target.value)}>
                    {OFFICE_CODES.map(office => (
                      <MenuItem key={office.code} value={office.code}>{office.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Banka Hesap Kodu (Gönderen)</InputLabel>
                  <Select value={bankCurrAccCode} label="Banka Hesap Kodu (Gönderen)" onChange={(e) => setBankCurrAccCode(e.target.value)}>
                    {BANK_ACCOUNTS.map(acc => (
                      <MenuItem key={acc.code} value={acc.code}>{acc.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Alıcı IBAN"
                  value={iban}
                  onChange={(e) => {
                    // Gelen metindeki tüm boşlukları (sadece space değil, tüm whitespace'i) kaldır
                    const sanitizedIban = e.target.value
                      .replace(/\s/g, '') // Bütün boşlukları kaldırır
                      .toUpperCase();      // Büyük harfe çevirir (bunu zaten yapıyordunuz)

                    // Temizlenmiş metnin 26 karakterden uzun olmamasını sağla
                    const finalIban = sanitizedIban.substring(0, 26);

                    setIban(finalIban);
                  }}
                  required
                  fullWidth
                  helperText="TR ile başlamalı, 26 karakter"
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Alıcı Banka Kodu</InputLabel>
                  <Select
                    value={receiverBankCode}
                    label="Alıcı Banka Kodu"
                    onChange={(e) => setReceiverBankCode(e.target.value)}
                    disabled={loadingBankData}
                  >
                    {bankList.map(bank => (

                      <MenuItem key={bank.bankCode} value={bank.bankCode}>{bank.bankDescription}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Alıcı Banka Şube Kodu</InputLabel>
                  <Select
                    value={receiverBankBranchCode}
                    label="Alıcı Banka Şube Kodu"
                    onChange={(e) => setReceiverBankBranchCode(e.target.value)}
                    // Banka seçilmeden ve veri yüklenirken disabled
                    disabled={!receiverBankCode || loadingBankData}
                  >
                    {loadingBankData && receiverBankCode && (
                      <MenuItem disabled>Şubeler yükleniyor...</MenuItem>
                    )}
                    {branchList.length === 0 && receiverBankCode && !loadingBankData && (
                      <MenuItem disabled>Bu bankaya ait şube bulunamadı.</MenuItem>
                    )}
                    {branchList.map(branch => (
                      <MenuItem key={branch.bankBranchCode} value={branch.bankBranchCode}>{branch.description}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="İşlem/Valör Tarihi"
                  type="date"
                  value={transferDueDate}
                  onChange={(e) => setTransferDueDate(e.target.value)}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  helperText="Opsiyonel, varsayılan bugündür"
                />
              </Grid>
              {/*  <Grid item xs={12} sm={6}>
                <TextField
                  label="Cari Hesap Kodu"
                  value={currAccCode}
                  onChange={(e) => setCurrAccCode(e.target.value)}
                  required
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Cari Hesap Tipi</InputLabel>
                  <Select value={currAccTypeCode} label="Cari Hesap Tipi" onChange={(e) => setCurrAccTypeCode(Number(e.target.value))}>
                    {CURR_ACC_TYPES.map(type => (
                      <MenuItem key={type.code} value={type.code}>{type.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid> */}
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Para Birimi</InputLabel>
                  <Select value={docCurrencyCode} label="Para Birimi" onChange={(e) => setDocCurrencyCode(e.target.value)}>
                    <MenuItem value="TRY">TRY - Türk Lirası</MenuItem>
                    <MenuItem value="USD">USD - Amerikan Doları</MenuItem>
                    <MenuItem value="EUR">EUR - Euro</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
          </Stack>
        );

      // EKLENDİ: Çek
      case PaymentMethodType.Check:
        return (
          <Stack spacing={2}>
            <Typography variant="subtitle2" color="primary">Çek Bilgileri</Typography>
            <Grid container spacing={2} alignItems="flex-start">
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Banka Kodu</InputLabel>
                  <Select
                    value={bankCode}
                    label="Banka Kodu"
                    onChange={(e) => {
                      setBankCode(e.target.value);
                      setBankBranchCode(''); // Banka değişince şubeyi sıfırla
                    }}
                    disabled={loadingBankData}
                  >
                    {bankList.map(bank => (
                      <MenuItem key={bank.bankCode} value={bank.bankCode}>{bank.bankDescription}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Banka Şube Kodu</InputLabel>
                  <Select
                    value={bankBranchCode}
                    label="Banka Şube Kodu"
                    onChange={(e) => setBankBranchCode(e.target.value)}
                    // Banka seçilmeden ve veri yüklenirken disabled
                    disabled={!bankCode || loadingBankData}
                  >
                    {loadingBankData && bankCode && (
                      <MenuItem disabled>Şubeler yükleniyor...</MenuItem>
                    )}
                    {branchList.length === 0 && bankCode && !loadingBankData && (
                      <MenuItem disabled>Bu bankaya ait şube bulunamadı.</MenuItem>
                    )}
                    {branchList.map(branch => (
                      <MenuItem key={branch.bankBranchCode} value={branch.bankBranchCode}>{branch.description}</MenuItem>

                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Para Birimi</InputLabel>
                  <Select value={currencyCode} label="Para Birimi" onChange={(e) => setCurrencyCode(e.target.value)}>
                    <MenuItem value="TRY">TRY</MenuItem>
                    <MenuItem value="USD">USD</MenuItem>
                    <MenuItem value="EUR">EUR</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Vade Tarihi"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ min: new Date().toISOString().split('T')[0] }}
                />
              </Grid>

            </Grid>
          </Stack>
        );

      case PaymentMethodType.PromissoryNote:
        return (
          <Stack spacing={2}>
            <Typography variant="subtitle2" color="primary">Senet Bilgileri</Typography>
            <Grid container spacing={2} alignItems="flex-start">
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Para Birimi</InputLabel>
                  <Select value={currencyCode} label="Para Birimi" onChange={(e) => setCurrencyCode(e.target.value)}>
                    <MenuItem value="TRY">TRY</MenuItem>
                    <MenuItem value="USD">USD</MenuItem>
                    <MenuItem value="EUR">EUR</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Vade Tarihi"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ min: new Date().toISOString().split('T')[0] }}
                />
              </Grid>
              {/*            <Grid item xs={12} sm={6}>
                <TextField
                  label="Cari Hesap Kodu"
                  value={currAccCode}
                  onChange={(e) => setCurrAccCode(e.target.value)}
                  required
                  fullWidth
                />
              </Grid> */}
              {/*   <Grid item xs={12} sm={6}>
                <FormControl fullWidth required>
                  <InputLabel>Cari Hesap Tipi</InputLabel>
                  <Select value={currAccTypeCode} label="Cari Hesap Tipi" onChange={(e) => setCurrAccTypeCode(Number(e.target.value))}>
                    {CURR_ACC_TYPES.map(type => (
                      <MenuItem key={type.code} value={type.code}>{type.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid> */}
            </Grid>
          </Stack>
        );

      default:
        return null;
    }
  };

  const newRemainingAmount = contract.remainingAmount - actualPaidAmount;

  // DOĞRUSU
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      fullScreen={isMobile}
    >
      <DialogTitle sx={{ px: isMobile ? 2 : 3, py: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
          <Stack direction="row" spacing={1} alignItems="center">
            {isMobile && (
              <IconButton edge="start" color="inherit" onClick={onClose} aria-label="close" sx={{ mr: 1 }}>
                <ClearIcon />
              </IconButton>
            )}
            <AttachMoney />
            <Typography variant={isMobile ? "subtitle1" : "h6"}>
              Ödeme Evrakı Girişi
            </Typography>
          </Stack>
          <Tooltip title="API Payload Görüntüle">
            <IconButton size="small" onClick={() => console.log('API Payload:', buildApiPayload())}>
              <Info />
            </IconButton>
          </Tooltip>
        </Stack>
      </DialogTitle>

      <Tabs
        value={activeTab}
        onChange={(_, newValue) => setActiveTab(newValue)}
        sx={{ borderBottom: 1, borderColor: 'divider', px: isMobile ? 2 : 3 }}
        variant={isMobile ? "fullWidth" : "standard"}
      >
        <Tab label="Yeni Ödeme" />
        <Tab
          label={`Geçmiş (${paymentHistory?.paymentCount ?? 0})`}
          icon={<History />}
          iconPosition="start"
        />
      </Tabs>

      <DialogContent sx={{ px: isMobile ? 2 : 3 }}>
        {activeTab === 0 ? (
          <Stack spacing={3} sx={{ mt: 2 }}>
            {error && (
              <Alert severity="error" onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            {/* Sözleşme Bilgileri */}
            <Box sx={{
              p: 2,
              bgcolor: 'background.default',
              borderRadius: 1
            }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Sözleşme Bilgileri
              </Typography>
              <Grid container spacing={1}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2">
                    <strong>Sözleşme No:</strong> {contract.contractNumber}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2">
                    <strong>Müşteri:</strong> {contract.customerCode}
                  </Typography>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="body2" color="text.secondary">
                    {contract.customerName}
                  </Typography>
                </Grid>
              </Grid>
              <Divider sx={{ my: 1 }} />
              <Grid container spacing={1}>
                <Grid item xs={12} sm={4}>
                  <Typography variant="body2">
                    <strong>Toplam:</strong> {formatPrice(contract.totalAmount)} {contract.currencyCode}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography variant="body2" color="success.main">
                    <strong>Ödenen:</strong> {formatPrice(paymentHistory?.totalPaid ?? contract.paidAmount)} {contract.currencyCode}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Typography variant="body2" color="error.main">
                    <strong>Kalan:</strong> {formatPrice(paymentHistory?.remainingAmount ?? contract.remainingAmount)} {contract.currencyCode}
                  </Typography>
                </Grid>
              </Grid>
            </Box>
            <Grid container spacing={2} alignItems="flex-start">
              {/* Ödeme Tipi Seçimi */}
              <Grid item xs={12}>
                <FormControl fullWidth required margin="dense">
                  <InputLabel>Ödeme Tipi</InputLabel>
                  <Select
                    value={paymentMethod}
                    label="Ödeme Tipi"
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodType)}
                  >
                    <MenuItem value={PaymentMethodType.Cash}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <AttachMoney />
                        <span>Nakit </span>
                      </Stack>
                    </MenuItem>
                    <MenuItem value={PaymentMethodType.CreditCard}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <CreditCard />
                        <span>Kredi Kartı </span>
                      </Stack>
                    </MenuItem>
                    <MenuItem value={PaymentMethodType.BankTransfer}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <AccountBalance />
                        <span>Banka Havalesi / EFT </span>
                      </Stack>
                    </MenuItem>
                    <MenuItem value={PaymentMethodType.Check}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Description />
                        <span>Çek </span>
                      </Stack>
                    </MenuItem>
                    <MenuItem value={PaymentMethodType.PromissoryNote}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Description />
                        <span>Senet </span>
                      </Stack>
                    </MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              {/* Genel Bilgiler */}

              <Grid item xs={12} sm={6}>
                <TextField
                  label="Belge Numarası"

                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  required
                  fullWidth
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <Tooltip title="Yeni Numara Oluştur">
                          <IconButton size="small" onClick={generateDocumentNumber}>
                            <Refresh />
                          </IconButton>
                        </Tooltip>
                      </InputAdornment>
                    )
                  }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  label="Ödenen Tutar"
                  type="text"
                  inputMode="decimal"
                  value={paidAmount}
                  onChange={(e) => {
                    const val = e.target.value;
                    // Kullanıcı nokta girerse, virgül ile değiştir (TR standardı)
                    // veya sadece virgül/nokta/rakam kontrolü yap
                    const normalizedVal = val.replace('.', ',');

                    if (/^\d*,?\d*$/.test(normalizedVal)) {
                      setPaidAmount(normalizedVal);
                    }
                  }}
                  required
                  fullWidth
                  inputProps={{
                    min: 0,
                    max: contract.remainingAmount,
                    step: 0.01
                  }}
                  sx={{
                    // Okları gizleyen stil
                    '& input[type=number]': {
                      '-moz-appearance': 'textfield',
                      WebkitAppearance: 'none',
                      appearance: 'none',
                    },
                    '& input[type=number]::-webkit-inner-spin-button': {
                      WebkitAppearance: 'none',
                    },
                    '& input[type=number]::-webkit-outer-spin-button': {
                      WebkitAppearance: 'none',
                    },
                  }}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        {contract.currencyCode}
                      </InputAdornment>
                    )
                  }}
                />
              </Grid>
            </Grid>

            {/* Kalan Tutar Gösterimi */}
            {actualPaidAmount > 0 && (
              <Alert
                severity={newRemainingAmount === 0 ? 'success' : 'info'}
                variant="outlined"
              >
                <Typography variant="body2">
                  <strong>İşlem Sonrası Kalan:</strong> {formatPrice(newRemainingAmount)} {contract.currencyCode}
                </Typography>
                {newRemainingAmount === 0 && (
                  <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
                    ✅ Ödeme tam olarak tamamlanacak
                  </Typography>
                )}
              </Alert>
            )}

            {/* Ödeme Tipine Özel Alanlar */}
            <Accordion defaultExpanded>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography variant="subtitle1" fontWeight="medium">
                  Ödeme Detayları
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                {renderPaymentFields()}
              </AccordionDetails>
            </Accordion>

            {/* Notlar */}
            <TextField
              label="Açıklama / Notlar"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              multiline
              rows={3}
              placeholder="Ödeme ile ilgili ek bilgiler..."
              fullWidth
            />
            <Divider />
            {/* Dosya Yükleme  */}
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                Ödeme Belgeleri (Opsiyonel)
              </Typography>
              <FileUploader
                maxFiles={5}
                maxFileSize={10}
                onFilesChange={handleFilesChange}
                disabled={loading}
              />
            </Box>

            <Divider />
            {/* API Payload Önizleme */}
            <Accordion>
              <AccordionSummary expandIcon={<ExpandMore />}>
                <Typography variant="subtitle2" color="text.secondary">
                  API Payload Önizleme (Geliştirici)
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Box
                  component="pre"
                  sx={{
                    bgcolor: 'grey.900',
                    color: 'success.light',
                    p: 2,
                    borderRadius: 1,
                    overflow: 'auto',
                    fontSize: '0.75rem'
                  }}
                >
                  {JSON.stringify(buildApiPayload(), null, 2)}
                </Box>
              </AccordionDetails>
            </Accordion>
          </Stack>
        ) : (
          // ÖDEME GEÇMİŞİ TAB (Güncellendi)
          <Box sx={{ mt: 2 }}>
            {loadingHistory ? (
              <Box display="flex" justifyContent="center" p={3}>
                <CircularProgress />
              </Box>
            ) : paymentHistory && paymentHistory.payments.length > 0 ? (
              <PaymentHistoryList
                history={paymentHistory}
                currencyCode={contract.currencyCode}
                onUpdate={loadPaymentHistory} // Silme/güncelleme sonrası listeyi yenilemek için
              />
            ) : (
              <Alert severity="info">
                Bu sözleşme için henüz ödeme kaydı bulunmamaktadır.
              </Alert>
            )}
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ px: isMobile ? 2 : 3, py: 2 }}>
        <Button onClick={onClose} disabled={loading}>
          İptal
        </Button>
        {activeTab === 0 && (
          <Button
            onClick={handleSubmit}
            variant="contained"
            color="success"
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <AttachMoney />}
            disabled={loading || !documentNumber.trim() || actualPaidAmount <= 0}
            fullWidth={isMobile}
          >
            {loading ? 'Kaydediliyor...' : 'Ödemeyi Kaydet'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default PaymentDocumentModal;
