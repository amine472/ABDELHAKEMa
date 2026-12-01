import React from 'react';
import {
  Archive,
  DatabaseBackup,
  FileSpreadsheet,
  FileText,
  Files,
  FolderLock,
  History,
  Image as ImageIcon,
  Info,
  LayoutDashboard,
  Layers,
  Shield,
  X,
} from 'lucide-react';
import type { MenuRoute } from '../types/vault';
import { VaultLogo } from './VaultLogo';

interface SidebarProps {
  activeRoute: MenuRoute;
  onNavigate: (route: MenuRoute) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  counts: {
    total: number;
    images: number;
    pdf: number;
    office: number;
    archives: number;
    others: number;
    logs: number;
  };
}

interface NavItemConfig {
  id: MenuRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  counts,
}) => {
  const mainItems: NavItemConfig[] = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'vault', label: 'Mon coffre-fort', icon: FolderLock, count: counts.total },
    { id: 'all_files', label: 'Tous les fichiers', icon: Files, count: counts.total },
  ];

  const categoryItems: NavItemConfig[] = [
    { id: 'images', label: 'Images', icon: ImageIcon, count: counts.images },
    { id: 'pdf', label: 'Documents PDF', icon: FileText, count: counts.pdf },
    { id: 'office', label: 'Documents Office', icon: FileSpreadsheet, count: counts.office },
    { id: 'archives', label: 'Archives', icon: Archive, count: counts.archives },
    { id: 'others', label: 'Autres fichiers', icon: Layers, count: counts.others },
  ];

  const adminItems: NavItemConfig[] = [
    { id: 'history', label: 'Historique des opérations', icon: History, count: counts.logs },
    { id: 'security', label: 'Paramètres de sécurité', icon: Shield },
    { id: 'backup', label: 'Sauvegarde et restauration', icon: DatabaseBackup },
    { id: 'about', label: 'À propos', icon: Info },
  ];

  const renderGroup = (title: string, items: NavItemConfig[]) => (
    <div className="space-y-1">
      <p className="px-3 text-xs font-medium text-slate-400 dark:text-slate-500 mb-1.5">
        {title}
      </p>
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeRoute === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onNavigate(item.id);
              onCloseMobile();
            }}
            aria-current={isActive ? 'page' : undefined}
            className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors text-left ${
              isActive
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </span>
            {typeof item.count === 'number' && (
              <span
                className={`font-mono text-xs tabular-nums shrink-0 ${
                  isActive
                    ? 'text-blue-100'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const navContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0b1324] border-r border-slate-200 dark:border-slate-800">
      <div className="px-4 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <VaultLogo size="sm" />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
              SECURE VAULT PRO
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Coffre-fort numérique
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fermer le menu latéral"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav
        aria-label="Menu principal du coffre-fort"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-6"
      >
        {renderGroup('Espace principal', mainItems)}
        {renderGroup('Catégories de fichiers', categoryItems)}
        {renderGroup('Administration & sécurité', adminItems)}
      </nav>
    </div>
  );

  return (
    <>
      {/* Barre latérale fixe sur ordinateur */}
      <aside className="hidden lg:block w-68 shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {/* Tiroir mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-50">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
