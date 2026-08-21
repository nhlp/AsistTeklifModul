import SalesOpportunityListPage from './SalesOpportunityListPage';
import { SalesOpportunityCategory } from '../../api/salesOpportunityApi';

export default function ProspectOpportunityListPage() {
    return <SalesOpportunityListPage category={SalesOpportunityCategory.MusteriAdayi} title="Müşteri Adayı Fırsatları" />;
}
