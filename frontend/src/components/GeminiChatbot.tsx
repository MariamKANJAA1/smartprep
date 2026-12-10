/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, X, Send } from 'lucide-react';
interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

interface GeminiChatbotProps {
  currentDatasetName: string;
  targetColumn?: string;
  qualityScore?: number;
}

export const GeminiChatbot: React.FC<GeminiChatbotProps> = ({
  currentDatasetName,
  targetColumn,
  qualityScore
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'assistant',
      text: `Bonjour. Je suis votre mentor Data Science SmartPrep AI. Je peux expliquer le profilage statistique, les règles d'imputation/encodage, l'isolation SMOTE sans data leakage, ou l'interprétation de la matrice de confusion sur '${currentDatasetName}'.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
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

  
  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: String(Date.now()),
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      })
    };

    setMessages((prev) => [...prev, userMsg]);

    if (!textToSend) setInputValue('');
    setIsLoading(true);

    try {
      const response = await fetch('http://127.0.0.1:5001/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: text,
          conversation_id: conversationId,
          active_section: 'data_science_assistant'
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || `Erreur serveur (${response.status})`);
      }

      setConversationId(data.conversation_id);

      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: 'assistant',
          text: data.reply || "Je n'ai pas reçu de réponse.",
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          })
        }
      ]);

    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Erreur inconnue';

      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: 'assistant',
          text: `Impossible de contacter le chatbot Flask. ${errorMessage}`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
          })
        }
      ]);

    } finally {
      setIsLoading(false);
    }
  };


  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Fermer le mentor Data Science' : 'Ouvrir le mentor Data Science'}
        className="fixed bottom-5 right-5 z-40 dw-accent-gradient text-white rounded-xl px-3.5 py-2.5 shadow-lg hover:opacity-95 transition-opacity cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
      >
        <Sparkles className="w-4 h-4 shrink-0" />
        <span className="text-xs font-semibold hidden sm:inline">Mentor IA</span>
      </button>

      {isOpen && (
        <section
          aria-label="Assistant Mentor Data Science"
          className="fixed bottom-20 right-4 sm:right-5 z-50 w-[94vw] sm:w-[410px] h-[520px] dw-surface rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="bg-[var(--bg-elevated)] px-4 py-3 flex items-center justify-between border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/smartprep-head.png"
                alt="Logo SmartPrep AI"
                referrerPolicy="no-referrer"
                className="w-7 h-7 object-contain shrink-0"
              />
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
                  Mentor Data Science
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  Explicabilité des règles &amp; guidance ML
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Fermer"
              className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 p-4 overflow-y-auto space-y-3 bg-[var(--bg-canvas)]"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'dw-accent-gradient text-white'
                      : 'dw-surface text-[var(--text-primary)]'
                  }`}
                >
                  {m.text}
                </div>
                <span className="text-[10px] text-[var(--text-muted)] mt-1 px-1 tabular-nums">
                  {m.timestamp}
                </span>
              </div>
            ))}
            {isLoading && (
              <div className="text-xs text-[var(--text-muted)] italic dw-surface px-3 py-2 rounded-xl w-fit">
                Analyse en cours...
              </div>
            )}
          </div>

          <div className="px-3 py-2 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] flex gap-1.5 overflow-x-auto text-[11px]">
            <button
              type="button"
              onClick={() => sendMessage('Pourquoi la médiane est-elle recommandée en cas d’asymétrie ?')}
              className="px-2.5 py-1 dw-elevated hover:border-[var(--border-strong)] rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Médiane vs Moyenne
            </button>
            <button
              type="button"
              onClick={() => sendMessage('Pourquoi SMOTE est-il uniquement sur TRAIN ?')}
              className="px-2.5 py-1 dw-elevated hover:border-[var(--border-strong)] rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              SMOTE &amp; Leakage
            </button>
            <button
              type="button"
              onClick={() => sendMessage('Comment interpréter le F2-Score ?')}
              className="px-2.5 py-1 dw-elevated hover:border-[var(--border-strong)] rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              F2 vs Accuracy
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] flex gap-2"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Question sur le preprocessing ou ML..."
              aria-label="Message pour le mentor Data Science"
              className="flex-1 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className="dw-accent-gradient disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-opacity cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
