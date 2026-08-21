import SalesOpportunityListPage from './SalesOpportunityListPage';
import { SalesOpportunityCategory } from '../../api/salesOpportunityApi';

export default function CurrentCustomerOpportunityListPage() {
    return <SalesOpportunityListPage category={SalesOpportunityCategory.GuncelMusteri} title="Güncel Müşteri Fırsatları" />;
}
