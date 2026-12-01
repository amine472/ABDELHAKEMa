import React, { useMemo, useState } from 'react';
import { History, Search, Trash2 } from 'lucide-react';
import type { AuditLogEntry } from '../types/vault';
import { formatFrenchDateTime } from '../utils/fileUtils';
import { ConfirmModal } from './ConfirmModal';

interface HistoryViewProps {
  logs: AuditLogEntry[];
  onClearLogs: () => Promise<void>;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ logs, onClearLogs }) => {
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'succes' | 'erreur' | 'info'>('all');
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      if (!q) return true;
      return (
        entry.label.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q)
      );
    });
  }, [logs, search, statusFilter]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <History className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Journal d’audit des opérations
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Traçabilité complète des connexions, chiffrements, restaurations et sauvegardes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrer l’historique…"
                aria-label="Filtrer l’historique des opérations"
                className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: 'Tous' },
                  { id: 'succes', label: 'Succès' },
                  { id: 'info', label: 'Info' },
                  { id: 'erreur', label: 'Erreurs' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === item.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Effacer le journal</span>
              </button>
            )}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Aucune opération enregistrée pour ce filtre.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/50">
                  <th className="py-3 px-4">Horodatage</th>
                  <th className="py-3 px-4">Opération</th>
                  <th className="py-3 px-4">Détails</th>
                  <th className="py-3 px-4">Résultat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filteredLogs.map((entry) => (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatFrenchDateTime(entry.timestamp)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {entry.label}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {entry.details}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          entry.status === 'succes'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : entry.status === 'erreur'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-blue-700 dark:text-blue-400'
                        }
                      >
                        {entry.status === 'succes'
                          ? 'Succès'
                          : entry.status === 'erreur'
                            ? 'Échec'
                            : 'Information'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmModal
        open={confirmOpen}
        title="Vider l’historique des opérations"
        description="Toutes les entrées actuelles du journal d’audit seront supprimées du stockage local. Vos fichiers chiffrés resteront intacts."
        confirmLabel="Effacer le journal"
        danger
        onCancel={() => setConfirmOpen(false)}
        onConfirm={async () => {
          setConfirmOpen(false);
          await onClearLogs();
        }}
      />
    </div>
  );
};
