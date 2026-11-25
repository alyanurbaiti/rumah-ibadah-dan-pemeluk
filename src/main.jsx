// File: src/main.jsx
// Fungsi: Titik masuk utama (entry point) aplikasi React pada sisi klien, merender elemen root ke DOM.
// Hubungan: Memuat gaya global (index.css, admin-analytics.css) dan menginisialisasi komponen root App.jsx.

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './components/admin/admin-analytics.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
