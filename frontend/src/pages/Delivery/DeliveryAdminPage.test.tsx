import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DeliveryAdminPage from './DeliveryAdminPage';
import { deliveryService } from '../../services/deliveryService';
import { userService } from '../../services/userService';
import { vi, describe, it, expect, beforeEach } from 'vitest';

// Mock services
vi.mock('../../services/deliveryService', () => ({
    deliveryService: {
        getPendingDeliveries: vi.fn(),
        assignCourier: vi.fn(),
    },
}));

vi.mock('../../services/userService', () => ({
    userService: {
        getAllUsers: vi.fn(),
    },
}));

describe('DeliveryAdminPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders without crashing', async () => {
        (deliveryService.getPendingDeliveries as any).mockResolvedValue([
            {
                id: '1',
                waybillNumber: 'WB123',
                customerName: 'Test Customer',
                deliveryAddress: 'Test Address',
                status: 'ReadyForShipment',
                sourceType: 'Waybill',
                date: '2023-01-01',
            }
        ]);
        (userService.getAllUsers as any).mockResolvedValue([]);

        render(<DeliveryAdminPage />);

        await waitFor(() => {
            expect(screen.getByText('Bekleyen Sevkiyatlar')).toBeInTheDocument();
        });

        // Wait for data to load
        await waitFor(() => {
            expect(screen.getByText('WB123')).toBeInTheDocument();
        });
    });

    it('renders empty list without crashing', async () => {
        (deliveryService.getPendingDeliveries as any).mockResolvedValue([]);
        (userService.getAllUsers as any).mockResolvedValue([]);

        render(<DeliveryAdminPage />);

        await waitFor(() => {
            expect(screen.getByText('Bekleyen Sevkiyatlar')).toBeInTheDocument();
        });
    });

    it('allows courier assignment flow', async () => {
        const mockDeliveries = [
            {
                id: '1',
                waybillNumber: 'WB123',
                customerName: 'Test Customer',
                deliveryAddress: 'Test Address',
                status: 'ReadyForShipment',
                sourceType: 'Waybill',
                date: '2023-01-01',
            }
        ];
        const mockCouriers = [
            {
                id: 'c1',
                userName: 'Courier John',
                email: 'john@example.com'
            }
        ];

        (deliveryService.getPendingDeliveries as any).mockResolvedValue(mockDeliveries);
        (userService.getAllUsers as any).mockResolvedValue(mockCouriers);
        (deliveryService.assignCourier as any).mockResolvedValue({});

        const user = userEvent.setup();
        render(<DeliveryAdminPage />);

        // Wait for data load
        await waitFor(() => {
            expect(screen.getByText('WB123')).toBeInTheDocument();
        });

        // 1. Select the row
        // MUI DataGrid checkboxes can be tricky to select by role. 
        // We can try finding the checkbox input.
        const checkboxes = screen.getAllByRole('checkbox');
        // usually the first one is "select all", second one is the first row. 
        // Or strictly look for the row.
        await user.click(checkboxes[1]);

        // 2. Click "Seçilenleri Kuryeye Ata" button
        const assignButton = screen.getByText(/Seçilenleri Kuryeye Ata/i);
        expect(assignButton).toBeEnabled();
        await user.click(assignButton);

        // 3. Modal opens, Courier Select
        expect(screen.getByText('Kurye Seçimi')).toBeInTheDocument();

        // Material UI Select interaction
        // We click the combobox (standard MUI select usually exposes a button or combobox role)
        // Note: In MUI v5 default `Select`, it's a `combobox` only if strictly accessible, 
        // often it's a div with role button.
        const courierSelect = screen.getByLabelText('Kurye');
        await user.click(courierSelect);

        // Select the option
        const option = await screen.findByText('Courier John (john@example.com)');
        await user.click(option);

        // 4. Submit
        const submitButton = screen.getByText('Ata');
        expect(submitButton).toBeEnabled();
        await user.click(submitButton);

        // Verify API call
        await waitFor(() => {
            expect(deliveryService.assignCourier).toHaveBeenCalledWith({
                items: [{ id: '1', isWholesale: false }],
                courierId: 'c1'
            });
        });

        // Verify success message
        expect(screen.getByText('Atama başarıyla yapıldı.')).toBeInTheDocument();
    });
});
