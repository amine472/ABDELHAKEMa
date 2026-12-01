import React from 'react';
import { Cpu, HardDrive, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { VaultLogo } from './VaultLogo';

export const AboutView: React.FC = () => {
  const specs = [
    {
      icon: Lock,
      title: 'Chiffrement AES-256-GCM',
      text: 'Chaque fichier et ses métadonnées sensibles sont chiffrés individuellement avec un vecteur d’initialisation (IV) aléatoire unique de 96 bits et une étiquette d’authentification GCM.',
    },
    {
      icon: KeyRound,
      title: 'Dérivation PBKDF2-SHA-256',
      text: 'La clé maître de protection est dérivée du mot de passe personnel avec un sel cryptographique aléatoire de 128 bits et 310 000 itérations. Aucun mot de passe n’est jamais enregistré en clair.',
    },
    {
      icon: HardDrive,
      title: 'Stockage local & sauvegarde JSON',
      text: 'Persistance locale autonome via IndexedDB, complétée par des sauvegardes JSON chiffrées scellées par empreinte SHA-256.',
    },
    {
      icon: Cpu,
      title: 'Architecture prête pour Windows EXE',
      text: 'Conception modulaire sans dépendance serveur externe, directement compatible avec un empaquetage bureau Windows (Electron ou Tauri) pour une exécution hors ligne dédiée.',
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <section className="rounded-2xl bg-[#0b152b] text-white p-8 border border-slate-800 flex flex-col sm:flex-row sm:items-center gap-6">
        <VaultLogo size="lg" />
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            SECURE VAULT PRO – Coffre-fort numérique
          </h2>
          <p className="text-sm text-blue-200 mt-1.5 leading-relaxed">
            Solution professionnelle de protection, de chiffrement local et d’archivage sécurisé de fichiers confidentiels.
          </p>
          <p className="text-xs text-slate-300 mt-4 font-medium">
            Conçu / Designed by ABDELHAKEM Lamine
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {specs.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6"
            >
              <div className="flex items-center gap-2.5 mb-2.5">
                <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.text}
              </p>
            </div>
          );
        })}
      </section>

      <section className="rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Note de sécurité sur l’exécution navigateur et bureau
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
              Une application Web standard ne peut pas masquer directement des fichiers sur le système de fichiers Windows ni bloquer l’Explorateur Windows. SECURE VAULT PRO protège donc vos documents à l’intérieur de son propre espace de stockage chiffré isolé (IndexedDB + sauvegardes JSON chiffrées) et permet une exportation maîtrisée après authentification.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
