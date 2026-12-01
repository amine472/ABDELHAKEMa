import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  Download,
  Eye,
  File as FileIcon,
  FileSpreadsheet,
  FileText,
  FolderUp,
  Image as ImageIcon,
  Lock,
  Search,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { FileCategory, MenuRoute, VaultFileItem } from '../types/vault';
import {
  formatBytes,
  formatFrenchDateTime,
  getCategoryLabel,
  getDetailedFormatLabel,
  isFolderPickerSupported,
} from '../utils/fileUtils';
import { ConfirmModal } from './ConfirmModal';

interface FilesViewProps {
  route: MenuRoute;
  files: VaultFileItem[];
  operationProgress: {
    active: boolean;
    label: string;
    current: number;
    total: number;
    percent: number;
  };
  onImportFiles: (files: { file: File; relativePath?: string }[]) => Promise<void>;
  onExportFile: (file: VaultFileItem) => Promise<void>;
  onPreviewFile: (
    file: VaultFileItem
  ) => Promise<{ url: string; mimeType: string; textContent?: string } | null>;
  onDeleteFile: (file: VaultFileItem) => Promise<void>;
}

const ROUTE_DEFAULT_CATEGORY: Partial<Record<MenuRoute, FileCategory>> = {
  images: 'images',
  pdf: 'pdf',
  office: 'office',
  archives: 'archives',
  others: 'others',
};

const FILTER_TABS: { id: 'all' | FileCategory; label: string }[] = [
  { id: 'all', label: 'Toutes catégories' },
  { id: 'images', label: 'Images' },
  { id: 'pdf', label: 'Documents PDF' },
  { id: 'office', label: 'Office' },
  { id: 'archives', label: 'Archives' },
  { id: 'others', label: 'Autres' },
];

async function collectDroppedFiles(
  dataTransfer: DataTransfer
): Promise<{ file: File; relativePath?: string }[]> {
  const results: { file: File; relativePath?: string }[] = [];

  const readEntry = async (entry: FileSystemEntry, prefix = ''): Promise<void> => {
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry;
      const file = await new Promise<File>((resolve, reject) => {
        fileEntry.file(resolve, reject);
      });
      results.push({
        file,
        relativePath: prefix ? `${prefix}/${file.name}` : undefined,
      });
    } else if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry;
      const reader = dirEntry.createReader();
      const entries = await new Promise<FileSystemEntry[]>((resolve, reject) => {
        const all: FileSystemEntry[] = [];
        const readBatch = () => {
          reader.readEntries((batch) => {
            if (batch.length === 0) resolve(all);
            else {
              all.push(...batch);
              readBatch();
            }
          }, reject);
        };
        readBatch();
      });
      for (const child of entries) {
        await readEntry(child, prefix ? `${prefix}/${entry.name}` : entry.name);
      }
    }
  };

  if (dataTransfer.items && dataTransfer.items.length > 0) {
    const items = Array.from(dataTransfer.items);
    const entries = items
      .map((item) => item.webkitGetAsEntry?.())
      .filter((entry): entry is FileSystemEntry => Boolean(entry));

    if (entries.length > 0) {
      for (const entry of entries) {
        await readEntry(entry);
      }
      return results;
    }
  }

  for (const file of Array.from(dataTransfer.files)) {
    results.push({ file });
  }
  return results;
}

export const FilesView: React.FC<FilesViewProps> = ({
  route,
  files,
  operationProgress,
  onImportFiles,
  onExportFile,
  onPreviewFile,
  onDeleteFile,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFilter, setSelectedFilter] = useState<'all' | FileCategory>('all');
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [fileToDelete, setFileToDelete] = useState<VaultFileItem | null>(null);
  const [previewData, setPreviewData] = useState<{
    file: VaultFileItem;
    url: string;
    mimeType: string;
    textContent?: string;
  } | null>(null);

  const folderSupported = useMemo(() => isFolderPickerSupported(), []);
  const lockedCategory = ROUTE_DEFAULT_CATEGORY[route];

  const effectiveCategory = lockedCategory ?? selectedFilter;

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files.filter((item) => {
      if (effectiveCategory !== 'all' && item.category !== effectiveCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.metadata.name.toLowerCase().includes(q) ||
        item.metadata.extension.toLowerCase().includes(q) ||
        getCategoryLabel(item.category).toLowerCase().includes(q)
      );
    });
  }, [files, effectiveCategory, searchQuery]);

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (!selected || selected.length === 0) return;
    const list = Array.from(selected).map((file) => ({
      file,
      relativePath:
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || undefined,
    }));
    e.target.value = '';
    await onImportFiles(list);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const collected = await collectDroppedFiles(e.dataTransfer);
    if (collected.length > 0) {
      await onImportFiles(collected);
    }
  };

  const handleOpenPreview = async (file: VaultFileItem) => {
    const result = await onPreviewFile(file);
    if (result) {
      setPreviewData({ file, ...result });
    }
  };

  const handleClosePreview = () => {
    if (previewData?.url) {
      URL.revokeObjectURL(previewData.url);
    }
    setPreviewData(null);
  };

  const renderCategoryIcon = (category: FileCategory) => {
    switch (category) {
      case 'images':
        return <ImageIcon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />;
      case 'pdf':
        return <FileText className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />;
      case 'office':
        return <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
      case 'archives':
        return <Archive className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />;
      default:
        return <FileIcon className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />;
    }
  };

  const canPreviewInApp = (file: VaultFileItem) => {
    const ext = file.metadata.extension.toLowerCase();
    return (
      file.category === 'images' ||
      ext === 'pdf' ||
      ['txt', 'csv', 'json', 'md', 'log', 'xml'].includes(ext)
    );
  };

  return (
    <div className="space-y-6">
      {/* Zone d'importation par glisser-déposer et boutons d'ajout */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 transition-colors ${
          isDragOver
            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0f172a]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 shrink-0">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                Importer et chiffrer vos fichiers
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Glissez-déposez vos fichiers ou sélectionnez-les ci-contre. Tous formats pris en charge : images, PDF, Office, archives, audio, vidéo et binaires.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
              aria-label="Sélecteur de fichiers multiples"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Ajouter des fichiers</span>
            </button>

            {folderSupported && (
              <>
                <input
                  ref={folderInputRef}
                  type="file"
                  multiple
                  webkitdirectory=""
                  onChange={handleFileInputChange}
                  className="hidden"
                  aria-label="Sélecteur de dossier"
                />
                <button
                  type="button"
                  onClick={() => folderInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderUp className="w-4 h-4" />
                  <span>Ajouter un dossier</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Barre de progression cryptographique */}
        {operationProgress.active && (
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              <span className="truncate">{operationProgress.label}</span>
              <span className="font-mono tabular-nums shrink-0 ml-4">
                {operationProgress.current} / {operationProgress.total} ·{' '}
                {operationProgress.percent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={operationProgress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
            >
              <div
                className="h-full bg-blue-600 transition-all duration-150"
                style={{ width: `${operationProgress.percent}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Barre de recherche instantanée et filtrage par catégorie */}
      <section className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher par nom, extension ou catégorie…"
              aria-label="Rechercher un fichier dans le coffre-fort"
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {!lockedCategory && (
            <div
              role="group"
              aria-label="Filtrer par catégorie"
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 overflow-x-auto"
            >
              {FILTER_TABS.map((tab) => {
                const active = selectedFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Tableau des fichiers protégés */}
        {filteredFiles.length === 0 ? (
          <div className="p-12 text-center">
            <Lock className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {files.length === 0
                ? 'Aucun fichier protégé dans cet espace'
                : 'Aucun fichier ne correspond à votre recherche'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {files.length === 0
                ? 'Utilisez les boutons ci-dessus ou glissez-déposez des fichiers pour les chiffrer.'
                : 'Modifiez votre terme de recherche ou sélectionnez une autre catégorie.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/50">
                  <th className="py-3 px-4">Nom du fichier</th>
                  <th className="py-3 px-4">Extension</th>
                  <th className="py-3 px-4 text-right">Taille</th>
                  <th className="py-3 px-4">Date d’importation</th>
                  <th className="py-3 px-4">Protection</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filteredFiles.map((file) => (
                  <tr
                    key={file.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 max-w-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        {renderCategoryIcon(file.category)}
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-white truncate">
                            {file.metadata.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {getDetailedFormatLabel(file.metadata.extension)}
                            {file.metadata.relativePath
                              ? ` · ${file.metadata.relativePath}`
                              : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs uppercase text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      .{file.metadata.extension}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatBytes(file.metadata.size)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatFrenchDateTime(file.importedAt)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>Chiffré {file.protectionStatus}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {canPreviewInApp(file) && (
                          <button
                            type="button"
                            onClick={() => handleOpenPreview(file)}
                            aria-label={`Aperçu de ${file.metadata.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Aperçu</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onExportFile(file)}
                          aria-label={`Restaurer et exporter ${file.metadata.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Exporter</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFileToDelete(file)}
                          aria-label={`Supprimer de façon sécurisée ${file.metadata.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Supprimer</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modale d'aperçu sécurisé en mémoire */}
      {previewData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Aperçu sécurisé de ${previewData.file.metadata.name}`}
        >
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                  {previewData.file.metadata.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Déchiffré temporairement en mémoire vive ·{' '}
                  {formatBytes(previewData.file.metadata.size)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onExportFile(previewData.file)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exporter</span>
                </button>
                <button
                  type="button"
                  onClick={handleClosePreview}
                  aria-label="Fermer l’aperçu sécurisé"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6 bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
              {previewData.file.category === 'images' ? (
                <img
                  src={previewData.url}
                  alt={previewData.file.metadata.name}
                  className="max-w-full max-h-[68vh] object-contain rounded-lg"
                />
              ) : previewData.textContent !== undefined ? (
                <pre className="w-full max-h-[68vh] overflow-auto p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                  {previewData.textContent}
                </pre>
              ) : (
                <iframe
                  title={previewData.file.metadata.name}
                  src={previewData.url}
                  className="w-full h-[68vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modale de suppression sécurisée */}
      <ConfirmModal
        open={Boolean(fileToDelete)}
        title="Confirmer la suppression sécurisée"
        description={
          fileToDelete
            ? `Le fichier chiffré « ${fileToDelete.metadata.name} » sera définitivement effacé du coffre-fort local. Cette opération est irréversible.`
            : ''
        }
        confirmLabel="Supprimer définitivement"
        danger
        onCancel={() => setFileToDelete(null)}
        onConfirm={async () => {
          if (fileToDelete) {
            const target = fileToDelete;
            setFileToDelete(null);
            await onDeleteFile(target);
          }
        }}
      />
    </div>
  );
};
