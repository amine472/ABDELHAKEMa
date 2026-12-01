import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileJson,
  HardDrive,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { EncryptedBackupDocument } from '../types/vault';
import { formatBytes, formatFrenchDateTime } from '../utils/fileUtils';
import { ConfirmModal } from './ConfirmModal';

interface BackupRestoreViewProps {
  totalFiles: number;
  totalEncryptedBytes: number;
  lastBackupAt: string | null;
  onExportBackup: () => Promise<void>;
  onVerifyBackupFile: (rawJson: string) => Promise<EncryptedBackupDocument>;
  onRestoreBackup: (backup: EncryptedBackupDocument, backupPassword: string) => Promise<void>;
  onWipeVault: () => Promise<void>;
}

export const BackupRestoreView: React.FC<BackupRestoreViewProps> = ({
  totalFiles,
  totalEncryptedBytes,
  lastBackupAt,
  onExportBackup,
  onVerifyBackupFile,
  onRestoreBackup,
  onWipeVault,
}) => {
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [verifiedBackup, setVerifiedBackup] = useState<EncryptedBackupDocument | null>(null);
  const [backupFileName, setBackupFileName] = useState<string>('');
  const [backupPassword, setBackupPassword] = useState<string>('');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const [wipeModalOpen, setWipeModalOpen] = useState<boolean>(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await onExportBackup();
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setVerifyError(null);
    setVerifiedBackup(null);
    setBackupPassword('');
    setBackupFileName(file.name);

    try {
      const text = await file.text();
      const doc = await onVerifyBackupFile(text);
      setVerifiedBackup(doc);
    } catch (err) {
      setVerifyError(
        err instanceof Error
          ? err.message
          : 'Impossible de vérifier l’intégrité du fichier JSON.'
      );
    }
  };

  const handleConfirmRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedBackup) return;
    setVerifyError(null);

    if (!backupPassword) {
      setVerifyError('Veuillez saisir le mot de passe associé à cette sauvegarde.');
      return;
    }

    setIsRestoring(true);
    try {
      await onRestoreBackup(verifiedBackup, backupPassword);
      setVerifiedBackup(null);
      setBackupPassword('');
      setBackupFileName('');
    } catch (err) {
      setVerifyError(
        err instanceof Error
          ? err.message
          : 'Mot de passe de sauvegarde invalide ou données incompatibles.'
      );
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Exportation chiffrée */}
        <section className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <FileJson className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Exporter une sauvegarde JSON chiffrée
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Archive autonome scellée par empreinte cryptographique SHA-256.
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Le fichier JSON exporté contient exclusivement vos données chiffrées en AES-256-GCM ainsi que les métadonnées chiffrées. Aucun fichier original et aucun mot de passe en clair ne figurent dans la sauvegarde.
            </p>

            <div className="mt-5 py-4 border-y border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Fichiers inclus</p>
                <p className="font-mono text-base font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {totalFiles}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Volume chiffré</p>
                <p className="font-mono text-base font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {formatBytes(totalEncryptedBytes)}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-slate-500 dark:text-slate-400">Dernière sauvegarde exportée</p>
                <p
                  className={`text-xs font-medium text-slate-800 dark:text-slate-200 mt-0.5 ${
                    lastBackupAt ? 'font-mono tabular-nums' : ''
                  }`}
                >
                  {lastBackupAt
                    ? formatFrenchDateTime(lastBackupAt)
                    : 'Aucune sauvegarde effectuée'}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="mt-6 w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>
              {isExporting
                ? 'Génération de la sauvegarde…'
                : 'Télécharger la sauvegarde chiffrée (.json)'}
            </span>
          </button>
        </section>

        {/* Importation & vérification d'intégrité */}
        <section className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <DatabaseBackup className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Importer et restaurer une sauvegarde JSON
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Contrôle automatique de l’intégrité avant toute restauration.
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Sélectionnez un fichier <span className="font-mono">.json</span> généré par SECURE VAULT PRO. L’empreinte SHA-256 et le mot de passe du coffre sauvegardé seront vérifiés avant la restauration.
            </p>

            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileSelect}
              className="hidden"
              aria-label="Choisir un fichier de sauvegarde JSON"
            />

            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Sélectionner un fichier de sauvegarde JSON</span>
            </button>

            {verifyError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{verifyError}</span>
              </div>
            )}

            {verifiedBackup && (
              <form
                onSubmit={handleConfirmRestore}
                className="mt-4 p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 space-y-3"
              >
                <div className="flex items-start gap-2.5 text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                  <div className="text-xs">
                    <p className="font-semibold">
                      Intégrité vérifiée : {backupFileName}
                    </p>
                    <p className="mt-0.5">
                      {verifiedBackup.files.length} fichier(s) chiffré(s) · Exportée le{' '}
                      <span className="font-mono">
                        {formatFrenchDateTime(verifiedBackup.exportedAt)}
                      </span>
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="restore-backup-password"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Mot de passe de la sauvegarde à restaurer
                  </label>
                  <input
                    id="restore-backup-password"
                    type="password"
                    value={backupPassword}
                    onChange={(e) => setBackupPassword(e.target.value)}
                    placeholder="Mot de passe du coffre sauvegardé"
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isRestoring}
                  className="w-full py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {isRestoring
                    ? 'Restauration en cours…'
                    : 'Restaurer ce coffre-fort'}
                </button>
              </form>
            )}
          </div>
        </section>
      </div>

      {/* Zone stockage IndexedDB & réinitialisation */}
      <section className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <HardDrive className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Persistance locale IndexedDB active
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Sauvegarde automatique après chaque opération et restauration immédiate à la réouverture.
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setWipeModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Réinitialiser le coffre</span>
        </button>
      </section>

      <ConfirmModal
        open={wipeModalOpen}
        title="Réinitialiser complètement le coffre-fort"
        description="Attention : tous les fichiers chiffrés, journaux d’audit et paramètres locaux seront définitivement supprimés. Le mot de passe redeviendra 0000."
        confirmLabel="Tout effacer et réinitialiser"
        danger
        onCancel={() => setWipeModalOpen(false)}
        onConfirm={async () => {
          setWipeModalOpen(false);
          await onWipeVault();
        }}
      />
    </div>
  );
};
