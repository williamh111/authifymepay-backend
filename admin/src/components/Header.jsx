// -----------------------------------------------------------------------------
// src/components/Header.jsx
// Barre supérieure du dashboard : message de bienvenue + email + logout.
// -----------------------------------------------------------------------------

import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

// On affiche "Bienvenue Richard" si le compte connecté est bien le fondateur,
// sinon on retombe sur le prénom dérivé de l'email.
function getDisplayName(email) {
  if (!email) return '';
  if (email.startsWith('admin@')) return 'Richard';
  return email.split('@')[0];
}

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    toast.success('Déconnexion réussie.');
    navigate('/login', { replace: true });
  }

  return (
    <header className="flex h-16 items-center justify-between border-b border-border bg-white px-6">
      <div>
        <h1 className="text-lg font-semibold text-brand-blue">
          Bienvenue {getDisplayName(user?.email)}
        </h1>
        <p className="text-xs text-muted-foreground">{user?.email}</p>
      </div>
      <Button
        onClick={handleLogout}
        variant="outline"
        size="sm"
        className="gap-2"
      >
        <LogOut className="h-4 w-4" />
        Déconnexion
      </Button>
    </header>
  );
}
