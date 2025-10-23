// ===============================================================================
//  src/components/QuoteStatusChip.tsx
// ===============================================================================
import React from 'react';
import { Chip } from '@mui/material';
import { QuoteStatus, getQuoteStatusText, getQuoteStatusColor } from '../api/quoteApi';

interface QuoteStatusChipProps {
  status: QuoteStatus;
  size?: 'small' | 'medium';
}

const QuoteStatusChip: React.FC<QuoteStatusChipProps> = ({ status, size = 'small' }) => {
  return (
    <Chip
      label={getQuoteStatusText(status)}
      color={getQuoteStatusColor(status)}
      size={size}
    />
  );
};

export default QuoteStatusChip;


