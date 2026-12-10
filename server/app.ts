import { generateLocalAssistantInsight } from "./localAssistant";
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Express application factory. Kept free of side effects (no listen, no Vite)
 * so the API can be exercised directly from tests.
 */

import express, { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { predictRecord, PredictionResult } from './predict';
import { SearchEngine, SearchValidationError } from './search';

export const MAX_PREDICT_BATCH = 1000;
export const GEMINI_MODEL = 'gemini-3.8-flash';

/** Minimal chat surface we rely on — lets tests inject a fake Gemini client. */
export interface ChatClient {
  chats: {
    create(params: {
      model: string;
      config?: { systemInstruction?: string };
      history?: ChatTurn[];
    }): { sendMessage(params: { message: string }): Promise<{ text?: string }> };
  };
}

export interface ChatTurn {
  role: 'user' | 'model';
  parts: { text: string }[];
}

export interface AppOptions {
  aiClient?: ChatClient | null;
}

export function createGeminiClient(apiKey: string | undefined): ChatClient | null {
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
  }) as unknown as ChatClient;
}

/** Normalises the various accepted /api/predict payload shapes into a record list. */
export function extractRecords(body: unknown): Record<string, unknown>[] {
  if (Array.isArray(body)) return body;
  if (!body || typeof body !== 'object') return [];
  const b = body as Record<string, unknown>;
  if (Array.isArray(b.records)) return b.records as Record<string, unknown>[];
  if (b.data && typeof b.data === 'object' && !Array.isArray(b.data)) return [b.data as Record<string, unknown>];
  if (b.record && typeof b.record === 'object' && !Array.isArray(b.record)) return [b.record as Record<string, unknown>];
  return [];
}

/**
 * Keeps only well-formed history turns and drops leading model turns:
 * Gemini requires a conversation history to start with a user turn.
 */
export function sanitizeHistory(history: unknown, maxTurns = 10): ChatTurn[] {
  if (!Array.isArray(history)) return [];
  const turns = history
    .filter(
      (t): t is ChatTurn =>
        !!t &&
        (t.role === 'user' || t.role === 'model') &&
        Array.isArray(t.parts) &&
        t.parts.length > 0 &&
        t.parts.every((p: unknown) => !!p && typeof (p as { text?: unknown }).text === 'string')
    )
    .slice(-maxTurns)
    .map((t) => ({ role: t.role, parts: t.parts.map((p) => ({ text: p.text.slice(0, 4000) })) }));
  while (turns.length > 0 && turns[0].role !== 'user') turns.shift();
  return turns;
}

export function buildSystemInstruction(context: {
  datasetName?: string;
  targetColumn?: string;
  qualityScore?: number;
} = {}): string {
  return `Tu es le Mentor Senior en Data Science et Machine Learning de l'application SmartPrep AI.
Ton rôle est d'expliquer avec une grande pédagogie et rigueur scientifique :
1. Le diagnostic des variables (distributions asymétriques, outliers IQR, valeurs négatives).
2. Pourquoi une recommandation statistique précise a été proposée (ex: médiane vs moyenne pour le montant avec skewness > 1).
3. Pourquoi SMOTE doit STRICTEMENT être exécuté sur le jeu TRAIN et JAMAIS sur le jeu TEST (prévention absolue du Data Leakage).
4. Pourquoi l'Accuracy est trompeuse sur les datasets déséquilibrés et pourquoi le Recall et le F2-Score sont prioritaires en détection de fraude.
5. L'interprétation de la matrice de confusion.

Contexte actuel :
- Dataset analysé : ${context.datasetName || 'Données structurées'}
- Variable cible : ${context.targetColumn || 'is_fraud'}
- Score de qualité des données : ${context.qualityScore ?? 85}/100

Réponds de manière concise, structurée (puces claires), en français professionnel.`;
}

export function createApp(options: AppOptions = {}) {
  const aiClient = options.aiClient ?? null;
  const searchEngine = new SearchEngine();
  const app = express();

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      service: 'SmartPrep AI ML Production Server',
      version: '1.0.0',
      model_loaded: 'RandomForestClassifier_SMOTENC',
      model_status: 'operational',
      gemini_configured: Boolean(aiClient),
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString()
    });
  });

  app.post('/api/predict', (req: Request, res: Response) => {
    const startTime = Date.now();
    const records = extractRecords(req.body);

    if (records.length === 0) {
      return res.status(400).json({
        error: 'Format de requête invalide : un tableau "records" ou un objet "data" non vide est requis.'
      });
    }
    if (records.length > MAX_PREDICT_BATCH) {
      return res.status(413).json({
        error: `Lot trop volumineux : ${records.length} enregistrements (maximum ${MAX_PREDICT_BATCH}).`
      });
    }
    const badIndex = records.findIndex((r) => !r || typeof r !== 'object' || Array.isArray(r));
    if (badIndex !== -1) {
      return res.status(400).json({
        error: `Enregistrement invalide à l'index ${badIndex} : un objet JSON est attendu.`
      });
    }

    const predictions: (PredictionResult & { index: number })[] = records.map((record, index) => ({
      index,
      ...predictRecord(record)
    }));

    res.json({
      model_id: 'best_random_forest_smotenc',
      model_name: 'Forêt Aléatoire avec SMOTENC',
      model_version: '1.0.0',
      predictions,
      total_records: records.length,
      overall_latency_ms: Date.now() - startTime
    });
  });

  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    const { message, context, history } = req.body ?? {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message requis.' });
    }
    if (message.length > 8000) {
      return res.status(413).json({ error: 'Message trop long (8000 caractères maximum).' });
    }

    if (!aiClient) {
      const insight = generateLocalAssistantInsight(message, context);
      return res.json({
        text: insight.text,
        suggestions: insight.suggestions,
        intent: insight.intent,
        offline: true
      });
    }

    try {
      const chat = aiClient.chats.create({
        model: GEMINI_MODEL,
        config: { systemInstruction: buildSystemInstruction(context) },
        history: sanitizeHistory(history)
      });
      const response = await chat.sendMessage({
        message: `Question de l'étudiant/utilisateur : ${message}`
      });
      res.json({ text: response.text });
    } catch (error: unknown) {
      console.error('Erreur appel Gemini:', error);
      res.status(502).json({
        error: 'Erreur lors de la communication avec Gemini.',
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  app.post('/api/search/index', (req: Request, res: Response) => {
    try {
      const result = searchEngine.upsertSession(req.body);
      res.json({ status: 'indexed', ...result });
    } catch (error: unknown) {
      if (error instanceof SearchValidationError) {
        return res.status(error.status).json({ error: error.message });
      }
      console.error('Erreur indexation recherche:', error);
      res.status(500).json({ error: 'Erreur lors de l’indexation du dataset pour la recherche.' });
    }
  });

  app.get('/api/search', (req: Request, res: Response) => {
    try {
      const payload = searchEngine.executeSearch({
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        sessionId: typeof req.query.sessionId === 'string' ? req.query.sessionId : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        featureType: typeof req.query.featureType === 'string' ? req.query.featureType : undefined,
        sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
        dir: typeof req.query.dir === 'string' ? req.query.dir : undefined,
        page: typeof req.query.page === 'string' ? req.query.page : undefined,
        limit: typeof req.query.limit === 'string' ? req.query.limit : undefined,
        browse: typeof req.query.browse === 'string' ? req.query.browse : undefined
      });
      res.json(payload);
    } catch (error: unknown) {
      if (error instanceof SearchValidationError) {
        return res.status(error.status).json({ error: error.message });
      }
      console.error('Erreur exécution recherche:', error);
      res.status(500).json({ error: 'Erreur interne lors de la recherche.' });
    }
  });

  // Unknown API routes return JSON rather than falling through to the SPA.
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API introuvable.' });
  });

  // Malformed JSON bodies and other errors → JSON response.
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
    res.status(status).json({
      error: err.type === 'entity.parse.failed' ? 'Corps JSON invalide.' : 'Erreur interne du serveur.'
    });
  });

  return app;
}
