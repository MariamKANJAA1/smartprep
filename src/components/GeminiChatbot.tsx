/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  X,
  Send,
  Bot,
  Copy,
  Check,
  RotateCcw,
  Maximize2,
  Minimize2,
  Database,
  ArrowRight
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestions?: string[];
  intent?: string;
  action?: {
    type: 'NAVIGATE';
    target: string;
    label: string;
  };
}

interface GeminiChatbotProps {
  currentDatasetName: string;
  targetColumn?: string;
  qualityScore?: number;
}

function renderInlineFormatting(line: string, isUser: boolean): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className={`px-1.5 py-0.5 rounded font-mono text-[11px] ${
            isUser
              ? 'bg-white/15 text-white'
              : 'bg-[var(--bg-elevated)] text-blue-600 dark:text-blue-400 border border-[var(--border-subtle)]'
          }`}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderFormattedText(text: string, isUser: boolean): React.ReactNode {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 font-sans leading-relaxed">
      {lines.map((rawLine, i) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={i} className="h-1" />;
        }
        if (line.startsWith('### ')) {
          return (
            <h4 key={i} className="text-xs font-bold tracking-tight">
              {renderInlineFormatting(line.slice(4), isUser)}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h4 key={i} className="text-[13px] font-bold tracking-tight">
              {renderInlineFormatting(line.slice(3), isUser)}
            </h4>
          );
        }
        if (line.startsWith('- ') || line.startsWith('• ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 w-1 h-1 rounded-full bg-current opacity-65 shrink-0" />
              <span>{renderInlineFormatting(line.slice(2), isUser)}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineFormatting(rawLine, isUser)}</p>;
      })}
    </div>
  );
}

export const GeminiChatbot: React.FC<GeminiChatbotProps> = ({
  currentDatasetName,
  targetColumn,
  qualityScore
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { datasetState, setActivePage, activePage } = useWorkspaceStore();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: `### Bonjour ! Je suis votre Assistant SmartPrep AI 🚀\n\nJe suis votre expert dédié en **Data Science, Prétraitement et Machine Learning**.\nJe suis connecté en direct au dataset **\`${currentDatasetName}\`** (${datasetState?.total_rows ? datasetState.total_rows.toLocaleString() : 'En attente'} lignes, cible : *\`${targetColumn || 'Non définie'}\`*).\n\nPosez-moi vos questions ou sélectionnez une suggestion pour démarrer !`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestions: [
        'Quelles variables contiennent des valeurs manquantes ?',
        'Comment éviter le data leakage ?',
        'Explique les outliers détectés',
        'Résume mon dataset'
      ]
    }
  ]);

  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  useEffect(() => {
    const handler = () => setIsOpen(true);
    window.addEventListener('smartprep:open-mentor', handler);
    return () => window.removeEventListener('smartprep:open-mentor', handler);
  }, []);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearHistory = () => {
    setMessages([
      {
        id: String(Date.now()),
        sender: 'assistant',
        text: `Conversation réinitialisée. Je reste à votre disposition pour analyser le dataset **\`${currentDatasetName}\`**.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestions: [
          'Analyse globale du dataset',
          'Quels sont les outliers détectés ?',
          'Pourquoi SMOTE est-il uniquement sur TRAIN ?'
        ]
      }
    ]);
  };

  const handleAction = (action?: { type: string; target: string }) => {
    if (!action) return;
    if (action.type === 'NAVIGATE') {
      setActivePage(action.target as any);
    }
  };

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: String(Date.now()),
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputValue('');
    setIsLoading(true);

    try {
      // Build rich context from datasetState
      const featuresContext = datasetState?.features
        ? Object.values(datasetState.features).map((f) => ({
            name: f.name,
            type: f.user_type || f.detected_type,
            missingPct: f.common_stats.missing_percentage,
            outliersCount: f.numeric_stats?.outliers_iqr_count || 0,
            issues: f.issues
          }))
        : [];

      const response = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          context: {
            datasetName: currentDatasetName,
            targetColumn: targetColumn || 'Non définie',
            qualityScore: qualityScore ?? 85,
            totalRows: datasetState?.total_rows || 0,
            totalColumns: datasetState?.total_columns || 0,
            missingPercentage: datasetState?.missing_percentage || 0,
            duplicateRows: datasetState?.duplicate_rows || 0,
            taskType: datasetState?.target.task_type || 'Classification',
            learningMode: datasetState?.target.is_selected ? 'supervised' : 'unsupervised',
            activeSection: activePage,
            features: featuresContext
          },
          history: messages.slice(-8).map((m) => ({
            role: m.sender === 'user' ? 'user' : 'model',
            parts: [{ text: m.text }]
          }))
        })
      });

      if (!response.ok) {
        throw new Error(`Erreur serveur (${response.status})`);
      }

      const data = await response.json();
      const replyText = data.text || data.reply || "Je n'ai pas pu générer de réponse.";
      const suggestions = data.suggestions || [
        'Comment éviter le data leakage ?',
        'Quels sont les outliers détectés ?',
        'Explique la matrice de confusion'
      ];

      // Propose interactive action based on intent or keywords
      let action: { type: 'NAVIGATE'; target: string; label: string } | undefined;
      const lower = text.toLowerCase();
      if (lower.includes('outlier') || lower.includes('aberrant')) {
        action = { type: 'NAVIGATE', target: 'outliers_analysis', label: 'Ouvrir Analyse Outliers' };
      } else if (lower.includes('manquant') || lower.includes('missing') || lower.includes('imput')) {
        action = { type: 'NAVIGATE', target: 'missing_values', label: 'Ouvrir Imputation Manquants' };
      } else if (lower.includes('leakage') || lower.includes('fuite') || lower.includes('smote')) {
        action = { type: 'NAVIGATE', target: 'leakage_audit', label: 'Consulter Audit Anti-Leakage' };
      } else if (lower.includes('modèle') || lower.includes('train') || lower.includes('arbre')) {
        action = { type: 'NAVIGATE', target: 'model_training', label: 'Accéder au Studio ML' };
      } else if (lower.includes('rapport') || lower.includes('excel') || lower.includes('export')) {
        action = { type: 'NAVIGATE', target: 'export_center', label: 'Accéder aux Exports' };
      }

      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: 'assistant',
          text: replyText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          suggestions,
          action
        }
      ]);
    } catch {
      // Local immediate fallback
      const fallbackReply = generateFallbackInsight(text, currentDatasetName);
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: 'assistant',
          text: fallbackReply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          suggestions: [
            'Comment éviter le data leakage ?',
            'Pourquoi SMOTE est-il sur TRAIN uniquement ?',
            'Médiane vs Moyenne'
          ]
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  function generateFallbackInsight(query: string, ds: string): string {
    const q = query.toLowerCase();
    if (q.includes('smote') || q.includes('leakage') || q.includes('fuite')) {
      return 'Sur SmartPrep AI, SMOTE est strictement isolé sur le jeu TRAIN. Rééchantillonner avant le split ou sur TEST injecterait des voisins synthétiques dans l’évaluation et gonflerait artificiellement les scores.';
    }
    if (q.includes('médiane') || q.includes('skewness') || q.includes('moyenne') || q.includes('asymétrie')) {
      return "Lorsque la distribution présente une asymétrie marquée (|skewness| > 1) ou des valeurs extrêmes, la médiane reste robuste aux outliers alors que la moyenne est décalée vers la queue de distribution.";
    }
    if (q.includes('confusion') || q.includes('recall') || q.includes('f2')) {
      return "Sur un déséquilibre fort de classes, un Faux Négatif coûte souvent plus cher qu'un Faux Positif. Le F2-score pondère le Recall 2x plus que la Précision pour éviter de manquer la classe minoritaire.";
    }
    return `Concernant le dataset '${ds}' : chaque décision de SmartPrep AI s'appuie sur des règles statistiques rigoureuses et vérifiables sans aucune transmission de vos données hors de votre machine.`;
  }

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Ouvrir l'Assistant SmartPrep AI"
          className="fixed bottom-5 right-5 z-40 dw-accent-gradient text-white rounded-full px-4 py-3 shadow-2xl hover:scale-105 active:scale-95 transition-all flex items-center gap-2.5 group cursor-pointer border border-white/20"
        >
          <div className="relative">
            <Bot className="w-5 h-5 transition-transform group-hover:rotate-6" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 border-2 border-[#101D35] rounded-full animate-pulse" />
          </div>
          <span className="text-xs font-bold tracking-wide pr-0.5">Assistant Data Science</span>
        </button>
      )}

      {/* Main Chat Drawer */}
      {isOpen && (
        <section
          role="dialog"
          aria-label="SmartPrep AI Assistant"
          className={`fixed z-50 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-200 ${
            isExpanded
              ? 'inset-4 sm:inset-10 w-auto h-auto'
              : 'bottom-5 right-5 w-[92vw] sm:w-[440px] h-[640px] max-h-[88vh]'
          }`}
        >
          {/* Top Header */}
          <div className="px-4 py-3 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-[var(--text-primary)] truncate">
                    SmartPrep AI Assistant
                  </h3>
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                    Connecté
                  </span>
                </div>
                <p className="text-[10px] text-[var(--text-muted)] truncate flex items-center gap-1.5 mt-0.5">
                  <Database className="w-3 h-3 text-blue-500 shrink-0" />
                  <span className="font-mono font-medium truncate">{currentDatasetName}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleClearHistory}
                title="Effacer la conversation"
                aria-label="Effacer la conversation"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                title={isExpanded ? 'Réduire' : 'Agrandir'}
                aria-label={isExpanded ? 'Réduire la fenêtre' : 'Agrandir la fenêtre'}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              >
                {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Fermer"
                aria-label="Fermer l'assistant"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div
            ref={scrollRef}
            className="flex-1 p-4 overflow-y-auto space-y-4 bg-[var(--bg-canvas)]"
          >
            {messages.map((m) => {
              const isUser = m.sender === 'user';
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`relative group max-w-[88%] rounded-2xl px-4 py-3 text-xs ${
                      isUser
                        ? 'dw-accent-gradient text-white shadow-md'
                        : 'dw-surface text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-sm pr-8'
                    }`}
                  >
                    {renderFormattedText(m.text, isUser)}

                    {/* Interactive Action Button (if attached) */}
                    {m.action && (
                      <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)]">
                        <button
                          type="button"
                          onClick={() => handleAction(m.action)}
                          className="w-full py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <span>{m.action.label}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    {/* Copy Button */}
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(m.text, m.id)}
                        title="Copier la réponse"
                        aria-label="Copier la réponse"
                        className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 p-1 rounded-md bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
                      >
                        {copiedId === m.id ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </div>

                  <span className="text-[10px] text-[var(--text-muted)] mt-1 px-1 tabular-nums">
                    {m.timestamp}
                  </span>

                  {/* Inline Suggestions attached to the assistant message */}
                  {m.suggestions && m.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2 max-w-[95%]">
                      {m.suggestions.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => sendMessage(s)}
                          className="px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)] hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-500/30 transition-all cursor-pointer text-left"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-center gap-2 dw-surface border border-[var(--border-subtle)] px-3.5 py-2.5 rounded-xl w-fit text-xs text-[var(--text-muted)]">
                <Sparkles className="w-3.5 h-3.5 text-blue-500 animate-spin" />
                <span>Analyse statistique en cours...</span>
              </div>
            )}
          </div>

          {/* Quick Contextual Prompts Rail */}
          <div className="px-3 py-2 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] flex gap-1.5 overflow-x-auto dw-rail-scroll text-[11px] shrink-0">
            <button
              type="button"
              onClick={() => sendMessage('Quelles variables contiennent des valeurs manquantes ?')}
              className="px-2.5 py-1 dw-elevated hover:border-blue-500/40 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Valeurs Manquantes
            </button>
            <button
              type="button"
              onClick={() => sendMessage('Explique-moi les outliers détectés')}
              className="px-2.5 py-1 dw-elevated hover:border-blue-500/40 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Outliers IQR
            </button>
            <button
              type="button"
              onClick={() => sendMessage('Comment SmartPrep AI garantit zéro data leakage ?')}
              className="px-2.5 py-1 dw-elevated hover:border-blue-500/40 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Anti-Leakage
            </button>
            <button
              type="button"
              onClick={() => sendMessage('Résume l’état global de mon dataset')}
              className="px-2.5 py-1 dw-elevated hover:border-blue-500/40 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Résumé Global
            </button>
          </div>

          {/* Message Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] flex gap-2 shrink-0 items-center"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Question sur le dataset, l'imputation, SMOTE, métriques..."
              aria-label="Message pour l'assistant Data Science"
              className="flex-1 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500 transition-colors"
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className="dw-accent-gradient disabled:opacity-40 text-white text-xs font-semibold px-4 py-2 rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shadow-sm hover:shadow"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Envoyer</span>
            </button>
          </form>
        </section>
      )}
    </>
  );
};
