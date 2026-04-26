import { GoogleGenAI } from '@google/genai';

async function testVeo() {
  const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || 'test' });
  console.log(Object.keys(genAI.models));
  try {
    // try calling veo
    const res = await genAI.models.generateVideos({
        model: 'veo-2.0-generate-001',
        prompt: 'a dog'
    });
    console.log(res);
  } catch(e) {
    console.log(e.message);
  }
}
testVeo();
