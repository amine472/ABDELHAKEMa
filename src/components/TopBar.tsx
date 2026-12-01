import React, { useEffect, useState } from 'react';
import {
  Lock,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  UserCheck,
} from 'lucide-react';
import type { MenuRoute, ThemeMode } from '../types/vault';
import { formatDigitalClock, formatFrenchLongDate } from '../utils/fileUtils';

interface TopBarProps {
  username: string;
  activeRoute: MenuRoute;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onLockVault: () => void;
  onLogout: () => void;
  onOpenMobileMenu: () => void;
}

const ROUTE_TITLES: Record<MenuRoute, string> = {
  dashboard: 'Tableau de bord',
  vault: 'Mon coffre-fort',
  all_files: 'Tous les fichiers',
  images: 'Images',
  pdf: 'Documents PDF',
  office: 'Documents Office',
  archives: 'Archives',
  others: 'Autres fichiers',
  history: 'Historique des opérations',
  security: 'Paramètres de sécurité',
  backup: 'Sauvegarde et restauration',
  about: 'À propos',
};

export const TopBar: React.FC<TopBarProps> = ({
  username,
  activeRoute,
  theme,
  onToggleTheme,
  onOpenSettings,
  onLockVault,
  onLogout,
  onOpenMobileMenu,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0b1324]/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Gauche : bouton menu mobile + titre de section + horloge */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Ouvrir le menu de navigation"
            className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
              {ROUTE_TITLES[activeRoute]}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate">{formatFrenchLongDate(now)}</span>
              <span aria-hidden="true">·</span>
              <time
                dateTime={now.toISOString()}
                className="font-mono font-semibold tabular-nums text-blue-700 dark:text-blue-400"
              >
                {formatDigitalClock(now)}
              </time>
            </div>
          </div>
        </div>

        {/* Droite : utilisateur connecté + actions du tableau de bord */}
        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-xs font-medium text-slate-700 dark:text-slate-200">
            <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="whitespace-nowrap">
              Utilisateur : <strong className="font-semibold">{username}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span className="hidden sm:inline">Mode clair</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-600" />
                <span className="hidden sm:inline">Mode sombre</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Ouvrir les paramètres de sécurité"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Paramètres</span>
          </button>

          <button
            type="button"
            onClick={onLockVault}
            aria-label="Verrouiller immédiatement le coffre-fort"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Lock className="w-4 h-4" />
            <span>Verrouiller</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            aria-label="Déconnexion du coffre-fort"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Déconnexion</span>
          </button>
        </div>
      </div>
    </header>
  );
};
