// -----------------------------------------------------------------------------
// src/App.jsx
// Définition du routage React Router.
//
// basename="/admin" → les URLs finales sont /admin/login, /admin/dashboard, etc.
// En dev (Vite :5173) et en prod (Express :3000/admin), le basename reste
// identique, ce qui garantit la continuité dev → prod.
// -----------------------------------------------------------------------------

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider } from '@/lib/auth';
import ProtectedRoute from '@/components/ProtectedRoute';
import Layout from '@/components/Layout';

import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Appointments from '@/pages/Appointments';
import Candidates from '@/pages/Candidates';
import Contacts from '@/pages/Contacts';

export default function App() {
  return (
    <BrowserRouter basename="/admin">
      <AuthProvider>
        <Routes>
          {/* Route publique */}
          <Route path="/login" element={<Login />} />

          {/* Routes protégées sous le Layout commun (Sidebar + Header + Outlet) */}
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/appointments" element={<Appointments />} />
            <Route path="/candidates" element={<Candidates />} />
            <Route path="/contacts" element={<Contacts />} />
          </Route>

          {/* Fallback : / → /dashboard, puis ProtectedRoute redirige si besoin */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
