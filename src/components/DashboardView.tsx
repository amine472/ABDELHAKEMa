import React from 'react';
import {
  Archive,
  ArrowRight,
  Clock,
  DatabaseBackup,
  FileText,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import type { AuditLogEntry, MenuRoute, VaultFileItem } from '../types/vault';
import {
  formatBytes,
  formatFrenchDateTime,
  getCategoryLabel,
} from '../utils/fileUtils';

interface DashboardViewProps {
  files: VaultFileItem[];
  logs: AuditLogEntry[];
  lastBackupAt: string | null;
  onNavigate: (route: MenuRoute) => void;
  onQuickAddFiles: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  files,
  logs,
  lastBackupAt,
  onNavigate,
  onQuickAddFiles,
}) => {
  const totalFiles = files.length;
  const totalEncryptedBytes = files.reduce((acc, f) => acc + f.encryptedSize, 0);
  const documentsCount = files.filter(
    (f) => f.category === 'pdf' || f.category === 'office'
  ).length;
  const imagesCount = files.filter((f) => f.category === 'images').length;
  const archivesCount = files.filter((f) => f.category === 'archives').length;
  const othersCount = files.filter((f) => f.category === 'others').length;

  const latestOperation = logs[0] ?? null;

  const statsCards = [
    {
      label: 'Fichiers protégés',
      value: totalFiles.toLocaleString('fr-FR'),
      detail: 'Chiffrés AES-256-GCM',
      icon: ShieldCheck,
    },
    {
      label: 'Espace utilisé',
      value: formatBytes(totalEncryptedBytes),
      detail: 'Stockage local chiffré',
      icon: HardDrive,
    },
    {
      label: 'Documents',
      value: documentsCount.toLocaleString('fr-FR'),
      detail: 'PDF et bureautique',
      icon: FileText,
    },
    {
      label: 'Images',
      value: imagesCount.toLocaleString('fr-FR'),
      detail: 'Photos et graphismes',
      icon: ImageIcon,
    },
    {
      label: 'Archives',
      value: archivesCount.toLocaleString('fr-FR'),
      detail: 'ZIP, RAR, 7Z',
      icon: Archive,
    },
  ];

  const categoryBreakdown = [
    { id: 'images' as MenuRoute, label: 'Images', count: imagesCount },
    {
      id: 'pdf' as MenuRoute,
      label: 'Documents PDF',
      count: files.filter((f) => f.category === 'pdf').length,
    },
    {
      id: 'office' as MenuRoute,
      label: 'Documents Office',
      count: files.filter((f) => f.category === 'office').length,
    },
    { id: 'archives' as MenuRoute, label: 'Archives', count: archivesCount },
    { id: 'others' as MenuRoute, label: 'Autres fichiers', count: othersCount },
  ];

  return (
    <div className="space-y-6">
      {/* Bannière d'action principale */}
      <section className="rounded-2xl bg-[#0b152b] text-white p-6 sm:p-8 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white text-balance">
            Coffre-fort numérique chiffré et opérationnel
          </h2>
          <p className="text-sm text-slate-300 mt-2 leading-relaxed">
            Tous vos documents, images, archives et médias sont chiffrés localement en AES-256-GCM avant d’être enregistrés. Aucune donnée en clair n’est stockée.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onQuickAddFiles}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Ajouter des fichiers</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('backup')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <DatabaseBackup className="w-4 h-4" />
            <span>Sauvegarde JSON</span>
          </button>
        </div>
      </section>

      {/* Grille des 5 statistiques numériques principales */}
      <section aria-label="Indicateurs du coffre-fort">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {statsCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {stat.label}
                  </span>
                  <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                </div>
                <p className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-3 tabular-nums">
                  {stat.value}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {stat.detail}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Indicateurs opérationnels : Dernière opération & Date de la dernière sauvegarde */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Dernière opération effectuée
            </p>
            {latestOperation ? (
              <>
                <p className="text-base font-semibold text-slate-900 dark:text-white mt-1.5 truncate">
                  {latestOperation.label}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                  {latestOperation.details}
                </p>
                <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                  {formatFrenchDateTime(latestOperation.timestamp)}
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                Aucune opération enregistrée pour le moment.
              </p>
            )}
          </div>
          <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Date de la dernière sauvegarde
            </p>
            <p
              className={`text-base font-semibold text-slate-900 dark:text-white mt-1.5 ${
                lastBackupAt ? 'font-mono tabular-nums' : ''
              }`}
            >
              {lastBackupAt
                ? formatFrenchDateTime(lastBackupAt)
                : 'Aucune sauvegarde exportée'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {lastBackupAt
                ? 'Archive JSON chiffrée vérifiée par SHA-256.'
                : 'Exportez une sauvegarde JSON chiffrée pour sécuriser vos données.'}
            </p>
          </div>
          <DatabaseBackup className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
        </div>
      </section>

      {/* Répartition par catégorie et fichiers récents */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Répartition du coffre-fort
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('all_files')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Voir tout</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {categoryBreakdown.map((cat) => {
              const pct = totalFiles > 0 ? Math.round((cat.count / totalFiles) * 100) : 0;
              return (
                <div key={cat.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <button
                      type="button"
                      onClick={() => onNavigate(cat.id)}
                      className="font-medium text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-left"
                    >
                      {cat.label}
                    </button>
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {cat.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 dark:bg-blue-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Fichiers récemment chiffrés
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('vault')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Ouvrir mon coffre-fort</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {files.length === 0 ? (
            <div className="py-10 text-center">
              <FolderPlus className="w-8 h-8 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Votre coffre-fort est actuellement vide
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Importez vos premiers documents pour les protéger par chiffrement AES-256-GCM.
              </p>
              <button
                type="button"
                onClick={onQuickAddFiles}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
              >
                <UploadCloud className="w-4 h-4" />
                <span>Importer un premier fichier</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {files.slice(0, 5).map((file) => (
                <div
                  key={file.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {file.metadata.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      <span>{getCategoryLabel(file.category)}</span>
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      <span className="font-mono uppercase">{file.metadata.extension}</span>
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatBytes(file.metadata.size)}
                      </span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-mono font-medium text-emerald-700 dark:text-emerald-400">
                      AES-256-GCM
                    </span>
                    <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                      {formatFrenchDateTime(file.importedAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
