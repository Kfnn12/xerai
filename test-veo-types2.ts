import { GoogleGenAI } from '@google/genai';
type GenaiOps = typeof GoogleGenAI.prototype;
const a: GenaiOps = {} as any;
console.log(a.operations)
