import React, { useEffect } from 'react';

interface TitleWrapperProps {
    title: string;
    children: React.ReactNode;
}

export const TitleWrapper: React.FC<TitleWrapperProps> = ({ title, children }) => {
    useEffect(() => {
        document.title = `${title} - Teklif Yönetim Sistemi`;
        return () => {
            // Optional: reset to default when unmounting, but the next page will overwrite it usually.
            // If we land on a page without this wrapper, it stays. 
            // Better might be to set default text if title is not provided, but we assume usage where needed.
            document.title = 'Teklif Yönetim Sistemi';
        };
    }, [title]);

    return <>{children}</>;
};
