import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  DatabaseBackup,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { evaluatePasswordStrength } from '../utils/fileUtils';
import type { MenuRoute } from '../types/vault';

interface SecuritySettingsViewProps {
  username: string;
  autoLockMinutes: number;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onUpdateAutoLock: (minutes: number) => Promise<void>;
  onLockVault: () => void;
  onLogout: () => void;
  onNavigate: (route: MenuRoute) => void;
}

export const SecuritySettingsView: React.FC<SecuritySettingsViewProps> = ({
  username,
  autoLockMinutes,
  onChangePassword,
  onUpdateAutoLock,
  onLockVault,
  onLogout,
  onNavigate,
}) => {
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPasswords, setShowPasswords] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const strength = evaluatePasswordStrength(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!currentPassword) {
      setErrorMsg('Veuillez saisir votre mot de passe actuel.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (newPassword === '0000') {
      setErrorMsg('Le mot de passe initial (0000) ne peut pas être réutilisé.');
      return;
    }
    if (strength.score < 2) {
      setErrorMsg(
        'Le nouveau mot de passe est trop faible. Ajoutez des chiffres, majuscules ou symboles.'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }

    setIsSaving(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le mot de passe.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Modification du mot de passe */}
      <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <KeyRound className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Modifier le mot de passe maître
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compte actif : <span className="font-mono font-semibold">{username}</span> · Re-chiffrement sécurisé de la clé AES-256.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPasswords((prev) => !prev)}
            aria-label={
              showPasswords
                ? 'Masquer les champs de mot de passe'
                : 'Afficher les champs de mot de passe'
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {showPasswords ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>Masquer</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>Afficher</span>
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-sm"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="sec-current-password"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Mot de passe actuel
            </label>
            <input
              id="sec-current-password"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Saisissez votre mot de passe actuel"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="sec-new-password"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Nouveau mot de passe
            </label>
            <input
              id="sec-new-password"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 caractères robustes"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-600"
            />

            {/* Indicateur de sécurité */}
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-500 dark:text-slate-400">
                  Indicateur de sécurité
                </span>
                <span className={`font-semibold ${strength.colorClass}`}>
                  {strength.label}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((level) => (
                  <div
                    key={level}
                    className={`h-1.5 rounded-full transition-colors ${
                      strength.score >= level
                        ? strength.barColorClass
                        : 'bg-slate-200 dark:bg-slate-800'
                    }`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2.5 text-xs text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Check
                    className={`w-3.5 h-3.5 ${
                      strength.checks.minLength
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                  <span>8 caractères minimum</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check
                    className={`w-3.5 h-3.5 ${
                      strength.checks.hasUpper && strength.checks.hasLower
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                  <span>Majuscules et minuscules</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check
                    className={`w-3.5 h-3.5 ${
                      strength.checks.hasNumber
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                  <span>Chiffres inclus</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check
                    className={`w-3.5 h-3.5 ${
                      strength.checks.hasSpecial
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                  <span>Symbole spécial</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="sec-confirm-password"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Confirmer le nouveau mot de passe
            </label>
            <input
              id="sec-confirm-password"
              type={showPasswords ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirmez le nouveau mot de passe"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            {isSaving
              ? 'Re-chiffrement en cours…'
              : 'Mettre à jour le mot de passe'}
          </button>
        </form>
      </section>

      {/* Verrouillage automatique, session et procédure de récupération */}
      <div className="lg:col-span-5 space-y-6">
        <section className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center gap-3 mb-4">
            <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Verrouillage automatique
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verrouille le coffre et efface la clé de session en mémoire après inactivité.
              </p>
            </div>
          </div>

          <label
            htmlFor="auto-lock-select"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
          >
            Délai d’inactivité autorisé
          </label>
          <select
            id="auto-lock-select"
            value={autoLockMinutes}
            onChange={(e) => onUpdateAutoLock(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-600"
          >
            <option value={1}>1 minute d’inactivité</option>
            <option value={5}>5 minutes d’inactivité</option>
            <option value={15}>15 minutes d’inactivité</option>
            <option value={30}>30 minutes d’inactivité</option>
            <option value={0}>Désactivé (verrouillage manuel uniquement)</option>
          </select>

          <div className="flex flex-wrap items-center gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onLockVault}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Lock className="w-4 h-4" />
              <span>Verrouiller maintenant</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Déconnecter l’utilisateur</span>
            </button>
          </div>
        </section>

        <section className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center gap-3 mb-3">
            <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Sauvegarde & récupération sécurisée
            </h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Comme aucun mot de passe ni aucune clé n’est stocké en clair, la perte de votre mot de passe empêche tout déchiffrement. Exportez régulièrement une sauvegarde JSON chiffrée sur un support externe sécurisé.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('backup')}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <DatabaseBackup className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Accéder à Sauvegarde et restauration</span>
          </button>
        </section>
      </div>
    </div>
  );
};
