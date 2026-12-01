import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEncryptedBackupJson,
  createVaultKeySet,
  decryptFileContent,
  decryptFileMetadata,
  deserializeEncryptedFile,
  encryptFileForVault,
  parseAndVerifyBackupJson,
  unwrapDekWithPassword,
  wrapDekWithPassword,
} from './vaultCrypto';
import type { VaultConfig } from '../types/vault';

test('AES-256-GCM + PBKDF2-SHA-256 round-trip encryption, unique IVs, and password re-wrap', async () => {
  const { dek, keyConfig } = await createVaultKeySet('0000');

  const sampleText = 'Document confidentiel SECURE VAULT PRO - ABDELHAKEM Lamine';
  const payload = new TextEncoder().encode(sampleText).buffer;

  const env1 = await encryptFileForVault(
    dek,
    payload,
    {
      name: 'secret.txt',
      extension: 'txt',
      mimeType: 'text/plain',
      size: payload.byteLength,
    },
    { category: 'office' }
  );

  const env2 = await encryptFileForVault(
    dek,
    payload,
    {
      name: 'secret.txt',
      extension: 'txt',
      mimeType: 'text/plain',
      size: payload.byteLength,
    },
    { category: 'office' }
  );

  // Chaque fichier doit recevoir un vecteur d'initialisation unique
  assert.notEqual(env1.contentIvB64, env2.contentIvB64);
  assert.notEqual(env1.metaIvB64, env2.metaIvB64);

  // Le nom de fichier et le contenu ne doivent pas apparaître en clair dans l'enveloppe
  assert.equal(env1.encryptedMetaB64.includes('secret.txt'), false);

  // Déchiffrement avec la DEK
  const meta = await decryptFileMetadata(dek, env1);
  assert.equal(meta.name, 'secret.txt');
  assert.equal(meta.size, payload.byteLength);

  const decryptedBuf = await decryptFileContent(dek, env1);
  assert.equal(new TextDecoder().decode(decryptedBuf), sampleText);

  // Changement de mot de passe (re-wrapping de la DEK)
  const newKeyConfig = await wrapDekWithPassword(dek, 'MonMotDePasseFort!2026');
  assert.notEqual(newKeyConfig.saltB64, keyConfig.saltB64);

  // L'ancien mot de passe ne doit plus déverrouiller la nouvelle configuration
  await assert.rejects(() => unwrapDekWithPassword('0000', newKeyConfig));

  // Le nouveau mot de passe déverrouille la DEK et déchiffre les fichiers existants
  const unwrappedDek = await unwrapDekWithPassword('MonMotDePasseFort!2026', newKeyConfig);
  const decryptedAfterChange = await decryptFileContent(unwrappedDek, env1);
  assert.equal(new TextDecoder().decode(decryptedAfterChange), sampleText);
});

test('tampered ciphertext and tampered JSON backup fail integrity verification', async () => {
  const { dek, keyConfig } = await createVaultKeySet('VaultPass#2026');
  const data = new Uint8Array([10, 20, 30, 40, 50]).buffer;

  const envelope = await encryptFileForVault(
    dek,
    data,
    {
      name: 'binaire.bin',
      extension: 'bin',
      mimeType: 'application/octet-stream',
      size: data.byteLength,
    },
    { category: 'others' }
  );

  // Altération d'un octet du contenu chiffré
  const tamperedBuf = envelope.encryptedContent.slice(0);
  new Uint8Array(tamperedBuf)[0] ^= 0xff;
  await assert.rejects(() =>
    decryptFileContent(dek, { ...envelope, encryptedContent: tamperedBuf })
  );

  // Sauvegarde JSON chiffrée et vérification d'intégrité
  const config: VaultConfig = {
    id: 'primary',
    username: 'admin',
    keyConfig,
    mustChangePassword: false,
    autoLockMinutes: 5,
    lastBackupAt: null,
    theme: 'dark',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const backupDoc = await buildEncryptedBackupJson(config, [envelope], []);
  const backupStr = JSON.stringify(backupDoc);

  // Aucune donnée en clair ne doit figurer dans la sauvegarde JSON
  assert.equal(backupStr.includes('binaire.bin'), false);

  const verified = await parseAndVerifyBackupJson(backupStr);
  assert.equal(verified.files.length, 1);
  const restoredEnv = deserializeEncryptedFile(verified.files[0]);
  const restoredBytes = await decryptFileContent(dek, restoredEnv);
  assert.deepEqual(new Uint8Array(restoredBytes), new Uint8Array(data));

  // Altération du JSON de sauvegarde
  const tamperedDoc = { ...backupDoc, exportedAt: '2099-01-01T00:00:00.000Z' };
  await assert.rejects(() => parseAndVerifyBackupJson(JSON.stringify(tamperedDoc)));
});
