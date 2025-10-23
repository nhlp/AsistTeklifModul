// ===============================================================================
//  src/components/ContractStatusChip.tsx
// ===============================================================================

import React from 'react';
import { Chip } from '@mui/material';
import { ContractStatus, getContractStatusText, getContractStatusColor } from '../api/contractApi';

interface ContractStatusChipProps {
  status: ContractStatus;
  size?: 'small' | 'medium';
}

const ContractStatusChip: React.FC<ContractStatusChipProps> = ({ status, size = 'small' }) => {
  return (
    <Chip
      label={getContractStatusText(status)}
      color={getContractStatusColor(status)}
      size={size}
    />
  );
};

export default ContractStatusChip;