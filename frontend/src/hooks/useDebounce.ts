import { useState, useEffect } from 'react';

/**
 * Bir değeri belirli bir gecikme (delay) süresi kadar bekletir.
 * Arama işlemleri gibi sık tetiklenen olaylarda performansı artırmak için kullanılır.
 * 
 * @param value İzlenen değer
 * @param delay Gecikme süresi (ms)
 * @returns Gecikmeli değer
 */
export function useDebounce<T>(value: T, delay: number): T {
    const [debouncedValue, setDebouncedValue] = useState<T>(value);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);

    return debouncedValue;
}
