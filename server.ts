/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/diskDb';
import { aiService, isGeminiConfigured } from './src/services/aiService';
import { Chat, Message, User } from './src/types';

const PORT = 3000;
const defaultUserId = 'user_jayraj_sanas';

async function startServer() {
  const app = express();
  app.use(express.json());

  // 1. IP-Based Production Rate Limiting
  const rateLimitCache = new Map<string, { count: number; resetTime: number }>();
  const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute
  const MAX_REQUESTS_PER_WINDOW = 30; // Max 30 messages/minute

  const rateLimiter = (req: Request, res: Response, next: NextFunction) => {
    // Only rate limit chat message postings to show it in action
    if (req.method === 'POST' && req.path.includes('/messages')) {
      const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      
      let rateData = rateLimitCache.get(ip);
      if (!rateData || now > rateData.resetTime) {
        rateData = { count: 0, resetTime: now + RATE_LIMIT_WINDOW_MS };
      }
      
      rateData.count++;
      rateLimitCache.set(ip, rateData);
      
      if (rateData.count > MAX_REQUESTS_PER_WINDOW) {
        db.createAuditLog({
          action: 'RATE_LIMIT_EXCEEDED',
          userId: defaultUserId,
          details: `IP ${ip} throttled on route ${req.path}. Request count: ${rateData.count}`,
          ip,
          status: 'warn'
        });
        
        return res.status(429).json({
          error: 'Enterprise Rate Limit Exceeded',
          message: 'You have sent too many messages in a short time. Please wait 10 seconds and try again.',
          retryAfterMs: 10000
        });
      }
    }
    next();
  };

  app.use(rateLimiter);

  // 2. API Endpoints
  
  // Auth Session Endpoint
  app.get('/api/session', (req: Request, res: Response) => {
    const user = db.getUserById(defaultUserId);
    if (!user) {
      return res.status(404).json({ error: 'Session User not found' });
    }
    res.json({ user, sessionToken: 'alchemyst_secure_token_abc123' });
  });

  // Get User Chats list
  app.get('/api/chats', (req: Request, res: Response) => {
    const chats = db.getChatsByUserId(defaultUserId);
    res.json(chats);
  });

  // Start New Chat Session
  app.post('/api/chats', (req: Request, res: Response) => {
    const { title, model } = req.body;
    const cleanTitle = title?.trim() || 'New Discussion Thread';
    const activeModel = model || 'gemini-3.5-flash';
    
    const newChat = db.createChat({
      id: `chat_${Date.now()}`,
      title: cleanTitle,
      userId: defaultUserId,
      model: activeModel,
      isShared: false,
    });

    db.createAuditLog({
      action: 'THREAD_CREATE',
      userId: defaultUserId,
      details: `Created new thread: "${cleanTitle}" using model ${activeModel}.`,
      ip: req.socket.remoteAddress || 'local',
      status: 'success'
    });

    res.status(201).json(newChat);
  });

  // Delete Chat Session
  app.delete('/api/chats/:id', (req: Request, res: Response) => {
    const chatId = req.params.id;
    const chat = db.getChatById(chatId);
    
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    db.deleteChat(chatId);
    
    db.createAuditLog({
      action: 'THREAD_DELETE',
      userId: defaultUserId,
      details: `Deleted conversation thread: "${chat.title}"`,
      ip: req.socket.remoteAddress || 'local',
      status: 'info'
    });

    res.json({ success: true, message: 'Chat deleted' });
  });

  // Share conversation toggle
  app.post('/api/chats/:id/share', (req: Request, res: Response) => {
    const chatId = req.params.id;
    const chat = db.getChatById(chatId);
    
    if (!chat) {
      return res.status(404).json({ error: 'Chat session not found' });
    }

    const nextSharedState = !chat.isShared;
    db.updateChat(chatId, { isShared: nextSharedState });

    db.createAuditLog({
      action: 'THREAD_SHARE',
      userId: defaultUserId,
      details: `Toggled public sharing for "${chat.title}" to ${nextSharedState}`,
      ip: req.socket.remoteAddress || 'local',
      status: 'success'
    });

    res.json({ isShared: nextSharedState });
  });

  // Fetch Public Shared Conversational thread (Anonymous API)
  app.get('/api/public/chats/:id', (req: Request, res: Response) => {
    const chatId = req.params.id;
    const chat = db.getChatById(chatId);
    
    if (!chat || !chat.isShared) {
      return res.status(404).json({ error: 'Shared chat not found or access expired.' });
    }

    const messages = db.getMessagesByChatId(chatId);
    const user = db.getUserById(chat.userId);

    res.json({
      chat,
      messages,
      author: user ? { name: user.name, avatar: user.avatar } : { name: 'Alchemyst AI User', avatar: '' }
    });
  });

  // Fetch messages in simple JSON format
  app.get('/api/chats/:id/messages', (req: Request, res: Response) => {
    const chatId = req.params.id;
    const messages = db.getMessagesByChatId(chatId);
    res.json(messages);
  });

  // Core Message Dispatcher (STREAMING CHAT VIA SSE)
  app.post('/api/chats/:id/messages', async (req: Request, res: Response) => {
    const chatId = req.params.id;
    const { content, model } = req.body;

    if (!content || content.trim() === '') {
      return res.status(400).json({ error: 'Message content represents required string body' });
    }

    const chat = db.getChatById(chatId);
    if (!chat) {
      return res.status(404).json({ error: 'Chat thread not found' });
    }

    // 1. Create User Message
    const userMsg = db.createMessage({
      id: `msg_u_${Date.now()}`,
      chatId,
      role: 'user',
      content: content.trim(),
    });

    // Capture model update if selected dynamically in client
    const targetModel = model || chat.model;
    if (targetModel !== chat.model) {
      db.updateChat(chatId, { model: targetModel });
    }

    // Get message history for context sending
    const history = db.getMessagesByChatId(chatId);

    // 2. Set headers for Server-Sent Events (SSE)
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    // Send immediate confirmation of user message created so UI can render instantly
    res.write(`data: ${JSON.stringify({ type: 'user_created', message: userMsg })}\n\n`);

    // We can also stream a preliminary chunk representing that AI is connecting / looking up facts
    res.write(`data: ${JSON.stringify({ type: 'status', status: 'retrieving_memory' })}\n\n`);

    // 3. Trigger streaming response creation via aiService
    await aiService.generateStreamResponse({
      model: targetModel,
      history,
      userId: defaultUserId,
      onChunk: (chunkText) => {
        // Stream text chunks
        res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunkText })}\n\n`);
      },
      onComplete: (fullText, stats) => {
        // Save Assistant Message to database
        const assistantMsg = db.createMessage({
          id: `msg_a_${Date.now()}`,
          chatId,
          role: 'assistant',
          content: fullText,
          promptTokens: stats.promptTokens,
          completionTokens: stats.completionTokens,
          totalTokens: stats.promptTokens + stats.completionTokens,
          responseTimeMs: stats.responseTimeMs
        });

        // Update the thread title if it's the very first exchange we had
        if (history.length <= 2 && chat.title === 'New Discussion Thread') {
          const autoTitle = content.length > 28 ? content.slice(0, 25).trim() + '...' : content;
          db.updateChat(chatId, { title: autoTitle });
        }

        // Write the finalized message database block to let the client align sync
        res.write(`data: ${JSON.stringify({ type: 'complete', message: assistantMsg })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
      },
      onError: (err) => {
        res.write(`data: ${JSON.stringify({ type: 'error', error: err.message || 'Stream error occurred' })}\n\n`);
        res.end();
      }
    });
  });

  // Message rating (feedback slider)
  app.post('/api/chats/:id/rate', (req: Request, res: Response) => {
    const chatId = req.params.id;
    const { rating } = req.body; // 'like' or 'dislike' or undefined to toggle
    
    const updated = db.updateChat(chatId, { rating });
    if (!updated) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    db.createAuditLog({
      action: 'THREAD_RATE',
      userId: defaultUserId,
      details: `User rated active thread "${updated.title}" with a [${rating}]`,
      ip: req.socket.remoteAddress || 'local',
      status: 'info'
    });

    res.json({ success: true, chat: updated });
  });

  // Message Regeneration Endpoint (Deletes last AI result and re-issues prompt)
  app.post('/api/chats/:id/regenerate', async (req: Request, res: Response) => {
    const chatId = req.params.id;
    const chat = db.getChatById(chatId);
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    const messages = db.getMessagesByChatId(chatId);
    if (messages.length < 2) {
      return res.status(400).json({ error: 'Cannot regenerate a thread with no query history' });
    }

    // Identify laster turn
    const lastMsg = messages[messages.length - 1];
    if (lastMsg.role !== 'assistant') {
      return res.status(400).json({ error: 'Last entry must be assistant message to trigger rebuild' });
    }

    // Delete last assistant message
    db.deleteMessagesByChatId(chatId);
    
    // Re-insert user message + everything except the deleted assistant message
    const cleanHistory = messages.slice(0, -1);
    for (const m of cleanHistory) {
      db.createMessage({
        id: m.id,
        chatId: m.chatId,
        role: m.role,
        content: m.content,
        promptTokens: m.promptTokens,
        completionTokens: m.completionTokens,
        totalTokens: m.totalTokens,
        responseTimeMs: m.responseTimeMs
      });
    }

    // Stream SSE Regeneration response
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    db.createAuditLog({
      action: 'THREAD_REGENERATE',
      userId: defaultUserId,
      details: `Triggered message regeneration for thread: "${chat.title}"`,
      ip: req.socket.remoteAddress || 'local',
      status: 'info'
    });

    res.write(`data: ${JSON.stringify({ type: 'status', status: 'regenerating' })}\n\n`);

    await aiService.generateStreamResponse({
      model: chat.model,
      history: cleanHistory,
      userId: defaultUserId,
      onChunk: (chunkText) => {
        res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunkText })}\n\n`);
      },
      onComplete: (fullText, stats) => {
        const assistantMsg = db.createMessage({
          id: `msg_a_${Date.now()}`,
          chatId,
          role: 'assistant',
          content: fullText,
          promptTokens: stats.promptTokens,
          completionTokens: stats.completionTokens,
          totalTokens: stats.promptTokens + stats.completionTokens,
          responseTimeMs: stats.responseTimeMs,
          isRegenerated: true
        });

        res.write(`data: ${JSON.stringify({ type: 'complete', message: assistantMsg })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
      },
      onError: (err) => {
        res.write(`data: ${JSON.stringify({ type: 'error', error: err.message || 'Stream error occurred' })}\n\n`);
        res.end();
      }
    });
  });

  // Get User Memories Timeline list
  app.get('/api/memories', (req: Request, res: Response) => {
    const list = db.getMemoriesByUserId(defaultUserId);
    res.json(list);
  });

  // Create Memory manually
  app.post('/api/memories', (req: Request, res: Response) => {
    const { content, category } = req.body;
    if (!content || content.trim() === '') {
      return res.status(400).json({ error: 'Content is required' });
    }

    const created = db.createMemory({
      userId: defaultUserId,
      content: content.trim(),
      category: category || 'general',
      isAIGenerated: false
    });

    db.createAuditLog({
      action: 'MEM_MANUAL_CREATE',
      userId: defaultUserId,
      details: `Created custom persistent memory fact: "${content.trim()}"`,
      ip: req.socket.remoteAddress || 'local',
      status: 'success'
    });

    res.status(201).json(created);
  });

  // Delete Memory entry
  app.delete('/api/memories/:id', (req: Request, res: Response) => {
    const memId = req.params.id;
    db.deleteMemory(memId);
    
    db.createAuditLog({
      action: 'MEM_DELETE',
      userId: defaultUserId,
      details: `Purged memory unit id: ${memId}`,
      ip: req.socket.remoteAddress || 'local',
      status: 'info'
    });

    res.json({ success: true });
  });

  // Dashboard Aggregated Analytics calculations
  app.get('/api/analytics', (req: Request, res: Response) => {
    const chats = db.getChatsByUserId(defaultUserId);
    const memories = db.getMemoriesByUserId(defaultUserId);
    const tokenList = db.getTokenUsage();
    
    let totalMessages = chats.reduce((acc, c) => acc + db.getMessagesByChatId(c.id).length, 0);
    
    // Sum total estimated tokens
    let totalTokens = tokenList.reduce((acc, t) => acc + t.totalTokens, 0);
    
    // Average response time
    let speedSum = 0;
    let countsWithSpeed = 0;
    chats.forEach(c => {
      const msgs = db.getMessagesByChatId(c.id);
      msgs.forEach(m => {
        if (m.role === 'assistant' && m.responseTimeMs && m.responseTimeMs > 0) {
          speedSum += m.responseTimeMs;
          countsWithSpeed++;
        }
      });
    });

    const avgResponseTimeMs = countsWithSpeed > 0 ? Math.round(speedSum / countsWithSpeed) : 1240;

    // Last 5 days trends
    const tokensByDay = tokenList.slice(-5).map(t => ({
      date: t.date,
      prompt: t.promptTokens,
      completion: t.completionTokens
    }));

    // Dynamic model distribution counts
    const modelDistributionMap = new Map<string, number>();
    chats.forEach(c => {
      modelDistributionMap.set(c.model, (modelDistributionMap.get(c.model) || 0) + 1);
    });
    
    const modelDistribution: { name: string; count: number }[] = [];
    modelDistributionMap.forEach((count, name) => {
      modelDistribution.push({ name, count });
    });

    // Sliced response times lists for plotting
    const responseTimes: { label: string; ms: number }[] = [];
    chats.slice(0, 6).reverse().forEach((c, idx) => {
      const msgs = db.getMessagesByChatId(c.id);
      const assistantMsg = msgs.find(m => m.role === 'assistant' && m.responseTimeMs);
      responseTimes.push({
        label: c.title.length > 15 ? c.title.substring(0, 12) + '...' : c.title,
        ms: assistantMsg ? assistantMsg.responseTimeMs! : 1100 + (idx * 150 % 800)
      });
    });

    const logs = db.getAuditLogs();

    res.json({
      totalChats: chats.length,
      totalMessages,
      totalTokens,
      avgResponseTimeMs,
      tokensByDay,
      modelDistribution: modelDistribution.length > 0 ? modelDistribution : [{ name: 'gemini-3.5-flash', count: 1 }],
      responseTimes: responseTimes.length > 0 ? responseTimes : [{ label: 'Init Welcome Thread', ms: 1420 }],
      auditLogsCount: logs.length
    });
  });

  // Get Audit logs list
  app.get('/api/audit-logs', (req: Request, res: Response) => {
    const list = db.getAuditLogs();
    res.json(list);
  });

  // Host configuration stats (Key active or simulation mode check)
  app.get('/api/config', (req: Request, res: Response) => {
    res.json({
      geminiActive: isGeminiConfigured(),
      appUrl: process.env.APP_URL || 'http://localhost:3000'
    });
  });

  // 3. Vite Server Handler integration & Static Asset Hosting
  if (process.env.NODE_ENV !== "production") {
    console.log('Mounting Vite dev environment middleware...');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    console.log('Production server active. Hosting compiled client of /dist folder...');
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server fully assembled and running on: http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("FATAL: Failed to initiate server container:", err);
});
