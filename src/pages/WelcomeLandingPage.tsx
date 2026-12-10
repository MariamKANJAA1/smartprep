/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Full-screen immersive Welcome Landing Page featuring the oversized Dinosaur Mascot face.
 */

import React from 'react';
import { ArrowRight, Play, Database, Sparkles, SlidersHorizontal, GitCompare, FileSpreadsheet, Shield } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

export const WelcomeLandingPage: React.FC = () => {
  const { setWelcomeDismissed, setActivePage } = useWorkspaceStore();

  const handleEnter = () => {
    setWelcomeDismissed(true);
    setActivePage('import_dataset');
  };

  return (
    <div className="fixed inset-0 z-50 w-screen h-screen overflow-hidden bg-[#070D1E] text-white flex flex-col justify-between select-none">
      {/* Background ambient lighting and subtle radial glows */}
      <div
        aria-hidden="true"
        className="absolute -top-40 -left-40 w-[650px] h-[650px] rounded-full pointer-events-none opacity-30"
        style={{
          background: 'radial-gradient(circle, rgba(37, 99, 235, 0.45) 0%, rgba(99, 102, 241, 0.15) 50%, transparent 70%)'
        }}
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-40 -right-40 w-[700px] h-[700px] rounded-full pointer-events-none opacity-25"
        style={{
          background: 'radial-gradient(circle, rgba(99, 102, 241, 0.4) 0%, rgba(37, 99, 235, 0.1) 60%, transparent 70%)'
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-10"
        style={{
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.25) 1px, transparent 1px)',
          backgroundSize: '32px 32px'
        }}
      />

      {/* Top minimal brand header */}
      <header className="relative z-10 px-8 sm:px-14 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/assets/smartprep-head.png"
            alt="SmartPrep Logo"
            className="w-8 h-8 object-contain drop-shadow"
          />
          <div className="flex items-center gap-1.5">
            <span className="font-extrabold text-lg tracking-tight font-sans text-white">
              SmartPrep<span className="text-blue-500">.AI</span>
            </span>
            <span className="text-[10px] font-mono tracking-widest uppercase text-slate-400 px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700/60 ml-2">
              STUDIO DATA SCIENCE
            </span>
          </div>
        </div>

        <div className="text-xs text-slate-400 font-mono hidden sm:block">
          Pipeline Intelligent & Prétraitement ML
        </div>
      </header>

      {/* Main viewport stage: Central/Left composition with Oversized Dinosaur Face */}
      <main className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 px-8 sm:px-14 items-center gap-8 max-w-[1700px] mx-auto w-full">
        {/* Left Side: Welcome message, short intro & Enter action in middle of height */}
        <div className="lg:col-span-6 flex flex-col justify-center space-y-7 py-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-semibold w-fit">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Studio de Prétraitement & Machine Learning</span>
          </div>

          <div className="space-y-4">
            <h1 className="text-4xl sm:text-5xl xl:text-6xl font-black tracking-tight leading-[1.08] text-white font-sans">
              BIENVENUE SUR <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-300 to-indigo-500">
                SMARTPREP AI
              </span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 font-sans leading-relaxed max-w-xl">
              Transformez vos données brutes en données prêtes pour le Machine Learning grâce à une analyse intelligente, des recommandations statistiques et un prétraitement maîtrisé.
            </p>
          </div>

          {/* Action Button: Découvrir SmartPrep AI */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleEnter}
              className="group inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-base shadow-xl shadow-blue-600/30 hover:shadow-blue-500/50 hover:scale-[1.02] active:scale-[0.99] transition-all cursor-pointer"
            >
              <span>Découvrir SmartPrep AI</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          {/* Short capabilities preview pills */}
          <div className="pt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-w-lg text-[11px] text-slate-300">
            <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/60 border border-slate-800">
              <Database className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span className="truncate">Analyse exploratoire</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/60 border border-slate-800">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="truncate">Recommandations</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/60 border border-slate-800">
              <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">Nettoyage & SMOTE</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/60 border border-slate-800">
              <GitCompare className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">Cross Validation</span>
            </div>
            <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/60 border border-slate-800">
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">Export complet</span>
            </div>
          </div>
        </div>

        {/* Right Side: Oversized Dinosaur Mascot Face + Reserved Video Demonstration Area */}
        <div className="lg:col-span-6 relative flex flex-col items-center justify-center">
          {/* OVERSIZED DINOSAUR FACE */}
          <div className="relative w-72 h-72 sm:w-96 sm:h-96 xl:w-[480px] xl:h-[480px] flex items-center justify-center">
            {/* Glowing energy back-circle */}
            <div className="absolute inset-4 rounded-full bg-gradient-to-tr from-blue-600/20 via-indigo-500/20 to-purple-600/30 blur-2xl animate-pulse" />
            
            <img
              src="/assets/smartprep-mascot.png"
              alt="Mascotte Dinosaure SmartPrep AI"
              className="w-full h-full object-contain filter drop-shadow-[0_20px_50px_rgba(37,99,235,0.45)] transform hover:scale-105 transition-transform duration-500"
            />
          </div>

          {/* Reserved Video Demonstration Area */}
          <div className="w-full max-w-md mt-4 p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 backdrop-blur-md shadow-xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600/30 border border-indigo-500/40 text-indigo-400 flex items-center justify-center shadow-inner shrink-0 cursor-pointer hover:bg-indigo-600/50 transition-colors">
                <Play className="w-4 h-4 fill-indigo-400 ml-0.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  Découvrir SmartPrep AI
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  Espace réservé • Démonstration vidéo
                </div>
              </div>
            </div>

            <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 shrink-0">
              Vidéo Demo
            </span>
          </div>
        </div>
      </main>

      {/* Footer minimal info */}
      <footer className="relative z-10 px-8 sm:px-14 py-4 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-500 font-mono">
        <div>SmartPrep AI Studio • Data Preprocessing & AutoML Platform</div>
        <div className="hidden sm:block">Modules 00 à 06 • Architecture Modulaire</div>
      </footer>
    </div>
  );
};
export default WelcomeLandingPage;
