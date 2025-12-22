// src/index.tsx (veya main.tsx)
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { BrowserRouter } from 'react-router-dom';
import { ThemeContextProvider } from './contexts/ThemeContext'; // Import ettik
import { AuthProvider } from './auth/AuthContext';

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);

root.render(
  <React.StrictMode>
    <BrowserRouter>
      {/* ThemeProvider AuthProvider'ı sarmalayabilir veya tam tersi, 
          ancak genelde Theme en dışta veya Router'ın hemen altında olur. */}
      <ThemeContextProvider> 
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeContextProvider>
    </BrowserRouter>
  </React.StrictMode>
);