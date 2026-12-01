import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import type { ThemeMode } from '../types/vault';
import {
  evaluatePasswordStrength,
  formatDigitalClock,
  formatFrenchLongDate,
} from '../utils/fileUtils';
import { VaultLogo } from './VaultLogo';

interface LoginScreenProps {
  defaultUsername: string;
  mustForcePasswordChange: boolean;
  isLockedSession: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticate: (username: string, password: string) => Promise<{ requirePasswordChange: boolean }>;
  onCompleteFirstPasswordChange: (newPassword: string) => Promise<void>;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  defaultUsername,
  mustForcePasswordChange,
  isLockedSession,
  theme,
  onToggleTheme,
  onAuthenticate,
  onCompleteFirstPasswordChange,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [username, setUsername] = useState<string>(defaultUsername || 'admin');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // État pour l'étape obligatoire de remplacement du mot de passe initial
  const [step, setStep] = useState<'login' | 'force-change'>('login');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const strength = evaluatePasswordStrength(newPassword);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!username.trim()) {
      setErrorMessage('Veuillez saisir votre nom d’utilisateur.');
      return;
    }
    if (!password) {
      setErrorMessage('Veuillez saisir votre mot de passe.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await onAuthenticate(username.trim(), password);
      if (result.requirePasswordChange) {
        setStep('force-change');
        setPassword('');
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Identifiants incorrects.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForceChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (newPassword === '0000') {
      setErrorMessage(
        'Le nouveau mot de passe doit être différent du mot de passe initial (0000).'
      );
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('Le mot de passe personnel doit contenir au moins 8 caractères.');
      return;
    }
    if (strength.score < 2) {
      setErrorMessage(
        'Mot de passe trop faible. Combinez lettres, chiffres et caractères spéciaux.'
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onCompleteFirstPasswordChange(newPassword);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer le nouveau mot de passe.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-[#070d1a] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Barre supérieure discrète avec horloge en temps réel et bouton thème */}
      <header className="w-full px-6 py-4 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 backdrop-blur-xs">
        <div className="flex items-center gap-3 min-w-0">
          <VaultLogo size="sm" />
          <span className="font-display font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            SECURE VAULT PRO
          </span>
        </div>

        <div className="flex items-center gap-5 shrink-0">
          <div className="hidden sm:flex items-center gap-3 text-right">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {formatFrenchLongDate(now)}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <time
              dateTime={now.toISOString()}
              className="font-mono text-sm font-semibold tabular-nums text-blue-700 dark:text-blue-400"
            >
              {formatDigitalClock(now)}
            </time>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'
            }
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span>Mode clair</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-slate-600" />
                <span>Mode sombre</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Zone centrale */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1526] shadow-xl">
          {/* Panneau d'identité sécurité (bleu nuit / bleu électrique) */}
          <div className="lg:col-span-5 bg-[#0b152b] text-white p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
            <div>
              <div className="mb-6">
                <VaultLogo size="lg" />
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white text-balance">
                SECURE VAULT PRO
              </h1>
              <p className="text-sm text-blue-200/90 mt-2 leading-relaxed">
                Protection et confidentialité de vos fichiers.
              </p>

              {/* Horloge temps réel visible sur mobile et desktop */}
              <div className="mt-8 pt-6 border-t border-white/10">
                <p className="text-xs text-slate-400">Horloge système</p>
                <p className="font-mono text-2xl font-semibold tabular-nums text-blue-300 mt-1">
                  {formatDigitalClock(now)}
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  {formatFrenchLongDate(now)}
                </p>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-white/10 space-y-2.5 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Chiffrement local AES-256-GCM authentifié</span>
              </div>
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Dérivation PBKDF2-SHA-256 (310 000 itérations)</span>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Stockage chiffré persistant sans serveur</span>
              </div>
            </div>
          </div>

          {/* Panneau formulaire d'authentification ou changement de mot de passe initial */}
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            {step === 'login' ? (
              <>
                <div className="mb-6">
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {isLockedSession
                      ? 'Coffre-fort verrouillé'
                      : 'Connexion au coffre-fort'}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    {isLockedSession
                      ? 'Saisissez votre mot de passe pour déverrouiller votre session sécurisée.'
                      : mustForcePasswordChange
                        ? 'Première utilisation : identifiez-vous avec le compte par défaut (admin / 0000).'
                        : 'Authentifiez-vous pour accéder à vos fichiers chiffrés.'}
                  </p>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-sm"
                  >
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <form onSubmit={handleLoginSubmit} className="space-y-5" noValidate>
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Nom d’utilisateur
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-username"
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-600 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Mot de passe
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Saisissez votre mot de passe"
                        className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-600 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? 'Masquer le mot de passe'
                            : 'Afficher le mot de passe'
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {mustForcePasswordChange && !isLockedSession && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Identifiant initial : <span className="font-mono font-medium">admin</span> · Code initial :{' '}
                      <span className="font-mono font-medium">0000</span> (remplacement exigé après connexion).
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 whitespace-nowrap"
                  >
                    {isSubmitting ? 'Vérification cryptographique…' : 'Se connecter'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="mb-5">
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    Définissez votre mot de passe personnel
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    Lors de votre première connexion, le code initial doit obligatoirement être remplacé par un mot de passe robuste qui protègera vos clés AES-256.
                  </p>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-sm"
                  >
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <form onSubmit={handleForceChangeSubmit} className="space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="new-personal-password"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Nouveau mot de passe personnel
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="new-personal-password"
                        type={showNewPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 8 caractères"
                        className="w-full pl-10 pr-12 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={
                          showNewPassword
                            ? 'Masquer le nouveau mot de passe'
                            : 'Afficher le nouveau mot de passe'
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {/* Indicateur de robustesse */}
                    <div className="mt-2.5">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-slate-500 dark:text-slate-400">
                          Robustesse du mot de passe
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
                          <span>Majuscules & minuscules</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Check
                            className={`w-3.5 h-3.5 ${
                              strength.checks.hasNumber
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-300 dark:text-slate-700'
                            }`}
                          />
                          <span>Au moins un chiffre</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Check
                            className={`w-3.5 h-3.5 ${
                              strength.checks.hasSpecial
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-300 dark:text-slate-700'
                            }`}
                          />
                          <span>Caractère spécial</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="confirm-personal-password"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Confirmer le nouveau mot de passe
                    </label>
                    <input
                      id="confirm-personal-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Répétez votre mot de passe"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors whitespace-nowrap"
                  >
                    {isSubmitting
                      ? 'Chiffrement des clés…'
                      : 'Enregistrer et ouvrir le coffre-fort'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Pied de page obligatoire */}
      <footer className="w-full px-6 py-4 text-center border-t border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-400">
        <span>SECURE VAULT PRO</span>
        <span aria-hidden="true" className="mx-2">
          ·
        </span>
        <span className="font-medium text-slate-800 dark:text-slate-200">
          Conçu / Designed by ABDELHAKEM Lamine
        </span>
      </footer>
    </div>
  );
};
