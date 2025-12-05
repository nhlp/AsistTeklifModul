// src/contexts/ThemeContext.tsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import { createTheme, ThemeProvider, Theme } from '@mui/material/styles';
import { CssBaseline } from '@mui/material';

type ThemeMode = 'light' | 'dark';

interface ThemeContextType {
    mode: ThemeMode;
    toggleTheme: () => void;
    theme: Theme;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (context === undefined) {
        throw new Error('useTheme must be used within a ThemeContextProvider');
    }
    return context;
};

interface ThemeContextProviderProps {
    children: React.ReactNode;
}

export const ThemeContextProvider: React.FC<ThemeContextProviderProps> = ({ children }) => {
    // localStorage'dan tema tercihini oku, yoksa sistem tercihini kullan
    const getInitialMode = (): ThemeMode => {
        const savedMode = localStorage.getItem('themeMode') as ThemeMode;
        if (savedMode) {
            return savedMode;
        }

        // Sistem dark mode tercihini kontrol et
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'dark';
        }

        return 'light';
    };

    const [mode, setMode] = useState<ThemeMode>(getInitialMode);

    // Tema değişimini localStorage'a kaydet
    useEffect(() => {
        localStorage.setItem('themeMode', mode);
    }, [mode]);
    
    // 🔥 YENİ: HTML ve Body elementlerine dark-mode class'ı ekle/kaldır
    useEffect(() => {
        const root = document.documentElement; // <html>
        const body = document.body; // <body>
        
        if (mode === 'dark') {
            root.classList.add('dark-mode');
            body.classList.add('dark-mode');
            root.setAttribute('data-theme', 'dark');
        } else {
            root.classList.remove('dark-mode');
            body.classList.remove('dark-mode');
            root.setAttribute('data-theme', 'light');
        }
    }, [mode]);

    const toggleTheme = () => {
        setMode(prevMode => prevMode === 'light' ? 'dark' : 'light');
    };

    // Material-UI tema konfigürasyonu
    const theme = createTheme({
        palette: {
            mode,
            ...(mode === 'light' ? {
                // Light mode renkleri
                primary: {
                    main: '#1976d2',
                    light: '#42a5f5',
                    dark: '#1565c0',
                },
                secondary: {
                    main: '#dc004e',
                    light: '#e91e63',
                    dark: '#c51162',
                },
                background: {
                    default: '#fafafa',
                    paper: '#ffffff',
                },
                text: {
                    primary: '#000000',
                    secondary: '#666666',
                },
            } : {
                // Dark mode renkleri
                primary: {
                    main: '#90caf9',
                    light: '#e3f2fd',
                    dark: '#42a5f5',
                },
                secondary: {
                    main: '#f48fb1',
                    light: '#fce4ec',
                    dark: '#e91e63',
                },
                background: {
                    default: '#121212',
                    paper: '#1e1e1e',
                },
                text: {
                    primary: '#ffffff',
                    secondary: '#b3b3b3',
                },
            }),
        },
        components: {
            // Drawer ve AppBar için özel stil düzenlemeleri
            MuiDrawer: {
                styleOverrides: {
                    paper: {
                        backgroundColor: mode === 'light' ? '#ffffff' : '#1e1e1e',
                        borderRight: mode === 'light' ? '1px solid rgba(0, 0, 0, 0.12)' : '1px solid rgba(255, 255, 255, 0.12)',
                    },
                },
            },
            MuiAppBar: {
                styleOverrides: {
                    root: {
                        backgroundColor: mode === 'light' ? '#1976d2' : '#1e1e1e',
                    },
                },
            },
            MuiListItemButton: {
                styleOverrides: {
                    root: {
                        '&.Mui-selected': {
                            backgroundColor: mode === 'light' ? 'rgba(25, 118, 210, 0.08)' : 'rgba(144, 202, 249, 0.16)',
                            '&:hover': {
                                backgroundColor: mode === 'light' ? 'rgba(25, 118, 210, 0.12)' : 'rgba(144, 202, 249, 0.24)',
                            },
                        },
                        '&:hover': {
                            backgroundColor: mode === 'light' ? 'rgba(0, 0, 0, 0.04)' : 'rgba(255, 255, 255, 0.08)',
                        },
                    },
                },
            },
        },
    });

    const value: ThemeContextType = {
        mode,
        toggleTheme,
        theme,
    };

    return (
        <ThemeContext.Provider value={value}>
            <ThemeProvider theme={theme}>
                <CssBaseline />
                {children}
            </ThemeProvider>
        </ThemeContext.Provider>
    );
};