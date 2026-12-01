/**
 * Types principaux de SECURE VAULT PRO – Coffre-fort numérique
 */

export type MenuRoute =
  | 'dashboard'
  | 'vault'
  | 'all_files'
  | 'images'
  | 'pdf'
  | 'office'
  | 'archives'
  | 'others'
  | 'history'
  | 'security'
  | 'backup'
  | 'about';

export type FileCategory = 'images' | 'pdf' | 'office' | 'archives' | 'others';

export type ThemeMode = 'light' | 'dark';

export interface VaultKeyConfig {
  saltB64: string;
  iterations: number;
  wrappedDekB64: string;
  wrappedDekIvB64: string;
}

export interface VaultConfig {
  id: 'primary';
  username: string;
  keyConfig: VaultKeyConfig;
  mustChangePassword: boolean;
  autoLockMinutes: number; // 0 = désactivé
  lastBackupAt: string | null;
  theme: ThemeMode;
  createdAt: string;
  updatedAt: string;
}

export interface DecryptedFileMetadata {
  name: string;
  extension: string;
  mimeType: string;
  size: number;
  relativePath?: string;
}

export interface EncryptedFileEnvelope {
  id: string;
  category: FileCategory;
  importedAt: string;
  encryptedSize: number;
  metaIvB64: string;
  encryptedMetaB64: string;
  contentIvB64: string;
  encryptedContent: ArrayBuffer;
  sha256Plaintext: string;
  sha256Ciphertext: string;
  protectionStatus: 'AES-256-GCM';
}

export interface SerializedEncryptedFileEnvelope {
  id: string;
  category: FileCategory;
  importedAt: string;
  encryptedSize: number;
  metaIvB64: string;
  encryptedMetaB64: string;
  contentIvB64: string;
  encryptedContentB64: string;
  sha256Plaintext: string;
  sha256Ciphertext: string;
  protectionStatus: 'AES-256-GCM';
}

export interface VaultFileItem {
  id: string;
  category: FileCategory;
  importedAt: string;
  encryptedSize: number;
  protectionStatus: 'AES-256-GCM';
  sha256Plaintext: string;
  metadata: DecryptedFileMetadata;
}

export type OperationAction =
  | 'CONNEXION'
  | 'DECONNEXION'
  | 'VERROUILLAGE'
  | 'CHANGEMENT_MOT_DE_PASSE'
  | 'IMPORTATION'
  | 'EXPORTATION'
  | 'APERCU'
  | 'SUPPRESSION'
  | 'SAUVEGARDE_JSON'
  | 'RESTAURATION_JSON'
  | 'PARAMETRES';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: OperationAction;
  label: string;
  details: string;
  status: 'succes' | 'erreur' | 'info';
}

export interface EncryptedBackupDocument {
  format: 'SECURE_VAULT_PRO_BACKUP';
  schemaVersion: number;
  exportedAt: string;
  config: VaultConfig;
  files: SerializedEncryptedFileEnvelope[];
  logs: AuditLogEntry[];
  integrityDigest: string;
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Très faible' | 'Faible' | 'Moyen' | 'Fort' | 'Excellent';
  colorClass: string;
  barColorClass: string;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
}

export interface ToastNotification {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message: string;
}
