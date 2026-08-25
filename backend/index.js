import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Initialize Google Gen AI SDK
const apiKey = process.env.GEMINI_API_KEY;
let ai;
if (apiKey) {
  ai = new GoogleGenAI({ apiKey });
} else {
  console.warn('WARNING: GEMINI_API_KEY environment variable is not set in backend/.env');
}

// POST /api/ask endpoint
app.post('/api/ask', async (req, res) => {
  const { question } = req.body;

  if (!question) {
    return res.status(400).json({ error: 'Question is required' });
  }

  const currentApiKey = process.env.GEMINI_API_KEY;
  if (!currentApiKey) {
    return res.status(500).json({ 
      error: 'GEMINI_API_KEY is not configured on the server. Please set it in the backend/.env file.' 
    });
  }

  // Ensure ai is initialized
  if (!ai) {
    ai = new GoogleGenAI({ apiKey: currentApiKey });
  }

  try {
    let response;
    let usingGrounding = true;

    try {
      response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: question,
        config: {
          tools: [{ googleSearch: {} }]
        }
      });
    } catch (groundingError) {
      console.warn('Grounding failed, falling back to direct generation:', groundingError.message || groundingError);
      
      // Fallback: Retry without Google Search tool
      response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: question
      });
      usingGrounding = false;
    }

    const candidate = response.candidates?.[0];
    const answer = response.text || '';
    
    // Extract sources if grounding was successful
    const sourcesMap = new Map();
    if (usingGrounding) {
      const groundingChunks = candidate?.groundingMetadata?.groundingChunks || [];
      groundingChunks.forEach(chunk => {
        if (chunk.web && chunk.web.uri) {
          const uri = chunk.web.uri;
          const title = chunk.web.title || uri;
          if (!sourcesMap.has(uri)) {
            sourcesMap.set(uri, { title, uri });
          }
        }
      });
    }

    const sources = Array.from(sourcesMap.values());

    return res.json({
      answer,
      sources
    });
  } catch (error) {
    console.error('Error calling Gemini API:', error);
    return res.status(500).json({ 
      error: error.message || 'Something went wrong. Please try again.' 
    });
  }
});

// Serve static assets from frontend build directory
app.use(express.static(path.join(__dirname, '../frontend/dist')));

// Fallback all other routes to index.html (SPA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
});
