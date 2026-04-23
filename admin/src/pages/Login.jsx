// -----------------------------------------------------------------------------
// src/pages/Login.jsx
// Page de connexion admin.
// - Form email + password
// - POST /api/auth/login via le AuthProvider
// - Vérifie que role === 'ADMIN' (les autres rôles sont rejetés côté client
//   avec un message clair ; le backend refuserait de toute façon plus tard).
// -----------------------------------------------------------------------------

import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Loader2, LogIn } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useAuth } from '@/lib/auth';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Si déjà connecté et admin, on redirige vers la destination demandée
  // (ou /dashboard par défaut).
  useEffect(() => {
    if (user && user.role === 'ADMIN') {
      const redirectTo = location.state?.from?.pathname || '/dashboard';
      navigate(redirectTo, { replace: true });
    }
  }, [user, navigate, location]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const loggedUser = await login(email.trim(), password);
      if (loggedUser.role !== 'ADMIN') {
        toast.error('Accès refusé — réservé aux administrateurs.');
        setSubmitting(false);
        return;
      }
      toast.success(`Bienvenue ${loggedUser.email === 'admin@authifymepay.fr' ? 'Richard' : loggedUser.email}`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message || 'Connexion impossible. Réessayez.';
      toast.error(message);
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-blue p-4">
      <Card className="w-full max-w-md border-0 shadow-xl">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto mb-2 text-xs uppercase tracking-widest text-brand-gold">
            AuthifyMe Pay
          </div>
          <CardTitle className="text-2xl text-brand-blue">
            Espace administrateur
          </CardTitle>
          <CardDescription>
            Connectez-vous pour accéder au tableau de bord.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="admin@authifymepay.fr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={submitting}
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <Button
              type="submit"
              className="w-full bg-brand-blue hover:bg-brand-blue-soft"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connexion…
                </>
              ) : (
                <>
                  <LogIn className="mr-2 h-4 w-4" />
                  Se connecter
                </>
              )}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Accès réservé aux administrateurs d'AuthifyMe Pay
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
