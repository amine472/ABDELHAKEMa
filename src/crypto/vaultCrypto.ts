import type {
  AuditLogEntry,
  DecryptedFileMetadata,
  EncryptedBackupDocument,
  EncryptedFileEnvelope,
  FileCategory,
  SerializedEncryptedFileEnvelope,
  VaultConfig,
  VaultKeyConfig,
} from '../types/vault';

export const PBKDF2_ITERATIONS = 310_000;
export const SALT_LENGTH_BYTES = 16;
export const IV_LENGTH_BYTES = 12;
export const AES_KEY_LENGTH_BITS = 256;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/**
 * Convertit un ArrayBuffer en chaîne Base64 par blocs pour éviter tout dépassement de pile
 * sur des fichiers volumineux.
 */
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000; // 32 Ko par bloc
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

/**
 * Convertit une chaîne Base64 en ArrayBuffer.
 */
export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Génère des octets cryptographiquement aléatoires.
 */
export function randomBytes(length: number): Uint8Array {
  const arr = new Uint8Array(length);
  globalThis.crypto.getRandomValues(arr);
  return arr;
}

/**
 * Calcule l'empreinte SHA-256 hexadécimale d'un tampon binaire.
 */
export async function sha256Hex(data: ArrayBuffer | Uint8Array): Promise<string> {
  const view = data instanceof Uint8Array ? data : new Uint8Array(data);
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Dérive une clé maître de protection (KEK) à partir du mot de passe via PBKDF2-SHA-256.
 */
export async function deriveKeyEncryptionKey(
  password: string,
  salt: Uint8Array,
  iterations: number = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const passwordKey = await globalThis.crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const saltCopy = new Uint8Array(salt.byteLength);
  saltCopy.set(salt);

  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations,
      hash: 'SHA-256',
    },
    passwordKey,
    {
      name: 'AES-GCM',
      length: AES_KEY_LENGTH_BITS,
    },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

/**
 * Génère une nouvelle clé de chiffrement des données (DEK) AES-256-GCM en RAM
 * et la protège (wrap) avec le mot de passe fourni.
 */
export async function createVaultKeySet(password: string): Promise<{
  dek: CryptoKey;
  keyConfig: VaultKeyConfig;
}> {
  const dek = await globalThis.crypto.subtle.generateKey(
    {
      name: 'AES-GCM',
      length: AES_KEY_LENGTH_BITS,
    },
    true, // Nécessaire pour re-chiffrer la DEK lors d'un changement de mot de passe ; jamais exportée en clair sur disque
    ['encrypt', 'decrypt']
  );

  const keyConfig = await wrapDekWithPassword(dek, password);
  return { dek, keyConfig };
}

/**
 * Enveloppe (chiffre) la DEK avec une nouvelle KEK dérivée du mot de passe.
 */
export async function wrapDekWithPassword(
  dek: CryptoKey,
  password: string
): Promise<VaultKeyConfig> {
  const salt = randomBytes(SALT_LENGTH_BYTES);
  const iv = randomBytes(IV_LENGTH_BYTES);
  const kek = await deriveKeyEncryptionKey(password, salt, PBKDF2_ITERATIONS);

  const ivCopy = new Uint8Array(iv.byteLength);
  ivCopy.set(iv);

  const wrappedBuffer = await globalThis.crypto.subtle.wrapKey('raw', dek, kek, {
    name: 'AES-GCM',
    iv: ivCopy,
  });

  return {
    saltB64: arrayBufferToBase64(salt.buffer as ArrayBuffer),
    iterations: PBKDF2_ITERATIONS,
    wrappedDekB64: arrayBufferToBase64(wrappedBuffer),
    wrappedDekIvB64: arrayBufferToBase64(iv.buffer as ArrayBuffer),
  };
}

/**
 * Déverrouille la DEK à partir du mot de passe utilisateur.
 * Échoue automatiquement (tag d'authentification AES-GCM) si le mot de passe est incorrect.
 */
export async function unwrapDekWithPassword(
  password: string,
  keyConfig: VaultKeyConfig
): Promise<CryptoKey> {
  try {
    const salt = new Uint8Array(base64ToArrayBuffer(keyConfig.saltB64));
    const iv = new Uint8Array(base64ToArrayBuffer(keyConfig.wrappedDekIvB64));
    const wrappedDek = base64ToArrayBuffer(keyConfig.wrappedDekB64);

    const kek = await deriveKeyEncryptionKey(password, salt, keyConfig.iterations);

    return await globalThis.crypto.subtle.unwrapKey(
      'raw',
      wrappedDek,
      kek,
      {
        name: 'AES-GCM',
        iv,
      },
      {
        name: 'AES-GCM',
        length: AES_KEY_LENGTH_BITS,
      },
      true,
      ['encrypt', 'decrypt']
    );
  } catch {
    throw new Error('Identifiants invalides ou clé de chiffrement protégée non déverrouillable.');
  }
}

/**
 * Chiffre un fichier et ses métadonnées sensibles avec AES-256-GCM et IV unique.
 */
export async function encryptFileForVault(
  dek: CryptoKey,
  fileBuffer: ArrayBuffer,
  metadata: DecryptedFileMetadata,
  options: {
    id?: string;
    category: FileCategory;
    importedAt?: string;
  }
): Promise<EncryptedFileEnvelope> {
  const id = options.id ?? globalThis.crypto.randomUUID();
  const importedAt = options.importedAt ?? new Date().toISOString();
  const aad = textEncoder.encode(id);

  // 1. Empreinte d'intégrité du contenu original
  const sha256Plaintext = await sha256Hex(fileBuffer);

  // 2. Chiffrement des métadonnées sensibles avec IV unique
  const metaIv = randomBytes(IV_LENGTH_BYTES);
  const metaBytes = textEncoder.encode(JSON.stringify(metadata));
  const encryptedMetaBuffer = await globalThis.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: new Uint8Array(metaIv),
      additionalData: aad,
    },
    dek,
    metaBytes
  );

  // 3. Chiffrement du contenu binaire avec IV unique
  const contentIv = randomBytes(IV_LENGTH_BYTES);
  const encryptedContent = await globalThis.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: new Uint8Array(contentIv),
      additionalData: aad,
    },
    dek,
    fileBuffer
  );

  // 4. Empreinte d'intégrité du bloc chiffré (IV + ciphertext)
  const cipherBytes = new Uint8Array(encryptedContent);
  const combinedForHash = new Uint8Array(contentIv.byteLength + cipherBytes.byteLength);
  combinedForHash.set(contentIv, 0);
  combinedForHash.set(cipherBytes, contentIv.byteLength);
  const sha256Ciphertext = await sha256Hex(combinedForHash);

  return {
    id,
    category: options.category,
    importedAt,
    encryptedSize: encryptedContent.byteLength,
    metaIvB64: arrayBufferToBase64(metaIv.buffer as ArrayBuffer),
    encryptedMetaB64: arrayBufferToBase64(encryptedMetaBuffer),
    contentIvB64: arrayBufferToBase64(contentIv.buffer as ArrayBuffer),
    encryptedContent,
    sha256Plaintext,
    sha256Ciphertext,
    protectionStatus: 'AES-256-GCM',
  };
}

/**
 * Déchiffre uniquement les métadonnées sensibles d'un fichier après authentification.
 */
export async function decryptFileMetadata(
  dek: CryptoKey,
  envelope: Pick<EncryptedFileEnvelope, 'id' | 'metaIvB64' | 'encryptedMetaB64'>
): Promise<DecryptedFileMetadata> {
  const aad = textEncoder.encode(envelope.id);
  const metaIv = new Uint8Array(base64ToArrayBuffer(envelope.metaIvB64));
  const encryptedMeta = base64ToArrayBuffer(envelope.encryptedMetaB64);

  const decryptedMetaBuffer = await globalThis.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: metaIv,
      additionalData: aad,
    },
    dek,
    encryptedMeta
  );

  const jsonText = textDecoder.decode(decryptedMetaBuffer);
  return JSON.parse(jsonText) as DecryptedFileMetadata;
}

/**
 * Vérifie l'intégrité et déchiffre le contenu binaire d'un fichier protégé.
 */
export async function decryptFileContent(
  dek: CryptoKey,
  envelope: EncryptedFileEnvelope
): Promise<ArrayBuffer> {
  const aad = textEncoder.encode(envelope.id);
  const contentIv = new Uint8Array(base64ToArrayBuffer(envelope.contentIvB64));
  const cipherBytes = new Uint8Array(envelope.encryptedContent);

  // Vérification de l'intégrité du paquet chiffré avant déchiffrement
  const combinedForHash = new Uint8Array(contentIv.byteLength + cipherBytes.byteLength);
  combinedForHash.set(contentIv, 0);
  combinedForHash.set(cipherBytes, contentIv.byteLength);
  const currentCipherHash = await sha256Hex(combinedForHash);

  if (currentCipherHash !== envelope.sha256Ciphertext) {
    throw new Error('Échec de vérification d’intégrité : les données chiffrées ont été altérées.');
  }

  const decryptedBuffer = await globalThis.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: contentIv,
      additionalData: aad,
    },
    dek,
    envelope.encryptedContent
  );

  // Vérification de l'empreinte SHA-256 du fichier déchiffré
  const decryptedHash = await sha256Hex(decryptedBuffer);
  if (decryptedHash !== envelope.sha256Plaintext) {
    throw new Error('Échec de vérification d’intégrité : empreinte SHA-256 non conforme.');
  }

  return decryptedBuffer;
}

/**
 * Sérialise un fichier chiffré pour stockage/export JSON (aucune donnée en clair).
 */
export function serializeEncryptedFile(
  envelope: EncryptedFileEnvelope
): SerializedEncryptedFileEnvelope {
  return {
    id: envelope.id,
    category: envelope.category,
    importedAt: envelope.importedAt,
    encryptedSize: envelope.encryptedSize,
    metaIvB64: envelope.metaIvB64,
    encryptedMetaB64: envelope.encryptedMetaB64,
    contentIvB64: envelope.contentIvB64,
    encryptedContentB64: arrayBufferToBase64(envelope.encryptedContent),
    sha256Plaintext: envelope.sha256Plaintext,
    sha256Ciphertext: envelope.sha256Ciphertext,
    protectionStatus: 'AES-256-GCM',
  };
}

/**
 * Désérialise un fichier chiffré depuis un export JSON.
 */
export function deserializeEncryptedFile(
  serialized: SerializedEncryptedFileEnvelope
): EncryptedFileEnvelope {
  return {
    id: serialized.id,
    category: serialized.category,
    importedAt: serialized.importedAt,
    encryptedSize: serialized.encryptedSize,
    metaIvB64: serialized.metaIvB64,
    encryptedMetaB64: serialized.encryptedMetaB64,
    contentIvB64: serialized.contentIvB64,
    encryptedContent: base64ToArrayBuffer(serialized.encryptedContentB64),
    sha256Plaintext: serialized.sha256Plaintext,
    sha256Ciphertext: serialized.sha256Ciphertext,
    protectionStatus: 'AES-256-GCM',
  };
}

/**
 * Crée une sauvegarde JSON chiffrée scellée par empreinte SHA-256.
 */
export async function buildEncryptedBackupJson(
  config: VaultConfig,
  files: EncryptedFileEnvelope[],
  logs: AuditLogEntry[]
): Promise<EncryptedBackupDocument> {
  const exportedAt = new Date().toISOString();
  const serializedFiles = files.map(serializeEncryptedFile);

  const payloadWithoutDigest = {
    format: 'SECURE_VAULT_PRO_BACKUP' as const,
    schemaVersion: 1,
    exportedAt,
    config,
    files: serializedFiles,
    logs,
  };

  const canonical = JSON.stringify(payloadWithoutDigest);
  const integrityDigest = await sha256Hex(textEncoder.encode(canonical));

  return {
    ...payloadWithoutDigest,
    integrityDigest,
  };
}

/**
 * Analyse et vérifie l'intégrité cryptographique d'un fichier de sauvegarde JSON.
 */
export async function parseAndVerifyBackupJson(
  rawJson: string
): Promise<EncryptedBackupDocument> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Le fichier sélectionné n’est pas un document JSON valide.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Structure de sauvegarde JSON invalide.');
  }

  const doc = parsed as Partial<EncryptedBackupDocument>;
  if (
    doc.format !== 'SECURE_VAULT_PRO_BACKUP' ||
    doc.schemaVersion !== 1 ||
    !doc.config ||
    !Array.isArray(doc.files) ||
    !Array.isArray(doc.logs) ||
    typeof doc.integrityDigest !== 'string' ||
    typeof doc.exportedAt !== 'string'
  ) {
    throw new Error('Ce fichier ne correspond pas à une sauvegarde SECURE VAULT PRO valide.');
  }

  const payloadWithoutDigest = {
    format: doc.format,
    schemaVersion: doc.schemaVersion,
    exportedAt: doc.exportedAt,
    config: doc.config,
    files: doc.files,
    logs: doc.logs,
  };

  const canonical = JSON.stringify(payloadWithoutDigest);
  const expectedDigest = await sha256Hex(textEncoder.encode(canonical));

  if (expectedDigest !== doc.integrityDigest) {
    throw new Error(
      'Échec du contrôle d’intégrité : le fichier de sauvegarde a été modifié ou corrompu.'
    );
  }

  return doc as EncryptedBackupDocument;
}
