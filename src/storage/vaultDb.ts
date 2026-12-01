import {
  createVaultKeySet,
  deserializeEncryptedFile,
} from '../crypto/vaultCrypto';
import type {
  AuditLogEntry,
  EncryptedBackupDocument,
  EncryptedFileEnvelope,
  VaultConfig,
} from '../types/vault';

const DB_NAME = 'secure_vault_pro_db';
const DB_VERSION = 1;

const STORE_CONFIG = 'vault_config';
const STORE_FILES = 'vault_files';
const STORE_LOGS = 'vault_logs';

function openVaultDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB n’est pas pris en charge par ce navigateur.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CONFIG)) {
        db.createObjectStore(STORE_CONFIG, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        const filesStore = db.createObjectStore(STORE_FILES, { keyPath: 'id' });
        filesStore.createIndex('importedAt', 'importedAt', { unique: false });
        filesStore.createIndex('category', 'category', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_LOGS)) {
        const logsStore = db.createObjectStore(STORE_LOGS, { keyPath: 'id' });
        logsStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Impossible d’ouvrir le stockage local IndexedDB.'));
  });
}

function runTx<T>(
  storeNames: string[],
  mode: IDBTransactionMode,
  executor: (tx: IDBTransaction) => IDBRequest<T> | void
): Promise<T> {
  return openVaultDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
        let reqResult: T | undefined;

        tx.oncomplete = () => {
          db.close();
          resolve(reqResult as T);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error('Erreur lors de la transaction IndexedDB.'));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error('Transaction IndexedDB interrompue.'));
        };

        const maybeReq = executor(tx);
        if (maybeReq) {
          maybeReq.onsuccess = () => {
            reqResult = maybeReq.result;
          };
        }
      })
  );
}

/**
 * Lit la configuration du coffre-fort. Si le coffre est vierge, initialise
 * la clé protégée par le mot de passe initial (sans jamais enregistrer celui-ci en clair).
 */
export async function initOrLoadVaultConfig(): Promise<VaultConfig> {
  const existing = await getVaultConfig();
  if (existing) return existing;

  const { keyConfig } = await createVaultKeySet('0000');
  const now = new Date().toISOString();

  const initialConfig: VaultConfig = {
    id: 'primary',
    username: 'admin',
    keyConfig,
    mustChangePassword: true,
    autoLockMinutes: 5,
    lastBackupAt: null,
    theme: 'dark',
    createdAt: now,
    updatedAt: now,
  };

  await saveVaultConfig(initialConfig);
  return initialConfig;
}

export async function getVaultConfig(): Promise<VaultConfig | null> {
  const result = await runTx<VaultConfig | undefined>([STORE_CONFIG], 'readonly', (tx) =>
    tx.objectStore(STORE_CONFIG).get('primary')
  );
  return result ?? null;
}

export async function saveVaultConfig(config: VaultConfig): Promise<void> {
  const updated: VaultConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };
  await runTx([STORE_CONFIG], 'readwrite', (tx) => {
    tx.objectStore(STORE_CONFIG).put(updated);
  });
}

export async function saveEncryptedFile(envelope: EncryptedFileEnvelope): Promise<void> {
  await runTx([STORE_FILES], 'readwrite', (tx) => {
    tx.objectStore(STORE_FILES).put(envelope);
  });
}

export async function getAllEncryptedFiles(): Promise<EncryptedFileEnvelope[]> {
  const items = await runTx<EncryptedFileEnvelope[]>([STORE_FILES], 'readonly', (tx) =>
    tx.objectStore(STORE_FILES).getAll()
  );
  return (items ?? []).sort(
    (a, b) => new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime()
  );
}

export async function getEncryptedFileById(
  id: string
): Promise<EncryptedFileEnvelope | null> {
  const item = await runTx<EncryptedFileEnvelope | undefined>(
    [STORE_FILES],
    'readonly',
    (tx) => tx.objectStore(STORE_FILES).get(id)
  );
  return item ?? null;
}

export async function deleteEncryptedFileById(id: string): Promise<void> {
  await runTx([STORE_FILES], 'readwrite', (tx) => {
    tx.objectStore(STORE_FILES).delete(id);
  });
}

export async function addAuditLog(
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): Promise<AuditLogEntry> {
  const fullEntry: AuditLogEntry = {
    id: globalThis.crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  await runTx([STORE_LOGS], 'readwrite', (tx) => {
    tx.objectStore(STORE_LOGS).put(fullEntry);
  });
  return fullEntry;
}

export async function getAllAuditLogs(): Promise<AuditLogEntry[]> {
  const logs = await runTx<AuditLogEntry[]>([STORE_LOGS], 'readonly', (tx) =>
    tx.objectStore(STORE_LOGS).getAll()
  );
  return (logs ?? []).sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export async function clearAuditLogs(): Promise<void> {
  await runTx([STORE_LOGS], 'readwrite', (tx) => {
    tx.objectStore(STORE_LOGS).clear();
  });
}

/**
 * Restaure intégralement un coffre depuis une sauvegarde JSON vérifiée.
 */
export async function restoreFullBackup(backup: EncryptedBackupDocument): Promise<void> {
  const envelopes = backup.files.map(deserializeEncryptedFile);

  await runTx([STORE_CONFIG, STORE_FILES, STORE_LOGS], 'readwrite', (tx) => {
    const configStore = tx.objectStore(STORE_CONFIG);
    const filesStore = tx.objectStore(STORE_FILES);
    const logsStore = tx.objectStore(STORE_LOGS);

    configStore.clear();
    filesStore.clear();
    logsStore.clear();

    configStore.put({
      ...backup.config,
      id: 'primary',
      updatedAt: new Date().toISOString(),
    });

    for (const env of envelopes) {
      filesStore.put(env);
    }

    for (const log of backup.logs) {
      logsStore.put(log);
    }
  });
}

/**
 * Réinitialise complètement le coffre-fort local (suppression de tous les fichiers et journaux).
 */
export async function wipeEntireVault(): Promise<VaultConfig> {
  await runTx([STORE_CONFIG, STORE_FILES, STORE_LOGS], 'readwrite', (tx) => {
    tx.objectStore(STORE_CONFIG).clear();
    tx.objectStore(STORE_FILES).clear();
    tx.objectStore(STORE_LOGS).clear();
  });
  return initOrLoadVaultConfig();
}
