import CustomerFormPage from './CustomerFormPage';

export default function ProspectCreatePage() {
    // Ana form component'imizi "prospect" modunda render ediyoruz.
    // Başlık ve diğer davranışlar formun içinde bu prop'a göre değişecek.
    return <CustomerFormPage isProspectCreateMode={true} />;
}