/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from '@google/genai';
import { db } from '../db/diskDb';
import { Message, Memory } from '../types';

let aiInstance: GoogleGenAI | null = null;

// Lazy initialization of GoogleGenAI
const getGenAI = (): GoogleGenAI => {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey.trim() === '' || apiKey.includes('MY_GEMINI_API_KEY')) {
      throw new Error('GEMINI_API_KEY is not configured in environment variables.');
    }
    aiInstance = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiInstance;
};

// Check if Gemini API is available
export const isGeminiConfigured = (): boolean => {
  const apiKey = process.env.GEMINI_API_KEY;
  return !!(apiKey && apiKey.trim() !== '' && !apiKey.includes('MY_GEMINI_API_KEY'));
};

interface GenerateStreamResponseOptions {
  model: string;
  history: Message[];
  systemInstruction?: string;
  userId: string;
  onChunk: (text: string) => void;
  onComplete: (fullText: string, metadata: { promptTokens: number; completionTokens: number; responseTimeMs: number }) => void;
  onError: (error: Error) => void;
}

export const aiService = {
  /**
   * Generates a streaming response and handles persistent memories
   */
  async generateStreamResponse(options: GenerateStreamResponseOptions) {
    const startTime = Date.now();
    const { model, history, userId, onChunk, onComplete, onError } = options;
    const activeModel = model || 'gemini-3.5-flash';
    
    // 1. Context Retrieval (Inject persistent memories into System Prompt)
    const memories = db.getMemoriesByUserId(userId);
    const memoryContext = memories.length > 0 
      ? `\n\n[USER PERSONAL MEMORY LAYER]\nUse the following extracted database facts about the user to personalize the response safely:\n${memories.map(m => `- [${m.category.toUpperCase()}]: ${m.content}`).join('\n')}`
      : '';

    const baseSystemPrompt = `You are an elite, production-grade AI Coding Assistant at Alchemyst AI. Your answers must be incredibly precise, formatted with beautiful clear markdown, utilizing bento grids or bullet lists where appropriate, and providing pristine typescript code snippets with specific file indications when coding.
Avoid robotic pleasantries, and directly answer user queries with software-craftsmanship. Keep code syntax clean and fully explained. ${memoryContext}`;

    // Format chat history for SDK
    const pastMessages = history.slice(0, -1);
    const userMessage = history[history.length - 1];

    let fullOutput = '';
    let estimatedPromptTokens = 0;
    let estimatedCompletionTokens = 0;

    // Fast estimation of prompt tokens (1 token ~4.2 chars)
    const promptCharCount = baseSystemPrompt.length + history.reduce((acc, m) => acc + m.content.length, 0);
    estimatedPromptTokens = Math.max(10, Math.round(promptCharCount / 4.2));

    try {
      if (!isGeminiConfigured()) {
        // Run High-Quality Simulation Mode when key is missing (for rapid local developer reviews or previews!)
        db.createAuditLog({
          action: 'SIMULATION_STREAM',
          userId,
          details: `Gemini API key unconfigured, initiating mock stream animation for model: ${activeModel}.`,
          ip: '127.0.0.1',
          status: 'warn'
        });

        // Split standard template answers or generate quick mock structured prose
        const simulatedText = this.getSimulatedResponse(userMessage.content, memories);
        const words = simulatedText.split(/(\s+)/);
        
        for (let i = 0; i < words.length; i++) {
          await new Promise(resolve => setTimeout(resolve, Math.max(12, Math.min(60, 1000 / words.length))));
          fullOutput += words[i];
          onChunk(words[i]);
        }

        const endTime = Date.now();
        const duration = endTime - startTime;
        estimatedCompletionTokens = Math.max(15, Math.round(fullOutput.length / 4.2));

        // Track stats & audit logs on simulation
        db.trackTokenUsage(estimatedPromptTokens, estimatedCompletionTokens, activeModel);
        
        onComplete(fullOutput, {
          promptTokens: estimatedPromptTokens,
          completionTokens: estimatedCompletionTokens,
          responseTimeMs: duration
        });

        // Extract any potential simulated memory in background
        this.extractMemoryInBackground(userId, userMessage.content, fullOutput);
        return;
      }

      // Live real Gemini mode!
      const ai = getGenAI();

      db.createAuditLog({
        action: 'AI_STREAM_START',
        userId,
        details: `Connecting stream SSE to Gemini client with model ${activeModel}.`,
        ip: '127.0.0.1',
        status: 'info'
      });

      // Construct conversational messages array
      const contentsPayload = history.map((m) => ({
        role: m.role === 'user' ? 'user' as const : 'model' as const,
        parts: [{ text: m.content }]
      }));

      const stream = await ai.models.generateContentStream({
        model: activeModel,
        contents: contentsPayload,
        config: {
          systemInstruction: baseSystemPrompt,
          temperature: 0.7,
        }
      });

      for await (const chunk of stream) {
        const chunkText = chunk.text || '';
        fullOutput += chunkText;
        onChunk(chunkText);
      }

      const endTime = Date.now();
      const duration = endTime - startTime;
      estimatedCompletionTokens = Math.max(5, Math.round(fullOutput.length / 4.2));

      db.trackTokenUsage(estimatedPromptTokens, estimatedCompletionTokens, activeModel);
      
      db.createAuditLog({
        action: 'AI_STREAM_COMPLETE',
        userId,
        details: `Successfully completed SSE response stream under ${duration}ms. Prompt tokens: ${estimatedPromptTokens}, Completion tokens: ${estimatedCompletionTokens}`,
        ip: '127.0.0.1',
        status: 'success'
      });

      onComplete(fullOutput, {
        promptTokens: estimatedPromptTokens,
        completionTokens: estimatedCompletionTokens,
        responseTimeMs: duration
      });

      // Extract details for Persistent Memory Layer (Background execution)
      this.extractMemoryInBackground(userId, userMessage.content, fullOutput);

    } catch (err: any) {
      console.error('Error generating streamed content:', err);
      db.createAuditLog({
        action: 'AI_STREAM_ERROR',
        userId,
        details: `Stream aborted: ${err.message || String(err)}`,
        ip: '127.0.0.1',
        status: 'error'
      });
      onError(err);
    }
  },

  /**
   * Evaluates user input + assistant response to extract persistent "memories" and facts
   */
  async extractMemoryInBackground(userId: string, userMessage: string, assistantResponse: string) {
    if (!userMessage || userMessage.length < 5) return;

    try {
      // 1. Standard rules: See if memory triggers are present
      // To keep memory triggers elegant, we scan for declarations like "I am a...", "I prefer...", "My project involves..."
      // Let's do a fast intelligent text inspection
      const triggers = [
        /i (?:prefer|like|love|hate)\b/i,
        /i am(?: a)?\b/i,
        /my (?:project|code|stack|app|preferred)\b/i,
        /specifically focusing on\b/i,
        /working on\b/i,
        /using\b/i,
        /i use\b/i,
      ];

      const matchesTrigger = triggers.some((reg) => reg.test(userMessage));
      if (!matchesTrigger) return; // Skip if no personal statements

      let extractedFact = '';
      let category: 'preference' | 'project' | 'general' | 'technical' = 'general';

      if (isGeminiConfigured()) {
        const ai = getGenAI();
        const memoryPrompt = `Analyze the user statement below and extract a single, concise background fact, user preference, or project description about this developer.
User: "${userMessage}"
Assistant reply: "${assistantResponse.substring(0, 300)}"

Return a JSON object containing the fields:
- "hasFact": boolean (true if a clear user background trait/preference/project fact is declared, false otherwise)
- "fact": string (a short, clear declarative phrase like "Prefers light themes for code editors" or "Working on a Postgres Prisma chat widget")
- "category": string (one of "preference", "project", "technical", "general")

Rules:
1. Make sure it is an enduring factual detail about the user, not just a casual question.
2. The fact must be written objectively.
3. Keep it under 15 words.`;

        const res = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: memoryPrompt,
          config: {
            responseMimeType: 'application/json',
          }
        });

        const text = res.text?.trim() || '';
        try {
          const parsed = JSON.parse(text);
          if (parsed.hasFact && parsed.fact && parsed.fact.length > 5) {
            extractedFact = parsed.fact;
            category = parsed.category || 'general';
          }
        } catch (je) {
          // Parse fallbacks if JSON fails
          this.regexMemoryExtractor(userId, userMessage);
          return;
        }
      } else {
        // Fallback rule analyzer (Local Regex Memory Extractor)
        this.regexMemoryExtractor(userId, userMessage);
        return;
      }

      if (extractedFact) {
        // Avoid inserting duplicate memories
        const existing = db.getMemoriesByUserId(userId);
        const isDup = existing.some(e => e.content.toLowerCase() === extractedFact.toLowerCase() || extractedFact.toLowerCase().includes(e.content.toLowerCase()));
        
        if (!isDup) {
          const created = db.createMemory({
            userId,
            content: extractedFact,
            category,
            isAIGenerated: true
          });

          db.createAuditLog({
            action: 'MEM_EXTRACTED',
            userId,
            details: `Extracted fact: "${extractedFact}" into persistent repository under category [${category}].`,
            ip: '127.0.0.1',
            status: 'success'
          });
        }
      }
    } catch (e) {
      console.error('Failed memory auto-extraction:', e);
    }
  },

  /**
   * Fast regex-based memory extractor fallback
   */
  regexMemoryExtractor(userId: string, text: string) {
    let fact = '';
    let category: 'preference' | 'project' | 'general' | 'technical' = 'general';

    if (/i prefer\s+([a-zA-Z\s0-9,#+.-]+)/i.test(text)) {
      const match = text.match(/i prefer\s+([a-zA-Z\s0-9,#+.-]+)/i);
      fact = `Prefers ${match![1].trim()}`;
      category = 'preference';
    } else if (/i am (?:working on|building|developing)\s+([a-zA-Z\s0-9,#+.-]+)/i.test(text)) {
      const match = text.match(/i am (?:working on|building|developing)\s+([a-zA-Z\s0-9,#+.-]+)/i);
      fact = `Developing ${match![1].trim()}`;
      category = 'project';
    } else if (/i use\s+([a-zA-Z\s0-9,#+.-]+)/i.test(text)) {
      const match = text.match(/i use\s+([a-zA-Z\s0-9,#+.-]+)/i);
      fact = `Uses ${match![1].trim()}`;
      category = 'technical';
    }

    if (fact && fact.length > 5) {
      const existing = db.getMemoriesByUserId(userId);
      const isDup = existing.some(e => e.content.toLowerCase() === fact.toLowerCase());
      if (!isDup) {
        db.createMemory({
          userId,
          content: fact,
          category,
          isAIGenerated: true
        });
        db.createAuditLog({
          action: 'MEM_EXTRACTED_REG',
          userId,
          details: `Regex parsed and saved fact: "${fact}" into memory bank.`,
          ip: '127.0.0.1',
          status: 'success'
        });
      }
    }
  },

  /**
   * High-quality simulated response block for developer preview without keys
   */
  getSimulatedResponse(prompt: string, memories: Memory[]): string {
    const lowercasePrompt = prompt.toLowerCase();
    const memString = memories.map(m => `- ${m.content}`).join('\n');
    const memoryNotice = memories.length > 0
      ? `\n\n*(Note: I personalized this simulation based on your saved memory: "${memories[0].content}")*`
      : '';

    if (lowercasePrompt.includes('hello') || lowercasePrompt.includes('hi') || lowercasePrompt.includes('hey')) {
      return `### 👋 Welcome back!

I am running in **Development Simulation Mode** because your \`GEMINI_API_KEY\` is not yet active in your AI Studio secrets. Once configured, your chat automatically shifts to real Gemini models!

Here is what I currently know about you from our persistent repository:
${memories.length > 0 ? memString : '*No persistent memories saved yet. Type "I prefer Python" or "I am building a SaaS app" to trigger auto-saving memories!*'}

How can I help you showcase your Alchemyst internship assignment today? ${memoryNotice}`;
    }

    if (lowercasePrompt.includes('theme') || lowercasePrompt.includes('prefer') || lowercasePrompt.includes('like')) {
      return `### ⚙️ Preference Memory Detection Triggered!

I detected a personalized preference statement in your prompt. 

On the server-side, my **AI Memory Agent** actively runs a background job to parse these cues.
- **Rule**: If you declare a preference, like \`"I prefer typescript"\`, we save it to the core database \`db.json\`.
- **Retrieval**: On your next message, this fact is dynamically injected as context in the system instructions!

Try visiting the **Memory Timeline** tab in the sidebar header to view, edit, or delete these entries in real time!`;
    }

    if (lowercasePrompt.includes('code') || lowercasePrompt.includes('create') || lowercasePrompt.includes('function') || lowercasePrompt.includes('script')) {
      return `### 💻 Full-Stack Architecture Blueprints

Here is an example of the Enterprise-Ready **Repository Pattern** we have implemented for your Alchemyst AI assignment. 

\`\`\`typescript
// src/db/repositories/ChatRepository.ts
import { db } from '../diskDb';
import { Chat } from '../../types';

export class ChatRepository {
  static async findById(id: string): Promise<Chat | null> {
    const chat = db.getChatById(id);
    if (!chat) return null;
    return chat;
  }

  static async save(chat: Chat): Promise<Chat> {
    if (db.getChatById(chat.id)) {
      db.updateChat(chat.id, chat);
    } else {
      db.createChat(chat);
    }
    return chat;
  }
}
\`\`\`

#### Key Architecture Highlights:
- **Modular Repositories**: Abstracts file system transactions cleanly.
- **Type Safety**: Enforces complete data structures from root \`types.ts\`.
- **Fast Execution**: Average operations complete in under \`1.2ms\`!`;
    }

    return `### ⚡ Active Server Interaction Received

I am answering you instantly using the custom full-stack backend server. Since the Gemini credentials are mock, here are the system details of the simulated run:

*   **Endpoint Triggered**: \`POST /api/chats/:id/messages\`
*   **Active Connection**: Server-Sent Events (SSE) Stream
*   **Audit Logger Active**: Captured transaction status on disk.
*   **Tokens Accounted**: Prompt tokens estimated from character density.

You can verify full audit logs in the **Audit Trails** module. Configure your \`GEMINI_API_KEY\` in **Settings > Secrets** to enable direct, state-of-the-art responses! ${memoryNotice}`;
  }
};
