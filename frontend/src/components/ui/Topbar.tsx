/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Menu, Search, Sun, Moon, Upload } from 'lucide-react';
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
    : 'Aucun dataset';

  return (
    <header className="sticky top-0 z-30 h-14 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Zone 1: Mobile trigger + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          aria-label="Ouvrir la navigation"
          className="lg:hidden p-2 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>

        <nav aria-label="Fil d'Ariane" className="flex items-center gap-2 text-xs min-w-0">
          <span className="text-[var(--text-muted)] hidden sm:inline whitespace-nowrap">
            Workspace
          </span>
          <span className="text-[var(--text-muted)] hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="text-[var(--text-muted)] hidden md:inline whitespace-nowrap">
            {meta.group}
          </span>
          <span className="text-[var(--text-muted)] hidden md:inline" aria-hidden="true">
            /
          </span>
          <span className="font-serif-display text-base font-semibold text-[var(--text-primary)] truncate">
            {meta.label}
          </span>
          {datasetState && (
            <>
              <span className="text-[var(--text-muted)] hidden xl:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-[var(--text-secondary)] hidden xl:inline truncate max-w-[220px]">
                {datasetState.name}
              </span>
              <span className="text-[var(--text-muted)] hidden xl:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-[var(--accent-primary)] font-medium hidden xl:inline whitespace-nowrap">
                {statusLabel}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Zone 2: Global Search (wires directly to feature/page filtering) */}
      <div className="hidden md:flex items-center relative w-64 lg:w-72 shrink-0">
        <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 pointer-events-none" />
        <input
          type="search"
          value={globalSearch}
          onChange={(e) => {
            setGlobalSearch(e.target.value);
            if (
              e.target.value.trim().length > 0 &&
              activePage !== 'feature_explorer' &&
              activePage !== 'data_profiling' &&
              activePage !== 'recommendations'
            ) {
              setActivePage('feature_explorer');
            }
          }}
          placeholder="Rechercher une variable..."
          aria-label="Rechercher une variable"
          className="w-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
        />
      </div>

      {/* Zone 3: Theme Toggle & Primary Quick Import */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-[var(--status-warning)]" />
              <span className="hidden sm:inline">Clair</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="hidden sm:inline">Sombre</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActivePage('import_dataset')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold dw-accent-gradient text-white hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Importer</span>
        </button>
      </div>
    </header>
  );
};
