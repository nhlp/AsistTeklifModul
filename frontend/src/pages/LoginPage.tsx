import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom'; // Yönlendirme için eklendi
import axios from 'axios';
import {
  Container, Box, TextField, Button, Typography, Card, CardContent,
  CardActions, CircularProgress, Alert, InputAdornment, IconButton, ThemeProvider,
  Fade, Slide
} from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import LoginIcon from '@mui/icons-material/Login';
import { createTheme } from '@mui/material/styles';

const api = axios.create({
  baseURL: 'http://localhost:8080',
  withCredentials: true,
});
const theme = createTheme({
  palette: {
    primary: {
      main: '#6366f1',
      dark: '#4f46e5',
      light: '#818cf8'
    },
    secondary: {
      main: '#ec4899',
      dark: '#db2777',
      light: '#f472b6'
    },
    background: {
      default: '#f8fafc',
      paper: '#ffffff'
    },
    text: {
      primary: '#1e293b',
      secondary: '#64748b'
    }
  },
  shape: { borderRadius: 16 },
  typography: {
    fontFamily: '"Inter", "SF Pro Display", -apple-system, BlinkMacSystemFont, sans-serif',
    h4: {
      fontWeight: 700,
      letterSpacing: '-0.02em'
    },
    h6: {
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: 12,
          padding: '12px 24px',
          fontWeight: 600,
          fontSize: '1rem',
          boxShadow: 'none',
          '&:hover': {
            boxShadow: '0 4px 12px rgba(99, 102, 241, 0.4)',
            transform: 'translateY(-1px)'
          },
          transition: 'all 0.2s ease-in-out'
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 24,
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          border: '1px solid rgba(226, 232, 240, 0.8)',
          backdropFilter: 'blur(20px)',
          background: 'rgba(255, 255, 255, 0.8)'
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 12,
            background: 'rgba(248, 250, 252, 0.8)',
            '&:hover': {
              background: 'rgba(248, 250, 252, 1)',
            },
            '&.Mui-focused': {
              background: 'rgba(255, 255, 255, 1)',
              '& fieldset': {
                borderColor: '#6366f1',
                borderWidth: 2,
              }
            }
          }
        }
      }
    }
  },
});

interface LoginPageProps {
  onLoginSuccess: () => void;
}

export default function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // --- Form submit: boşlukları engelle + güvenli hata ayıklama
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const emailTrim = email.trim();
    const passwordTrim = password.trim();
    if (!emailTrim || !passwordTrim) {
      setError('E-posta ve şifre zorunludur.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/api/auth/login', { email: emailTrim, password: passwordTrim });
      onLoginSuccess();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const msg = extractErrorMessage(err.response?.data) || 'Geçersiz e-posta veya şifre.';
        setError(msg);
      } else {
        setError('Giriş yapılamadı. Sunucuya ulaşılamıyor olabilir.');
      }
    } finally {
      setLoading(false);
    }
  };


  return (
    <ThemeProvider theme={theme}>
      <Box sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 25%, #f093fb 50%, #f5576c 75%, #4facfe 100%)',
        backgroundSize: '400% 400%',
        animation: 'gradientShift 15s ease infinite',
        position: 'relative',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.1)',
          zIndex: 1
        },
        '@keyframes gradientShift': {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' }
        }
      }}>
        {/* Dekoratif şekiller */}
        <Box sx={{
          position: 'absolute',
          top: '10%',
          left: '10%',
          width: '100px',
          height: '100px',
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.1)',
          animation: 'float 6s ease-in-out infinite',
          '@keyframes float': {
            '0%, 100%': { transform: 'translateY(0px)' },
            '50%': { transform: 'translateY(-20px)' }
          }
        }} />

        <Box sx={{
          position: 'absolute',
          bottom: '15%',
          right: '15%',
          width: '150px',
          height: '150px',
          borderRadius: '30%',
          background: 'rgba(255, 255, 255, 0.08)',
          animation: 'float 8s ease-in-out infinite reverse'
        }} />

        <Container maxWidth="sm" sx={{ position: 'relative', zIndex: 2 }}>
          <Fade in timeout={1000}>
            <Box>
              {/* Logo ve Başlık Alanı */}
              <Box sx={{ textAlign: 'center', mb: 4 }}>
                <Slide direction="down" in timeout={800}>
                  <Box sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 80,
                    height: 80,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                    mb: 3,
                    boxShadow: '0 10px 25px rgba(99, 102, 241, 0.4)',
                    animation: 'pulse 2s ease-in-out infinite',
                    '@keyframes pulse': {
                      '0%, 100%': { transform: 'scale(1)' },
                      '50%': { transform: 'scale(1.05)' }
                    }
                  }}>
                    <LockOutlinedIcon sx={{ fontSize: 40, color: 'white' }} />
                  </Box>
                </Slide>

                <Typography
                  variant="h4"
                  sx={{
                    color: 'white',
                    fontWeight: 700,
                    textShadow: '0 2px 4px rgba(0,0,0,0.3)',
                    mb: 1
                  }}
                >
                  Renev'e Hoşgeldiniz
                </Typography>
                <Typography
                  variant="h6"
                  sx={{
                    color: 'rgba(255, 255, 255, 0.9)',
                    fontWeight: 400,
                    textShadow: '0 1px 2px rgba(0,0,0,0.2)'
                  }}
                >
                  Hesabınıza giriş yapın
                </Typography>
              </Box>

              {/* Login Kartı */}
              <Slide direction="up" in timeout={1000}>
                <Card sx={{
                  maxWidth: 440,
                  mx: 'auto',
                  p: { xs: 2, sm: 4 },
                  position: 'relative',
                  '&::before': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    borderRadius: 'inherit',
                    padding: '2px',
                    background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.3), rgba(139, 92, 246, 0.3))',
                    mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                    maskComposite: 'subtract'
                  }
                }}>
                  <Box component="form" onSubmit={handleSubmit} noValidate>
                    <CardContent sx={{ p: 0 }}>
                      <TextField
                        margin="normal"
                        required
                        fullWidth
                        id="email"
                        label="E-posta Adresi"
                        name="email"
                        autoComplete="email"
                        autoFocus
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <EmailOutlinedIcon
                                fontSize="small"
                                sx={{ color: 'text.secondary' }}
                              />
                            </InputAdornment>
                          ),
                        }}
                        sx={{ mb: 2 }}
                      />

                      <TextField
                        margin="normal"
                        required
                        fullWidth
                        name="password"
                        label="Şifre"
                        type={showPassword ? 'text' : 'password'}
                        id="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        InputProps={{
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton
                                aria-label="toggle password visibility"
                                onClick={() => setShowPassword((v) => !v)}
                                edge="end"
                                sx={{ color: 'text.secondary' }}
                              >
                                {showPassword ? <Visibility /> : <VisibilityOff />}
                              </IconButton>
                            </InputAdornment>
                          ),
                        }}
                        sx={{ mb: 3 }}
                      />

                      {error && (
                        <Fade in>
                          <Alert
                            severity="error"
                            sx={{
                              mb: 3,
                              borderRadius: 2,
                              '& .MuiAlert-message': {
                                fontWeight: 500
                              }
                            }}
                          >
                            {error}
                          </Alert>
                        </Fade>
                      )}
                    </CardContent>

                    <CardActions sx={{ p: 0, flexDirection: 'column', gap: 2 }}>
                      <Button
                        type="submit"
                        fullWidth
                        variant="contained"
                        disabled={loading}
                        size="large"
                        startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <LoginIcon />}
                        sx={{
                          background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                          '&:hover': {
                            background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                          },
                          py: 1.5
                        }}
                      >
                        {loading ? 'Giriş Yapılıyor...' : 'Giriş Yap'}
                      </Button>

                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ textAlign: 'center' }}
                      >
                        Güvenli ve hızlı giriş
                      </Typography>
                    </CardActions>
                  </Box>
                </Card>
              </Slide>
            </Box>
          </Fade>
        </Container>

        {/* Alt bilgi */}
        <Box sx={{
          position: 'absolute',
          bottom: 20,
          left: 0,
          right: 0,
          textAlign: 'center',
          zIndex: 2
        }}>
          <Typography
            variant="body2"
            sx={{
              color: 'rgba(255, 255, 255, 0.7)',
              textShadow: '0 1px 2px rgba(0,0,0,0.2)'
            }}
          >
            © 2025 Renev Yönetim Sistemi
          </Typography>
        </Box>
      </Box>
    </ThemeProvider>
  );
}

// --- Yardımcı: her türlü error payload -> string
function extractErrorMessage(data: any): string {
  if (!data) return 'Bilinmeyen hata.';
  // ASP.NET Core ModelState: { errors: { Email: ['Zorunlu'], Password: [...] } }
  if (data.errors && typeof data.errors === 'object') {
    const all = Object.entries<any>(data.errors).flatMap(([k, v]) =>
      Array.isArray(v) ? v : [String(v)]
    );
    if (all.length) return all.join(' | ');
  }
  // ProblemDetails: { title, detail } 
  if (typeof data.title === 'string' && data.title) return data.title;
  if (typeof data.detail === 'string' && data.detail) return data.detail;
  // Düz metin dönen backend’ler
  if (typeof data === 'string') return data;
  // JSON dönerse kısa özet
  try {
    return JSON.stringify(data);
  } catch { /* ignore */ }
  return 'İstek başarısız.';
}
