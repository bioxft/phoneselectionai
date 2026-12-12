import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { PHONES_CATALOG } from './src/data/phones.ts';
import { formatPrice, getDisplayPhoneName, selectCandidatePhones } from './src/utils/recommender.ts';
import type { CurrencyCode, PriorityMode } from './src/types/phone.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractReadableApiError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
  } catch {
    // not JSON
  }
  return raw;
}

function isTransientError(error: unknown): boolean {
  const msg = extractReadableApiError(error).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('temporarily') ||
    msg.includes('429')
  );
}

async function withGeminiRetry<T>(
  runPrimary: (model: string, useThinkingLow: boolean) => Promise<T>
): Promise<T> {
  const attempts: Array<{ model: string; thinkingLow: boolean; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', thinkingLow: true, delayMs: 0 },
    { model: 'gemini-4-hydrogen', thinkingLow: true, delayMs: 600 },
    { model: 'gemini-3.5-flash-lite', thinkingLow: false, delayMs: 400 },
  ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((r) => setTimeout(r, attempt.delayMs));
    }
    try {
      return await runPrimary(attempt.model, attempt.thinkingLow);
    } catch (err) {
      lastError = err;
      if (!isTransientError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/recommend', async (req, res) => {
    try {
      const {
        minBudget,
        maxBudget,
        currency = 'INR',
        priority = 'all-rounder',
      } = req.body as {
        minBudget: number;
        maxBudget: number;
        currency: CurrencyCode;
        priority: PriorityMode;
      };

      if (
        typeof minBudget !== 'number' ||
        typeof maxBudget !== 'number' ||
        Number.isNaN(minBudget) ||
        Number.isNaN(maxBudget)
      ) {
        res.status(400).json({ error: 'Invalid budget range provided.' });
        return;
      }

      const validCurrency: CurrencyCode = currency === 'USD' ? 'USD' : 'INR';
      const validPriority: PriorityMode = (
        ['all-rounder', 'pro-camera', 'heavy-gaming', 'battery-beast', 'compact-clean'] as PriorityMode[]
      ).includes(priority)
        ? priority
        : 'all-rounder';

      const low = Math.min(minBudget, maxBudget);
      const high = Math.max(minBudget, maxBudget);

      const candidates = selectCandidatePhones(
        PHONES_CATALOG,
        low,
        high,
        validCurrency,
        validPriority,
        5
      );

      const candidateCatalogSummary = candidates.map((phone) => ({
        id: phone.id,
        name: getDisplayPhoneName(phone.brand, phone.name),
        price: formatPrice(validCurrency === 'INR' ? phone.basePriceInr : phone.basePriceUsd, validCurrency),
        specs: phone.specs,
        baseScores: phone.scores,
        pros: phone.pros,
        cons: phone.cons,
        bestFor: phone.bestFor,
      }));

      const priorityLabels: Record<PriorityMode, string> = {
        'all-rounder': 'All-Rounder (Best in Everything)',
        'pro-camera': 'Pro Camera & Optics',
        'heavy-gaming': 'Heavy Gaming & Sustained Frame Rates',
        'battery-beast': 'Battery Beast & Fast Charging',
        'compact-clean': 'Compact Ergonomics & Clean Software UI',
      };

      const ai = getAiClient();
      const prompt = `You are PhoneMatch AI's senior hardware analyst.
User parameters:
- Budget Range: ${formatPrice(low, validCurrency)} to ${formatPrice(high, validCurrency)} (${validCurrency})
- Primary Priority: ${priorityLabels[validPriority]}

Candidate Smartphones in or closest to this budget (ONLY pick phoneId values from this exact list):
${JSON.stringify(candidateCatalogSummary, null, 2)}

Select:
1. Exactly ONE #1 Overall Winner ("winner") that delivers the strongest value and capability match for the user's priority and budget. Explain specifically WHY it beats the other candidates across display, processor, camera, battery, and software longevity. Keep verdict fields crisp and direct.
2. Either 2 or 3 strong runners-up ("runnersUp") from the candidate list (distinct phoneId values, none matching the winner).
3. All scores must be numbers from 1.0 to 10.0 (one decimal place).`;

      const response = await withGeminiRetry((model, thinkingLow) =>
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            ...(thinkingLow
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are an authoritative, concise smartphone hardware analyst. Never invent phone IDs outside the provided candidate list. Return clean, factual JSON.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                budgetBracketLabel: { type: Type.STRING },
                analysisSummary: { type: Type.STRING },
                winner: {
                  type: Type.OBJECT,
                  properties: {
                    phoneId: { type: Type.STRING },
                    verdictHeadline: { type: Type.STRING },
                    verdictExplanation: { type: Type.STRING },
                    categoryReasons: {
                      type: Type.OBJECT,
                      properties: {
                        display: { type: Type.STRING },
                        performance: { type: Type.STRING },
                        camera: { type: Type.STRING },
                        battery: { type: Type.STRING },
                        software: { type: Type.STRING },
                      },
                      required: ['display', 'performance', 'camera', 'battery', 'software'],
                    },
                    scores: {
                      type: Type.OBJECT,
                      properties: {
                        display: { type: Type.NUMBER },
                        performance: { type: Type.NUMBER },
                        camera: { type: Type.NUMBER },
                        battery: { type: Type.NUMBER },
                        value: { type: Type.NUMBER },
                      },
                      required: ['display', 'performance', 'camera', 'battery', 'value'],
                    },
                    pros: { type: Type.ARRAY, items: { type: Type.STRING } },
                    cons: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: [
                    'phoneId',
                    'verdictHeadline',
                    'verdictExplanation',
                    'categoryReasons',
                    'scores',
                    'pros',
                    'cons',
                  ],
                },
                runnersUp: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      phoneId: { type: Type.STRING },
                      tagline: { type: Type.STRING },
                      whyRunnerUp: { type: Type.STRING },
                      scores: {
                        type: Type.OBJECT,
                        properties: {
                          display: { type: Type.NUMBER },
                          performance: { type: Type.NUMBER },
                          camera: { type: Type.NUMBER },
                          battery: { type: Type.NUMBER },
                          value: { type: Type.NUMBER },
                        },
                        required: ['display', 'performance', 'camera', 'battery', 'value'],
                      },
                      pros: { type: Type.ARRAY, items: { type: Type.STRING } },
                      cons: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['phoneId', 'tagline', 'whyRunnerUp', 'scores', 'pros', 'cons'],
                  },
                },
              },
              required: ['budgetBracketLabel', 'analysisSummary', 'winner', 'runnersUp'],
            },
          },
        })
      );

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty recommendation response.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const validIds = new Set(candidates.map((c) => c.id));
      if (!validIds.has(parsed.winner?.phoneId)) {
        parsed.winner.phoneId = candidates[0].id;
      }
      const usedIds = new Set([parsed.winner.phoneId]);
      parsed.runnersUp = (parsed.runnersUp || []).filter((r: { phoneId: string }) => {
        if (!validIds.has(r.phoneId) || usedIds.has(r.phoneId)) return false;
        usedIds.add(r.phoneId);
        return true;
      });
      if (parsed.runnersUp.length < 2) {
        for (const cand of candidates) {
          if (!usedIds.has(cand.id) && parsed.runnersUp.length < 3) {
            usedIds.add(cand.id);
            parsed.runnersUp.push({
              phoneId: cand.id,
              tagline: cand.tagline,
              whyRunnerUp: `Strong alternative in this bracket excelling in ${cand.bestFor[0].replace('-', ' ')}.`,
              scores: cand.scores,
              pros: cand.pros,
              cons: cand.cons,
            });
          }
        }
      }

      res.json(parsed);
    } catch (error) {
      console.error('Error in /api/recommend:', error);
      res.status(502).json({ error: extractReadableApiError(error) });
    }
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const {
        question,
        currency = 'INR',
        priority = 'all-rounder',
        minBudget,
        maxBudget,
        recommendedPhoneIds = [],
        history = [],
      } = req.body as {
        question: string;
        currency: CurrencyCode;
        priority: PriorityMode;
        minBudget: number;
        maxBudget: number;
        recommendedPhoneIds: string[];
        history: Array<{ role: 'user' | 'assistant'; text: string }>;
      };

      if (!question || typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Please enter a question to ask PhoneMatch AI.' });
        return;
      }

      const contextPhones = recommendedPhoneIds
        .map((id) => PHONES_CATALOG.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
      const allCompactSummary = PHONES_CATALOG.map((p) => ({
        id: p.id,
        name: getDisplayPhoneName(p.brand, p.name),
        price: formatPrice(currency === 'INR' ? p.basePriceInr : p.basePriceUsd, currency),
        processor: p.specs.processor,
        display: p.specs.display,
        camera: p.specs.rearCamera,
        battery: `${p.specs.battery} · ${p.specs.charging}`,
        antutu: p.specs.antutuScore,
        software: p.specs.softwareYears,
      }));

      const winnerContextName = contextPhones[0]
        ? getDisplayPhoneName(contextPhones[0].brand, contextPhones[0].name)
        : 'the top recommended phone';

      const ai = getAiClient();
      const response = await withGeminiRetry((model, thinkingLow) => {
        const chat = ai.chats.create({
          model,
          config: {
            ...(thinkingLow
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction: `You are PhoneMatch AI's Smartphone Advisor. Answer concise, practical, hardware-accurate questions (3–5 sentences max unless comparing specs).
Current user search: ${formatPrice(minBudget || 20000, currency)} - ${formatPrice(maxBudget || 60000, currency)}, Priority: ${priority}.
#1 Overall Winner in view: ${winnerContextName}. If the user asks about "this" or "it" without naming a phone, answer specifically about ${winnerContextName} (and mention runners-up only when helpful).
Currently recommended phones in view (winner first):
${JSON.stringify(contextPhones.map((p) => ({ name: getDisplayPhoneName(p.brand, p.name), specs: p.specs, pros: p.pros, cons: p.cons })), null, 2)}

Full catalog reference for competitor comparisons:
${JSON.stringify(allCompactSummary, null, 2)}`,
          },
          history: history.slice(-6).map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.text }],
          })),
        });
        return chat.sendMessage({ message: question.trim() });
      });

      const answer = response.text;
      if (!answer) {
        res.status(502).json({ error: 'Empty response from Gemini advisor.' });
        return;
      }

      res.json({ answer });
    } catch (error) {
      console.error('Error in /api/chat:', error);
      res.status(502).json({ error: extractReadableApiError(error) });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PhoneMatch AI server running on http://localhost:${PORT}`);
  });
}

startServer();
