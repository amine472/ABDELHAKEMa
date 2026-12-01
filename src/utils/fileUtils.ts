import type { FileCategory, PasswordStrengthResult } from '../types/vault';

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'gif',
  'bmp',
  'webp',
  'svg',
  'ico',
  'tiff',
  'avif',
]);

const PDF_EXTENSIONS = new Set(['pdf']);

const OFFICE_EXTENSIONS = new Set([
  'doc',
  'docx',
  'txt',
  'rtf',
  'odt',
  'xls',
  'xlsx',
  'csv',
  'ods',
  'ppt',
  'pptx',
  'odp',
]);

const ARCHIVE_EXTENSIONS = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz']);

const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'aac', 'flac', 'ogg', 'm4a']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'avi', 'mkv', 'mov', 'webm', 'wmv']);

/**
 * Extrait l'extension normalisée en minuscules sans le point.
 */
export function extractFileExtension(filename: string): string {
  const trimmed = filename.trim();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === trimmed.length - 1) {
    return 'aucune';
  }
  return trimmed.slice(lastDot + 1).toLowerCase();
}

/**
 * Classe un fichier dans l'une des catégories du coffre-fort.
 */
export function categorizeFile(filename: string): FileCategory {
  const ext = extractFileExtension(filename);
  if (IMAGE_EXTENSIONS.has(ext)) return 'images';
  if (PDF_EXTENSIONS.has(ext)) return 'pdf';
  if (OFFICE_EXTENSIONS.has(ext)) return 'office';
  if (ARCHIVE_EXTENSIONS.has(ext)) return 'archives';
  return 'others';
}

/**
 * Retourne le libellé français d'une catégorie de fichier.
 */
export function getCategoryLabel(category: FileCategory): string {
  switch (category) {
    case 'images':
      return 'Images';
    case 'pdf':
      return 'Documents PDF';
    case 'office':
      return 'Documents Office';
    case 'archives':
      return 'Archives';
    case 'others':
      return 'Autres fichiers';
  }
}

/**
 * Retourne une description précise du format (ex: Audio, Vidéo, Image, etc.).
 */
export function getDetailedFormatLabel(extension: string): string {
  const ext = extension.toLowerCase();
  if (IMAGE_EXTENSIONS.has(ext)) return 'Image';
  if (PDF_EXTENSIONS.has(ext)) return 'Document PDF';
  if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) return 'Tableur';
  if (['ppt', 'pptx', 'odp'].includes(ext)) return 'Présentation';
  if (OFFICE_EXTENSIONS.has(ext)) return 'Document texte';
  if (ARCHIVE_EXTENSIONS.has(ext)) return 'Archive compressée';
  if (AUDIO_EXTENSIONS.has(ext)) return 'Fichier audio';
  if (VIDEO_EXTENSIONS.has(ext)) return 'Vidéo';
  return 'Autre format';
}

/**
 * Formate une taille en octets selon les conventions françaises (o, Ko, Mo, Go).
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 o';
  if (bytes < 1024) return `${Math.round(bytes)} o`;
  const units = ['Ko', 'Mo', 'Go', 'To'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toLocaleString('fr-FR', {
    minimumFractionDigits: value < 10 ? 2 : 1,
    maximumFractionDigits: value < 10 ? 2 : 1,
  })} ${units[unitIndex]}`;
}

/**
 * Formate une date ISO en date et heure françaises lisibles.
 */
export function formatFrenchDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Date inconnue';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

/**
 * Formate la date complète du jour en français (ex: mardi 1 décembre 2026).
 */
export function formatFrenchLongDate(date: Date): string {
  const formatted = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

/**
 * Formate l'heure numérique avec les secondes (HH:MM:SS).
 */
export function formatDigitalClock(date: Date): string {
  return new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Évalue la robustesse d'un mot de passe personnel.
 */
export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks = {
    minLength: password.length >= 8,
    hasUpper: /[A-ZÀ-ÖØ-Þ]/.test(password),
    hasLower: /[a-zà-öø-ÿ]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecial: /[^A-Za-z0-9À-ÖØ-öø-ÿ\s]/.test(password),
  };

  let points = 0;
  if (password.length >= 6) points += 1;
  if (checks.minLength) points += 1;
  if (password.length >= 12) points += 1;
  if (checks.hasUpper && checks.hasLower) points += 1;
  if (checks.hasNumber) points += 1;
  if (checks.hasSpecial) points += 1;

  // Pénalité si égal au mot de passe initial par défaut ou suite triviale
  if (password === '0000' || password.length < 4) {
    points = 0;
  }

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (points >= 6) score = 4;
  else if (points >= 4) score = 3;
  else if (points >= 3) score = 2;
  else if (points >= 1) score = 1;

  const map: Record<
    0 | 1 | 2 | 3 | 4,
    {
      label: PasswordStrengthResult['label'];
      colorClass: string;
      barColorClass: string;
    }
  > = {
    0: {
      label: 'Très faible',
      colorClass: 'text-red-600 dark:text-red-400',
      barColorClass: 'bg-red-600',
    },
    1: {
      label: 'Faible',
      colorClass: 'text-orange-600 dark:text-orange-400',
      barColorClass: 'bg-orange-500',
    },
    2: {
      label: 'Moyen',
      colorClass: 'text-amber-600 dark:text-amber-400',
      barColorClass: 'bg-amber-500',
    },
    3: {
      label: 'Fort',
      colorClass: 'text-blue-600 dark:text-blue-400',
      barColorClass: 'bg-blue-600',
    },
    4: {
      label: 'Excellent',
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      barColorClass: 'bg-emerald-600',
    },
  };

  return {
    score,
    ...map[score],
    checks,
  };
}

/**
 * Vérifie si le navigateur prend en charge la sélection de dossier (webkitdirectory).
 */
export function isFolderPickerSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const input = document.createElement('input');
  return 'webkitdirectory' in input;
}
