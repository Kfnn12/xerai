import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import path from 'path';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Use CORS to allow requests from different domains
  app.use(cors());

  // API Route: /
  app.get('/', (req, res, next) => {
    // Only handle root API requests if they specifically want JSON, 
    // otherwise let Vite/SPA handle the root HTML.
    if (req.accepts('html')) {
      return next();
    }
    
    res.json({
      success: true,
      message: 'XER AI is running!',
      api_dev: '@MAXIM',
      endpoints: {
        '/api/ask': {
          method: 'GET',
          parameters: {
            prompt: 'Your question or message (required)',
            model: 'The model to use (optional)'
          },
          example: '/api/ask?prompt=Hello, how are you?'
        }
      },
      documentation: {
        description: 'Express API wrapper for XER AI',
        version: '1.0.0'
      }
    });
  });

  // API Route: /api/ask
  app.get('/api/ask', async (req, res) => {
    const prompt = req.query.prompt as string;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        error: 'Missing required parameter: prompt',
        api_dev: '@MAXIM',
        usage: {
          endpoint: '/api/ask',
          method: 'GET',
          parameters: {
            prompt: 'Your question or message (required)',
            model: 'The model to use (optional)'
          },
          example: '/api/ask?prompt=Hello, how are you?'
        }
      });
    }

    if (prompt.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Prompt cannot be empty',
        api_dev: '@PNL_CODEX'
      });
    }

    const startTime = Date.now();
    const model = (req.query.model as string) || 'gemini-3-flash-preview';

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
         throw new Error("GEMINI_API_KEY environment variable is missing.");
      }
      
      const ai = new GoogleGenAI({ apiKey: apiKey });
      const response = await ai.models.generateContent({
        model: model,
        contents: prompt
      });
      
      const responseTime = ((Date.now() - startTime) / 1000).toFixed(2);
      
      let resultText = '';
      let blockedReason = '';

      if (response.promptFeedback?.blockReason) {
        blockedReason = `Prompt blocked: ${response.promptFeedback.blockReason}`;
      } else if (response.candidates?.[0]?.finishReason && response.candidates[0].finishReason !== 'STOP') {
        const reason = response.candidates[0].finishReason;
        if (reason === 'SAFETY') {
          blockedReason = `Response blocked due to safety settings.`;
        } else if (reason === 'BLOCKLIST' || reason === 'PROHIBITED_CONTENT') {
          blockedReason = `Response blocked due to content filtering (${reason}).`;
        } else {
          blockedReason = `Response incomplete. Reason: ${reason}`;
        }
      }

      if (blockedReason) {
        throw new Error(`Content Filtered: ${blockedReason}`);
      }
      
      try {
        resultText = response.text || '';
      } catch (e: any) {
        throw new Error(e.message || "Failed to extract text from response.");
      }

      res.status(200).json({
        success: true,
        response: resultText,
        api_dev: '@PNL_CODEX',
        prompt: prompt,
        metadata: {
          response_time: `${responseTime}s`,
          timestamp: new Date().toISOString(),
          model: 'xer-ai',
          character_count: resultText.length,
          word_count: resultText.split(/\s+/).filter(Boolean).length
        }
      });
    } catch (error: any) {
      console.error(error);
      const isInvalidKey = error.message?.includes('API_KEY_INVALID') || error.message?.includes('API key not valid');
      res.status(isInvalidKey ? 401 : 500).json({
        success: false,
        error: isInvalidKey 
            ? 'Invalid API Key. When calling the API from the backend in AI Studio, you must configure a real GEMINI_API_KEY in the Secrets panel. The built-in free key only works from the frontend.'
            : (error.message || 'Internal server error'),
        api_dev: '@PNL_CODEX'
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // 404 handler for API routes
  app.use('/api/*', (req, res) => {
    res.status(404).json({
      success: false,
      error: 'Endpoint not found',
      api_dev: '@PNL_CODEX',
      available_endpoints: ['/', '/api/ask']
    });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
