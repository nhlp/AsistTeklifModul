/**
 * Date/Time Utility Functions
 * Centralized date formatting and timezone handling for the entire application
 */

/**
 * Formats a Date object to ISO string in local timezone (not UTC)
 * Use this when sending dates to the backend
 */
export const toLocalISOString = (date: Date): string => {
    const offset = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - offset * 60 * 1000);
    return localDate.toISOString().slice(0, -1); // Remove 'Z' to indicate it's not UTC
};

/**
 * Formats a date string or Date object to Turkish locale with date and time
 * Example output: "27 Ocak 2026 12:47"
 */
export const formatDateTime = (dateInput: string | Date | null | undefined): string => {
    if (!dateInput) return '-';

    try {
        const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

        // Check for invalid date
        if (isNaN(date.getTime())) return '-';

        return date.toLocaleString('tr-TR', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch {
        return '-';
    }
};

/**
 * Formats a date string or Date object to Turkish locale with date and time (short format)
 * Example output: "27.01.2026 12:47"
 */
export const formatDateTimeShort = (dateInput: string | Date | null | undefined): string => {
    if (!dateInput) return '-';

    try {
        const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

        // Check for invalid date
        if (isNaN(date.getTime())) return '-';

        return date.toLocaleString('tr-TR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch {
        return '-';
    }
};

/**
 * Formats a date string or Date object to Turkish locale (date only)
 * Example output: "27 Ocak 2026"
 */
export const formatDate = (dateInput: string | Date | null | undefined): string => {
    if (!dateInput) return '-';

    try {
        const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

        // Check for invalid date
        if (isNaN(date.getTime())) return '-';

        return date.toLocaleDateString('tr-TR', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
    } catch {
        return '-';
    }
};

/**
 * Formats a date string or Date object to Turkish locale (date only, short format)
 * Example output: "27.01.2026"
 */
export const formatDateShort = (dateInput: string | Date | null | undefined): string => {
    if (!dateInput) return '-';

    try {
        const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

        // Check for invalid date
        if (isNaN(date.getTime())) return '-';

        return date.toLocaleDateString('tr-TR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    } catch {
        return '-';
    }
};

/**
 * Formats time only
 * Example output: "12:47"
 */
export const formatTime = (dateInput: string | Date | null | undefined): string => {
    if (!dateInput) return '-';

    try {
        const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

        // Check for invalid date
        if (isNaN(date.getTime())) return '-';

        return date.toLocaleTimeString('tr-TR', {
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch {
        return '-';
    }
};

/**
 * Gets today's date in YYYY-MM-DD format for input fields (local timezone)
 */
export const getTodayLocalDate = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

/**
 * Gets a date in YYYY-MM-DD format for input fields (local timezone)
 */
export const toLocalDateString = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

/**
 * Gets date N months ago in YYYY-MM-DD format (local timezone)
 */
export const getDateMonthsAgo = (months: number): string => {
    const date = new Date();
    date.setMonth(date.getMonth() - months);
    return toLocalDateString(date);
};

/**
 * Parses a date string and returns a Date object in local timezone
 */
export const parseLocalDate = (dateString: string): Date => {
    // Handle YYYY-MM-DD format
    if (dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
        const [year, month, day] = dateString.split('-').map(Number);
        return new Date(year, month - 1, day);
    }
    return new Date(dateString);
};
