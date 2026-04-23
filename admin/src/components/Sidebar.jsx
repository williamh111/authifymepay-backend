// -----------------------------------------------------------------------------
// src/components/Sidebar.jsx
// Barre latérale fixe du dashboard admin.
// Navigation : Dashboard, Rendez-vous, Candidats, Contacts.
// -----------------------------------------------------------------------------

import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Calendar, Users, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { to: '/appointments', label: 'Rendez-vous', icon: Calendar },
  { to: '/candidates', label: 'Candidats', icon: Users },
  { to: '/contacts', label: 'Contacts', icon: MessageSquare },
];

export default function Sidebar() {
  return (
    <aside className="flex h-screen w-64 flex-col border-r border-white/10 bg-brand-blue text-white">
      {/* Logo / titre */}
      <div className="border-b border-white/10 px-6 py-5">
        <p className="text-xs uppercase tracking-widest text-brand-gold">
          AuthifyMe Pay
        </p>
        <p className="mt-0.5 text-sm text-white/80">Espace administrateur</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-gold text-brand-blue'
                  : 'text-white/80 hover:bg-white/10 hover:text-white'
              )
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 px-6 py-3 text-xs text-white/50">
        v1.0 · AuthifyMe Pay
      </div>
    </aside>
  );
}
