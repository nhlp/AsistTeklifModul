import { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import { Box, CircularProgress, CssBaseline, ThemeProvider, createTheme, Typography, Button } from '@mui/material';
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8080',
  withCredentials: true,
});

const theme = createTheme({
  palette: {
    background: { default: '#f4f6f8' },
  },
});

// Ana Layout ve Dashboard'u şimdilik burada tanımlayalım
function DashboardPage() {
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
    } finally {
      // Sayfayı yeniden yükleyerek login'e yönlendirmeyi tetikle
      window.location.href = '/login';
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4">Ana Sayfa</Typography>
      <Typography>Giriş başarılı! Burası korumalı alan.</Typography>
      <Button variant="contained" onClick={handleLogout} sx={{ mt: 2 }}>
        Çıkış Yap
      </Button>
    </Box>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        await api.get('/api/auth/me');
        setIsAuthenticated(true);
      } catch {
        setIsAuthenticated(false);
      }
    };
    checkAuth();
  }, []);

  if (isAuthenticated === null) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Routes>
        <Route
          path="/login"
          element={
            isAuthenticated ? <Navigate to="/" /> : <LoginPage onLoginSuccess={() => setIsAuthenticated(true)} />
          }
        />
        <Route
          path="/*" // Diğer tüm yolları yakala
          element={
            isAuthenticated ? (
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="*" element={<Navigate to="/" />} />
              </Routes>
            ) : (
              <Navigate to="/login" />
            )
          }
        />
      </Routes>
    </ThemeProvider>
  );
}
