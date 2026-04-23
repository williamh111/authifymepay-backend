// -----------------------------------------------------------------------------
// src/components/ProtectedRoute.jsx
// Wrapper qui bloque l'accès à une route si :
//   - on est en cours de chargement initial → spinner plein écran ;
//   - l'utilisateur n'est pas connecté → redirect vers /admin/login ;
//   - l'utilisateur est connecté mais n'est PAS ADMIN → écran "Accès refusé".
// -----------------------------------------------------------------------------

import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';

export default function ProtectedRoute({ children }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-blue text-white">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-brand-gold" />
          <p className="text-sm text-white/70">Chargement de votre session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.role !== 'ADMIN') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-brand-blue p-8 text-center text-white">
        <div className="max-w-md">
          <h1 className="mb-2 text-5xl font-light text-brand-gold">403</h1>
          <h2 className="mb-4 text-xl font-semibold">Accès refusé</h2>
          <p className="text-white/80">
            Cet espace est réservé aux administrateurs d'AuthifyMe Pay.
            <br />
            Votre compte ({user.email}) a le rôle <code>{user.role}</code>.
          </p>
        </div>
      </div>
    );
  }

  return children;
}
