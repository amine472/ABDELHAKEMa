import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AboutView } from './components/AboutView';
import { BackupRestoreView } from './components/BackupRestoreView';
import { DashboardView } from './components/DashboardView';
import { FilesView } from './components/FilesView';
import { HistoryView } from './components/HistoryView';
import { LoginScreen } from './components/LoginScreen';
import { SecuritySettingsView } from './components/SecuritySettingsView';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { TopBar } from './components/TopBar';
import {
  buildEncryptedBackupJson,
  decryptFileContent,
  decryptFileMetadata,
  encryptFileForVault,
  parseAndVerifyBackupJson,
  unwrapDekWithPassword,
  wrapDekWithPassword,
} from './crypto/vaultCrypto';
import {
  addAuditLog,
  clearAuditLogs,
  deleteEncryptedFileById,
  getAllAuditLogs,
  getAllEncryptedFiles,
  getEncryptedFileById,
  initOrLoadVaultConfig,
  restoreFullBackup,
  saveEncryptedFile,
  saveVaultConfig,
  wipeEntireVault,
} from './storage/vaultDb';
import type {
  AuditLogEntry,
  EncryptedBackupDocument,
  MenuRoute,
  ThemeMode,
  ToastNotification,
  VaultConfig,
  VaultFileItem,
} from './types/vault';
import { categorizeFile, extractFileExtension } from './utils/fileUtils';

export default function App() {
  const dekRef = useRef<CryptoKey | null>(null);
  const quickFileInputRef = useRef<HTMLInputElement | null>(null);

  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [config, setConfig] = useState<VaultConfig | null>(null);
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLockedSession, setIsLockedSession] = useState<boolean>(false);
  const [activeRoute, setActiveRoute] = useState<MenuRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [files, setFiles] = useState<VaultFileItem[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const [operationProgress, setOperationProgress] = useState({
    active: false,
    label: '',
    current: 0,
    total: 0,
    percent: 0,
  });

  const notify = useCallback(
    (
      type: ToastNotification['type'],
      title: string,
      message: string
    ) => {
      const id = globalThis.crypto.randomUUID();
      setToasts((prev) => [...prev, { id, type, title, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Désactivation globale du clic droit selon la politique de sécurité de l'interface
  useEffect(() => {
    const preventContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };
    document.addEventListener('contextmenu', preventContextMenu);
    return () => {
      document.removeEventListener('contextmenu', preventContextMenu);
    };
  }, []);

  // Synchronisation immédiate de la classe .dark sur <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Chargement initial de la configuration depuis IndexedDB
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const loadedConfig = await initOrLoadVaultConfig();
        if (!mounted) return;
        setConfig(loadedConfig);
        setTheme(loadedConfig.theme);
      } catch (err) {
        if (!mounted) return;
        notify(
          'error',
          'Erreur d’initialisation',
          err instanceof Error
            ? err.message
            : 'Impossible d’accéder au stockage local sécurisé.'
        );
      } finally {
        if (mounted) setIsInitializing(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [notify]);

  const loadUnlockedVaultData = useCallback(async (dek: CryptoKey) => {
    const [envelopes, auditLogs] = await Promise.all([
      getAllEncryptedFiles(),
      getAllAuditLogs(),
    ]);

    const decryptedItems: VaultFileItem[] = [];
    for (const env of envelopes) {
      try {
        const metadata = await decryptFileMetadata(dek, env);
        decryptedItems.push({
          id: env.id,
          category: env.category,
          importedAt: env.importedAt,
          encryptedSize: env.encryptedSize,
          protectionStatus: env.protectionStatus,
          sha256Plaintext: env.sha256Plaintext,
          metadata,
        });
      } catch {
        decryptedItems.push({
          id: env.id,
          category: env.category,
          importedAt: env.importedAt,
          encryptedSize: env.encryptedSize,
          protectionStatus: env.protectionStatus,
          sha256Plaintext: env.sha256Plaintext,
          metadata: {
            name: 'Élément chiffré (métadonnées illisibles)',
            extension: 'enc',
            mimeType: 'application/octet-stream',
            size: env.encryptedSize,
          },
        });
      }
    }

    setFiles(decryptedItems);
    setLogs(auditLogs);
  }, []);

  const recordLog = useCallback(
    async (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
      const saved = await addAuditLog(entry);
      setLogs((prev) => [saved, ...prev]);
    },
    []
  );

  const lockOrLogout = useCallback(
    async (mode: 'lock' | 'logout', reason?: string) => {
      dekRef.current = null;
      setFiles([]);
      setIsAuthenticated(false);
      setIsLockedSession(mode === 'lock');
      setMobileMenuOpen(false);

      await addAuditLog({
        action: mode === 'lock' ? 'VERROUILLAGE' : 'DECONNEXION',
        label: mode === 'lock' ? 'Verrouillage du coffre' : 'Déconnexion utilisateur',
        details:
          reason ??
          (mode === 'lock'
            ? 'Session verrouillée et clé de chiffrement effacée de la mémoire.'
            : 'Session fermée par l’utilisateur.'),
        status: 'info',
      });

      notify(
        'info',
        mode === 'lock' ? 'Coffre-fort verrouillé' : 'Déconnexion effectuée',
        reason ?? 'Votre session sécurisée a été fermée.'
      );
    },
    [notify]
  );

  // Verrouillage automatique après période d'inactivité
  useEffect(() => {
    if (!isAuthenticated || !config || config.autoLockMinutes <= 0) {
      return;
    }

    const timeoutMs = config.autoLockMinutes * 60 * 1000;
    let timerId = window.setTimeout(() => {
      void lockOrLogout(
        'lock',
        `Verrouillage automatique après ${config.autoLockMinutes} min d’inactivité.`
      );
    }, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        void lockOrLogout(
          'lock',
          `Verrouillage automatique après ${config.autoLockMinutes} min d’inactivité.`
        );
      }, timeoutMs);
    };

    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
    ];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));

    return () => {
      window.clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [isAuthenticated, config, lockOrLogout]);

  const handleToggleTheme = async () => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (config) {
      const updated: VaultConfig = { ...config, theme: nextTheme };
      setConfig(updated);
      await saveVaultConfig(updated);
    }
  };

  const handleAuthenticate = async (
    usernameInput: string,
    passwordInput: string
  ): Promise<{ requirePasswordChange: boolean }> => {
    if (!config) {
      throw new Error('Configuration du coffre introuvable.');
    }

    if (usernameInput !== config.username) {
      await addAuditLog({
        action: 'CONNEXION',
        label: 'Tentative de connexion refusée',
        details: `Nom d’utilisateur inconnu : ${usernameInput}`,
        status: 'erreur',
      });
      throw new Error('Nom d’utilisateur ou mot de passe incorrect.');
    }

    let dek: CryptoKey;
    try {
      dek = await unwrapDekWithPassword(passwordInput, config.keyConfig);
    } catch {
      await addAuditLog({
        action: 'CONNEXION',
        label: 'Échec d’authentification',
        details: `Mot de passe invalide pour le compte ${usernameInput}.`,
        status: 'erreur',
      });
      throw new Error('Nom d’utilisateur ou mot de passe incorrect.');
    }

    dekRef.current = dek;

    if (config.mustChangePassword) {
      return { requirePasswordChange: true };
    }

    await loadUnlockedVaultData(dek);
    setIsAuthenticated(true);
    setIsLockedSession(false);
    setActiveRoute('dashboard');

    await recordLog({
      action: 'CONNEXION',
      label: 'Connexion réussie',
      details: `Coffre-fort déverrouillé par ${config.username}.`,
      status: 'succes',
    });

    notify(
      'success',
      'Coffre-fort déverrouillé',
      `Bienvenue ${config.username}. Vos données chiffrées sont prêtes.`
    );

    return { requirePasswordChange: false };
  };

  const handleCompleteFirstPasswordChange = async (newPassword: string) => {
    if (!config || !dekRef.current) {
      throw new Error('Session cryptographique invalide. Veuillez vous reconnecter.');
    }

    const newKeyConfig = await wrapDekWithPassword(dekRef.current, newPassword);
    const updatedConfig: VaultConfig = {
      ...config,
      keyConfig: newKeyConfig,
      mustChangePassword: false,
    };

    await saveVaultConfig(updatedConfig);
    setConfig(updatedConfig);
    await loadUnlockedVaultData(dekRef.current);
    setIsAuthenticated(true);
    setIsLockedSession(false);
    setActiveRoute('dashboard');

    await recordLog({
      action: 'CHANGEMENT_MOT_DE_PASSE',
      label: 'Mot de passe personnel défini',
      details: 'Le mot de passe initial a été remplacé et la clé AES-256 ré-enveloppée.',
      status: 'succes',
    });

    notify(
      'success',
      'Mot de passe enregistré',
      'Votre coffre-fort est désormais protégé par votre mot de passe personnel.'
    );
  };

  const handleChangePassword = async (
    currentPassword: string,
    newPassword: string
  ) => {
    if (!config) {
      throw new Error('Configuration introuvable.');
    }

    let verifiedDek: CryptoKey;
    try {
      verifiedDek = await unwrapDekWithPassword(currentPassword, config.keyConfig);
    } catch {
      throw new Error('Le mot de passe actuel saisi est incorrect.');
    }

    const newKeyConfig = await wrapDekWithPassword(verifiedDek, newPassword);
    const updatedConfig: VaultConfig = {
      ...config,
      keyConfig: newKeyConfig,
      mustChangePassword: false,
    };

    await saveVaultConfig(updatedConfig);
    dekRef.current = verifiedDek;
    setConfig(updatedConfig);

    await recordLog({
      action: 'CHANGEMENT_MOT_DE_PASSE',
      label: 'Mot de passe modifié',
      details: 'Re-chiffrement de la clé maître effectué avec PBKDF2-SHA-256.',
      status: 'succes',
    });

    notify(
      'success',
      'Mot de passe mis à jour',
      'Votre nouveau mot de passe protège désormais le coffre-fort.'
    );
  };

  const handleUpdateAutoLock = async (minutes: number) => {
    if (!config) return;
    const updated: VaultConfig = { ...config, autoLockMinutes: minutes };
    await saveVaultConfig(updated);
    setConfig(updated);
    await recordLog({
      action: 'PARAMETRES',
      label: 'Délai de verrouillage modifié',
      details:
        minutes > 0
          ? `Verrouillage automatique réglé sur ${minutes} minute(s).`
          : 'Verrouillage automatique désactivé.',
      status: 'info',
    });
    notify(
      'success',
      'Paramètre enregistré',
      minutes > 0
        ? `Verrouillage automatique configuré à ${minutes} minute(s).`
        : 'Verrouillage automatique désactivé.'
    );
  };

  const handleImportFiles = async (
    entries: { file: File; relativePath?: string }[]
  ) => {
    const dek = dekRef.current;
    if (!dek) {
      notify('error', 'Session verrouillée', 'Veuillez déverrouiller le coffre.');
      return;
    }

    const total = entries.length;
    if (total === 0) return;

    let successCount = 0;
    const newItems: VaultFileItem[] = [];

    for (let i = 0; i < total; i += 1) {
      const { file, relativePath } = entries[i];
      setOperationProgress({
        active: true,
        label: `Chiffrement AES-256-GCM de « ${file.name} »…`,
        current: i + 1,
        total,
        percent: Math.round(((i + 0.35) / total) * 100),
      });

      try {
        const buffer = await file.arrayBuffer();
        const extension = extractFileExtension(file.name);
        const category = categorizeFile(file.name);
        const metadata = {
          name: file.name,
          extension,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          relativePath,
        };

        const envelope = await encryptFileForVault(dek, buffer, metadata, {
          category,
        });
        await saveEncryptedFile(envelope);

        newItems.push({
          id: envelope.id,
          category: envelope.category,
          importedAt: envelope.importedAt,
          encryptedSize: envelope.encryptedSize,
          protectionStatus: envelope.protectionStatus,
          sha256Plaintext: envelope.sha256Plaintext,
          metadata,
        });
        successCount += 1;

        setOperationProgress({
          active: true,
          label: `Enregistrement chiffré de « ${file.name} » terminé`,
          current: i + 1,
          total,
          percent: Math.round(((i + 1) / total) * 100),
        });
      } catch (err) {
        await recordLog({
          action: 'IMPORTATION',
          label: 'Échec d’importation',
          details: `Erreur lors du chiffrement de ${file.name} : ${
            err instanceof Error ? err.message : 'Erreur inconnue'
          }`,
          status: 'erreur',
        });
        notify(
          'error',
          'Échec du chiffrement',
          `Impossible d’importer « ${file.name} » (fichier trop volumineux ou accès refusé).`
        );
      }
    }

    setOperationProgress({
      active: false,
      label: '',
      current: 0,
      total: 0,
      percent: 0,
    });

    if (newItems.length > 0) {
      setFiles((prev) => [...newItems.reverse(), ...prev]);
      await recordLog({
        action: 'IMPORTATION',
        label: `${successCount} fichier(s) chiffré(s)`,
        details:
          successCount === 1
            ? `Importation sécurisée de ${newItems[0].metadata.name}.`
            : `${successCount} fichiers ajoutés et chiffrés en AES-256-GCM.`,
        status: 'succes',
      });
      notify(
        'success',
        'Importation chiffrée réussie',
        `${successCount} fichier(s) protégé(s) et enregistré(s) dans le coffre.`
      );
    }
  };

  const handleExportFile = async (item: VaultFileItem) => {
    const dek = dekRef.current;
    if (!dek) {
      notify('error', 'Session verrouillée', 'Authentification requise.');
      return;
    }

    try {
      setOperationProgress({
        active: true,
        label: `Vérification d’intégrité et déchiffrement de « ${item.metadata.name} »…`,
        current: 1,
        total: 1,
        percent: 60,
      });

      const envelope = await getEncryptedFileById(item.id);
      if (!envelope) {
        throw new Error('Fichier introuvable dans le stockage chiffré.');
      }

      const decryptedBuffer = await decryptFileContent(dek, envelope);
      const blob = new Blob([decryptedBuffer], {
        type: item.metadata.mimeType || 'application/octet-stream',
      });
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = item.metadata.name;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      await recordLog({
        action: 'EXPORTATION',
        label: 'Fichier restauré et exporté',
        details: `Déchiffrement et exportation de ${item.metadata.name}.`,
        status: 'succes',
      });

      notify(
        'success',
        'Exportation réussie',
        `« ${item.metadata.name} » a été déchiffré et exporté avec intégrité vérifiée.`
      );
    } catch (err) {
      await recordLog({
        action: 'EXPORTATION',
        label: 'Échec de restauration',
        details: `${item.metadata.name} : ${
          err instanceof Error ? err.message : 'Erreur de déchiffrement'
        }`,
        status: 'erreur',
      });
      notify(
        'error',
        'Erreur de déchiffrement',
        err instanceof Error ? err.message : 'Impossible de restaurer le fichier.'
      );
    } finally {
      setOperationProgress({
        active: false,
        label: '',
        current: 0,
        total: 0,
        percent: 0,
      });
    }
  };

  const handlePreviewFile = async (
    item: VaultFileItem
  ): Promise<{ url: string; mimeType: string; textContent?: string } | null> => {
    const dek = dekRef.current;
    if (!dek) return null;

    try {
      const envelope = await getEncryptedFileById(item.id);
      if (!envelope) throw new Error('Fichier introuvable.');

      const decryptedBuffer = await decryptFileContent(dek, envelope);
      const ext = item.metadata.extension.toLowerCase();
      const mimeType =
        ext === 'pdf'
          ? 'application/pdf'
          : item.metadata.mimeType || 'application/octet-stream';

      let textContent: string | undefined;
      if (['txt', 'csv', 'json', 'md', 'log', 'xml'].includes(ext)) {
        textContent = new TextDecoder().decode(decryptedBuffer);
      }

      const blob = new Blob([decryptedBuffer], { type: mimeType });
      const url = URL.createObjectURL(blob);

      await recordLog({
        action: 'APERCU',
        label: 'Aperçu sécurisé en mémoire',
        details: `Consultation déchiffrée de ${item.metadata.name}.`,
        status: 'info',
      });

      return { url, mimeType, textContent };
    } catch (err) {
      notify(
        'error',
        'Aperçu impossible',
        err instanceof Error ? err.message : 'Échec du déchiffrement.'
      );
      return null;
    }
  };

  const handleDeleteFile = async (item: VaultFileItem) => {
    await deleteEncryptedFileById(item.id);
    setFiles((prev) => prev.filter((f) => f.id !== item.id));

    await recordLog({
      action: 'SUPPRESSION',
      label: 'Suppression sécurisée',
      details: `Effacement définitif de ${item.metadata.name}.`,
      status: 'succes',
    });

    notify(
      'success',
      'Fichier supprimé',
      `« ${item.metadata.name} » a été effacé définitivement du coffre-fort.`
    );
  };

  const handleExportBackup = async () => {
    if (!config) return;

    const nowIso = new Date().toISOString();
    const updatedConfig: VaultConfig = { ...config, lastBackupAt: nowIso };
    await saveVaultConfig(updatedConfig);
    setConfig(updatedConfig);

    const logEntry = await addAuditLog({
      action: 'SAUVEGARDE_JSON',
      label: 'Sauvegarde JSON chiffrée exportée',
      details: `Archive exportée avec ${files.length} fichier(s) chiffré(s).`,
      status: 'succes',
    });
    const updatedLogs = [logEntry, ...logs];
    setLogs(updatedLogs);

    const envelopes = await getAllEncryptedFiles();
    const backupDoc = await buildEncryptedBackupJson(
      updatedConfig,
      envelopes,
      updatedLogs
    );

    const jsonString = JSON.stringify(backupDoc, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStamp = nowIso.slice(0, 10);

    const link = document.createElement('a');
    link.href = url;
    link.download = `secure-vault-pro-sauvegarde-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    notify(
      'success',
      'Sauvegarde exportée',
      'Votre sauvegarde JSON chiffrée scellée par SHA-256 a été téléchargée.'
    );
  };

  const handleVerifyBackupFile = async (
    rawJson: string
  ): Promise<EncryptedBackupDocument> => {
    return parseAndVerifyBackupJson(rawJson);
  };

  const handleRestoreBackup = async (
    backup: EncryptedBackupDocument,
    backupPassword: string
  ) => {
    const restoredDek = await unwrapDekWithPassword(
      backupPassword,
      backup.config.keyConfig
    );

    await restoreFullBackup(backup);
    dekRef.current = restoredDek;
    setConfig(backup.config);
    setTheme(backup.config.theme ?? theme);

    await loadUnlockedVaultData(restoredDek);
    await recordLog({
      action: 'RESTAURATION_JSON',
      label: 'Sauvegarde JSON restaurée',
      details: `${backup.files.length} fichier(s) restauré(s) avec intégrité vérifiée.`,
      status: 'succes',
    });

    notify(
      'success',
      'Restauration réussie',
      `${backup.files.length} fichier(s) chiffré(s) ont été restaurés dans votre coffre.`
    );
  };

  const handleWipeVault = async () => {
    const freshConfig = await wipeEntireVault();
    dekRef.current = null;
    setFiles([]);
    setLogs([]);
    setConfig(freshConfig);
    setIsAuthenticated(false);
    setIsLockedSession(false);
    notify(
      'warning',
      'Coffre-fort réinitialisé',
      'Toutes les données locales ont été effacées. Code initial rétabli : 0000.'
    );
  };

  const handleClearLogs = async () => {
    await clearAuditLogs();
    setLogs([]);
    notify(
      'info',
      'Historique effacé',
      'Le journal des opérations a été vidé.'
    );
  };

  const counts = useMemo(() => {
    return {
      total: files.length,
      images: files.filter((f) => f.category === 'images').length,
      pdf: files.filter((f) => f.category === 'pdf').length,
      office: files.filter((f) => f.category === 'office').length,
      archives: files.filter((f) => f.category === 'archives').length,
      others: files.filter((f) => f.category === 'others').length,
      logs: logs.length,
    };
  }, [files, logs]);

  const totalEncryptedBytes = useMemo(
    () => files.reduce((sum, f) => sum + f.encryptedSize, 0),
    [files]
  );

  if (isInitializing || !config) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070d1a] text-slate-700 dark:text-slate-300">
        <p className="text-sm font-medium">
          Initialisation sécurisée de SECURE VAULT PRO…
        </p>
      </div>
    );
  }

  return (
    <>
      {!isAuthenticated ? (
        <LoginScreen
          defaultUsername={config.username}
          mustForcePasswordChange={config.mustChangePassword}
          isLockedSession={isLockedSession}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onAuthenticate={handleAuthenticate}
          onCompleteFirstPasswordChange={handleCompleteFirstPasswordChange}
        />
      ) : (
        <div className="min-h-screen flex bg-slate-50 dark:bg-[#070d1a] text-slate-900 dark:text-slate-100">
          <Sidebar
            activeRoute={activeRoute}
            onNavigate={setActiveRoute}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            counts={counts}
          />

          <div className="flex-1 flex flex-col min-w-0">
            <TopBar
              username={config.username}
              activeRoute={activeRoute}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onOpenSettings={() => setActiveRoute('security')}
              onLockVault={() => void lockOrLogout('lock')}
              onLogout={() => void lockOrLogout('logout')}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
            />

            {/* Input caché pour l'ajout rapide depuis le tableau de bord */}
            <input
              ref={quickFileInputRef}
              type="file"
              multiple
              className="hidden"
              aria-label="Ajout rapide de fichiers"
              onChange={async (e) => {
                const selected = e.target.files;
                if (!selected || selected.length === 0) return;
                const list = Array.from(selected).map((file) => ({ file }));
                e.target.value = '';
                setActiveRoute('vault');
                await handleImportFiles(list);
              }}
            />

            <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
              {activeRoute === 'dashboard' && (
                <DashboardView
                  files={files}
                  logs={logs}
                  lastBackupAt={config.lastBackupAt}
                  onNavigate={setActiveRoute}
                  onQuickAddFiles={() => quickFileInputRef.current?.click()}
                />
              )}

              {(activeRoute === 'vault' ||
                activeRoute === 'all_files' ||
                activeRoute === 'images' ||
                activeRoute === 'pdf' ||
                activeRoute === 'office' ||
                activeRoute === 'archives' ||
                activeRoute === 'others') && (
                <FilesView
                  route={activeRoute}
                  files={files}
                  operationProgress={operationProgress}
                  onImportFiles={handleImportFiles}
                  onExportFile={handleExportFile}
                  onPreviewFile={handlePreviewFile}
                  onDeleteFile={handleDeleteFile}
                />
              )}

              {activeRoute === 'history' && (
                <HistoryView logs={logs} onClearLogs={handleClearLogs} />
              )}

              {activeRoute === 'security' && (
                <SecuritySettingsView
                  username={config.username}
                  autoLockMinutes={config.autoLockMinutes}
                  onChangePassword={handleChangePassword}
                  onUpdateAutoLock={handleUpdateAutoLock}
                  onLockVault={() => void lockOrLogout('lock')}
                  onLogout={() => void lockOrLogout('logout')}
                  onNavigate={setActiveRoute}
                />
              )}

              {activeRoute === 'backup' && (
                <BackupRestoreView
                  totalFiles={files.length}
                  totalEncryptedBytes={totalEncryptedBytes}
                  lastBackupAt={config.lastBackupAt}
                  onExportBackup={handleExportBackup}
                  onVerifyBackupFile={handleVerifyBackupFile}
                  onRestoreBackup={handleRestoreBackup}
                  onWipeVault={handleWipeVault}
                />
              )}

              {activeRoute === 'about' && <AboutView />}
            </main>

            <footer className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 text-center text-xs text-slate-600 dark:text-slate-400">
              <span>SECURE VAULT PRO – Coffre-fort numérique</span>
              <span aria-hidden="true" className="mx-2">
                ·
              </span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                Conçu / Designed by ABDELHAKEM Lamine
              </span>
            </footer>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
