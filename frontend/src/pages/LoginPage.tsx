import { useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import {
  Container, Box, TextField, Button, Typography, Card, CardContent,
  CardActions, CircularProgress, Alert, InputAdornment, IconButton, ThemeProvider
} from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { createTheme } from '@mui/material/styles';

const api = axios.create({
  baseURL: 'http://localhost:8080',
  withCredentials: true,
});

const theme = createTheme({
  palette: {
    primary: { main: '#1976d2' },
    background: { default: '#f4f6f8' },
  },
  shape: { borderRadius: 12 },
  typography: { fontFamily: 'Inter, system-ui, sans-serif' },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { textTransform: 'none', borderRadius: 8, padding: '10px 0', fontWeight: 600 },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: { borderRadius: 16, boxShadow: 'rgba(149, 157, 165, 0.2) 0px 8px 24px' },
      },
    },
  },
});

// App.tsx'ten onLoginSuccess fonksiyonunu prop olarak alıyoruz
interface LoginPageProps {
  onLoginSuccess: () => void;
}

export default function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post('/api/auth/login', { email, password });
      onLoginSuccess(); // Başarılı olunca App.tsx'e haber ver
    } catch (err) {
      if (axios.isAxiosError(err) && err.response) {
        setError(err.response.data || 'Geçersiz e-posta veya şifre.');
      } else {
        setError('Giriş yapılamadı. Sunucuya ulaşılamıyor olabilir.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemeProvider theme={theme}>
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, background: 'linear-gradient(180deg, #e3f2fd 0%, #f4f6f8 40%)' }}>
        <Container maxWidth="xs">
          <Card sx={{ p: { xs: 2, sm: 3 } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 2 }}>
              <LockOutlinedIcon color="primary" sx={{ fontSize: 40, mb: 1 }} />
              <Typography component="h1" variant="h5">Giriş Yap</Typography>
            </Box>
            <Box component="form" onSubmit={handleSubmit} noValidate>
              <CardContent>
                <TextField
                  margin="normal" required fullWidth id="email" label="E-posta Adresi" name="email"
                  autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start"><EmailOutlinedIcon fontSize="small" /></InputAdornment>
                    ),
                  }}
                />
                <TextField
                  margin="normal" required fullWidth name="password" label="Şifre"
                  type={showPassword ? 'text' : 'password'} id="password"
                  autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton aria-label="toggle password visibility" onClick={() => setShowPassword((v) => !v)} edge="end">
                          {showPassword ? <VisibilityOff /> : <Visibility />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  }}
                />
                {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
              </CardContent>
              <CardActions sx={{ p: 2, pt: 0 }}>
                <Button type="submit" fullWidth variant="contained" disabled={loading}>
                  {loading ? <CircularProgress size={24} color="inherit" /> : 'Giriş Yap'}
                </Button>
              </CardActions>
            </Box>
          </Card>
        </Container>
      </Box>
    </ThemeProvider>
  );
}
