import { GoogleGenAI } from '@google/genai';
type VideoResponse = Awaited<ReturnType<typeof GoogleGenAI.prototype.models.generateVideos>>;
const a: VideoResponse = {} as any;
a.generatedVideos[0].video;
