/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Professional Modern SaaS Topbar
 */

import React from 'react';
import { Menu, Sun, Moon, Upload, Database, Search, X } from 'lucide-react';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { getPageMeta } from './AppSidebar';

export const Topbar: React.FC = () => {
  const {
    activePage,
    setActivePage,
    setMobileNavOpen,
    datasetState,
    theme,
    toggleTheme,
    globalSearch,
    setGlobalSearch
  } = useWorkspaceStore();

  const meta = getPageMeta(activePage);
  const statusLabel = datasetState?.models.length
    ? 'Modèles évalués'
    : datasetState?.processed_train_data
    ? 'Prétraité (Train/Test)'
    : datasetState
    ? 'Profilé'
    : 'En attente de dataset';

  return (
    <header className="sticky top-0 z-30 h-16 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] px-4 sm:px-6 flex items-center justify-between gap-4 shadow-xs">
      {/* Zone 1: Mobile trigger + Section Identity */}
      <div className="flex items-center gap-3.5 min-w-0">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Ouvrir la navigation"
          className="lg:hidden p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0 transition-colors"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-sans text-sm sm:text-base font-bold text-[var(--text-primary)] truncate tracking-tight">
            {meta.label}
          </span>

          {datasetState && (
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-[var(--border-subtle)] min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                <Database className="w-3 h-3 text-blue-500 shrink-0" />
                <span className="truncate max-w-[160px] lg:max-w-[200px]">{datasetState.name}</span>
                <span className="text-[var(--text-muted)] shrink-0">({datasetState.total_rows.toLocaleString()} lig.)</span>
              </span>

              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/15 whitespace-nowrap">
                {statusLabel}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Zone 2: Search + Actions */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="relative hidden md:block w-48 lg:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Rechercher une variable..."
            aria-label="Rechercher une variable"
            className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500 transition-colors"
          />
          {globalSearch && (
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              aria-label="Effacer la recherche"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setActivePage('import_dataset')}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--border-subtle)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          <span>Charger</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
          title={theme === 'dark' ? 'Mode Clair' : 'Mode Sombre'}
          className="p-2 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
