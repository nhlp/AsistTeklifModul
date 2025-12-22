import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container, Box, TextField, Button, Typography, Card, CardContent,
  CardActions, CircularProgress, Alert, InputAdornment, IconButton, ThemeProvider,
  Fade, Slide, Stack
} from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import LoginIcon from '@mui/icons-material/Login';
import { createTheme } from '@mui/material/styles';
import { useAuth } from '../auth/AuthContext';

// --- THEME YAPILANDIRMASI ---
// Not: İleride bu tema tanımını 'src/theme/theme.ts' gibi bir dosyaya taşıyıp
// tüm projeyi sarmallayacak şekilde index.tsx'e koymanı önereceğim.
const theme = createTheme({
  palette: {
    primary: { main: '#6366f1', dark: '#4f46e5', light: '#818cf8' },
    secondary: { main: '#ec4899', dark: '#db2777', light: '#f472b6' },
    background: { default: '#f8fafc', paper: '#ffffff' },
    text: { primary: '#1e293b', secondary: '#64748b' }
  },
  shape: { borderRadius: 16 },
  typography: {
    fontFamily: '"Inter", "SF Pro Display", -apple-system, BlinkMacSystemFont, sans-serif',
    h4: { fontWeight: 700, letterSpacing: '-0.02em' },
    h6: { fontWeight: 600, letterSpacing: '-0.01em' }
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
          transition: 'all 0.2s ease-in-out',
          '&:hover': {
            boxShadow: '0 4px 12px rgba(99, 102, 241, 0.4)',
            transform: 'translateY(-1px)'
          },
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
            transition: 'background 0.2s',
            '&:hover': { background: 'rgba(248, 250, 252, 1)' },
            '&.Mui-focused': {
              background: 'rgba(255, 255, 255, 1)',
              '& fieldset': { borderColor: '#6366f1', borderWidth: 2 }
            }
          }
        }
      }
    }
  },
});

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth(); // Context kullanımı doğru
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      await login(emailTrim, passwordTrim);
      navigate('/');
    } catch (err: any) {
      console.error("Login Hatası Detayı:", err);
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemeProvider theme={theme}>
      {/* Ana Wrapper: 100dvh mobil tarayıcılar için daha iyidir */}
      <Box sx={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column', // İçerik dikey ortalansın
        alignItems: 'center',
        justifyContent: 'center',
        p: 2,
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 25%, #f093fb 50%, #f5576c 75%, #4facfe 100%)',
        backgroundSize: '400% 400%',
        animation: 'gradientShift 15s ease infinite',
        position: 'relative',
        overflow: 'hidden', // Taşan dekoratif toplar scroll bar çıkarmasın
        '@keyframes gradientShift': {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' }
        }
      }}>

        {/* Arkaplan Overlay */}
        <Box sx={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.1)', zIndex: 0 }} />

        {/* Dekoratif Şekiller */}
        <Box sx={{
          position: 'absolute', top: '10%', left: '10%', width: 100, height: 100,
          borderRadius: '50%', background: 'rgba(255,255,255,0.1)',
          animation: 'float 6s ease-in-out infinite',
          zIndex: 1,
          '@keyframes float': {
            '0%, 100%': { transform: 'translateY(0px)' },
            '50%': { transform: 'translateY(-20px)' }
          }
        }} />

        <Box sx={{
          position: 'absolute', bottom: '15%', right: '15%', width: 150, height: 150,
          borderRadius: '30%', background: 'rgba(255,255,255,0.08)',
          animation: 'float 8s ease-in-out infinite reverse',
          zIndex: 1
        }} />

        <Container maxWidth="sm" sx={{ position: 'relative', zIndex: 2 }}>
          <Fade in timeout={1000}>
            <Box>
              {/* Header Kısmı */}
              <Box sx={{ textAlign: 'center', mb: 4 }}>
                <Slide direction="down" in timeout={800}>
                  <Box sx={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: 80, height: 80, borderRadius: '50%',
                    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                    mb: 3, boxShadow: '0 10px 25px rgba(99, 102, 241, 0.4)',
                    animation: 'pulse 2s ease-in-out infinite',
                    '@keyframes pulse': {
                      '0%, 100%': { transform: 'scale(1)' },
                      '50%': { transform: 'scale(1.05)' }
                    }
                  }}>
                    <LockOutlinedIcon sx={{ fontSize: 40, color: 'white' }} />
                  </Box>
                </Slide>

                <Typography variant="h4" sx={{ color: 'white', mb: 1, textShadow: '0 2px 4px rgba(0,0,0,0.3)' }}>
                  Renev'e Hoşgeldiniz
                </Typography>
                <Typography variant="h6" sx={{ color: 'rgba(255, 255, 255, 0.9)', fontWeight: 400 }}>
                  Hesabınıza giriş yapın
                </Typography>
              </Box>

              {/* Form Kartı */}
              <Slide direction="up" in timeout={1000}>
                <Card sx={{
                  maxWidth: 440, mx: 'auto', p: { xs: 2, sm: 4 },
                  position: 'relative',
                  overflow: 'visible', // Border efekti için
                  '&::before': {
                    content: '""', position: 'absolute', inset: 0, borderRadius: 'inherit', p: '2px',
                    background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.3), rgba(139, 92, 246, 0.3))',
                    mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                    maskComposite: 'subtract', pointerEvents: 'none'
                  }
                }}>
                  <Box component="form" onSubmit={handleSubmit} noValidate>
                    <CardContent sx={{ p: 0 }}>
                      <Stack spacing={2}>
                        <TextField
                          required fullWidth id="email" label="E-posta Adresi" name="email"
                          autoComplete="email" autoFocus
                          value={email} onChange={(e) => setEmail(e.target.value)}
                          InputProps={{
                            startAdornment: (
                              <InputAdornment position="start">
                                <EmailOutlinedIcon fontSize="small" sx={{ color: 'text.secondary' }} />
                              </InputAdornment>
                            ),
                          }}
                        />

                        <TextField
                          required fullWidth name="password" label="Şifre"
                          type={showPassword ? 'text' : 'password'}
                          id="password" autoComplete="current-password"
                          value={password} onChange={(e) => setPassword(e.target.value)}
                          InputProps={{
                            endAdornment: (
                              <InputAdornment position="end">
                                <IconButton
                                  aria-label="şifreyi göster/gizle"
                                  onClick={() => setShowPassword((v) => !v)}
                                  edge="end" sx={{ color: 'text.secondary' }}
                                >
                                  {showPassword ? <Visibility /> : <VisibilityOff />}
                                </IconButton>
                              </InputAdornment>
                            ),
                          }}
                        />
                      </Stack>

                      {error && (
                        <Fade in>
                          <Alert severity="error" sx={{ mt: 3, borderRadius: 2 }}>
                            {error}
                          </Alert>
                        </Fade>
                      )}
                    </CardContent>

                    <CardActions sx={{ p: 0, mt: 3, flexDirection: 'column', gap: 2 }}>
                      <Button
                        type="submit" fullWidth variant="contained" disabled={loading} size="large"
                        startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <LoginIcon />}
                        sx={{
                          background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                          '&:hover': { background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)' },
                          py: 1.5
                        }}
                      >
                        {loading ? 'Giriş Yapılıyor...' : 'Giriş Yap'}
                      </Button>

                      <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
                        Güvenli ve hızlı giriş
                      </Typography>
                    </CardActions>
                  </Box>
                </Card>
              </Slide>
            </Box>
          </Fade>
        </Container>

        {/* Footer */}
        <Box sx={{ mt: 4, textAlign: 'center', zIndex: 2, position: 'relative' }}>
          <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.7)' }}>
            © 2025 Renev Yönetim Sistemi
          </Typography>
        </Box>

      </Box>
    </ThemeProvider>
  );
}

// --- Hata Yakalama Yardımcısı ---
function extractErrorMessage(err: any): string {
  // 1. Hata objesi yoksa
  if (!err) return 'Bilinmeyen bir hata oluştu.';

  // 2. Sunucuya hiç ulaşılamadıysa (Network Error / Connection Refused)
  // Axios'ta sunucu yanıt vermezse "response" objesi undefined olur.
  if (!err.response) {
    if (err.code === 'ERR_NETWORK' || err.message?.includes('Network Error')) {
      return 'Sunucuya erişilemiyor. Lütfen internet bağlantınızı kontrol edin veya sistem yöneticisine başvurun.';
    }
    // Diğer bağlantı hataları
    return `Bağlantı hatası: ${err.message || 'Sunucu yanıt vermiyor'}`;
  }

  // 3. Sunucu cevap verdi ama hata kodu döndü (400, 401, 500 vb.)
  const data = err.response.data;

  // ASP.NET Core veya standart API hata formatları
  if (data && typeof data === 'object') {
    if (data.errors) {
      // { errors: { Email: ["Zorunlu"] } } formatı
      const all = Object.entries<any>(data.errors).flatMap(([k, v]) =>
        Array.isArray(v) ? v : [String(v)]
      );
      if (all.length) return all.join(' | ');
    }
    // { message: "..." } veya { title: "..." } formatı
    if (data.message) return data.message;
    if (data.title) return data.title;
    if (data.detail) return data.detail;
  }

  // Düz string döndüyse
  if (typeof data === 'string') return data;

  return 'İşlem başarısız oldu (Bilinmeyen sunucu hatası).';
}