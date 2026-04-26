import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';
import Markdown from 'react-markdown';
import { Send, Sparkles, User, RefreshCw, BarChart2, FileText, MessageSquare, Terminal, Search, Image as ImageIcon, Video } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';
import PhotoEnhancer from './components/PhotoEnhancer';
import VideoGenerator from './components/VideoGenerator';

export function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

const generateInitialData = () => {
  const now = new Date();
  return Array.from({ length: 10 }).map((_, i) => {
    const t = new Date(now.getTime() - (10 - i) * 15000);
    return {
      time: t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      requests: 120 + i * Math.floor(Math.random() * 5 + 2)
    };
  });
};

const initialAnalyticsData = generateInitialData();

export default function App() {
  const [messages, setMessages] = useState<{role: 'user' | 'assistant', text: string, timestamp?: number}[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'docs' | 'analytics' | 'enhancer' | 'video'>('chat');
  const [analyticsData, setAnalyticsData] = useState(initialAnalyticsData);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchRole, setSearchRole] = useState<'all' | 'user' | 'assistant'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'year'>('all');
  const [selectedModel, setSelectedModel] = useState('gemini-3-flash-preview');
  const endOfMessagesRef = useRef<HTMLDivElement>(null);
  
  const chatRef = useRef<any>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const initChat = () => {
    setMessages([{ role: 'assistant', text: "Hello! I am XER AI. You can send requests to my endpoints or use this interface for testing.", timestamp: Date.now() }]);
  };

  useEffect(() => {
    initChat();

    // Simulate real-time analytics updates every 15 seconds
    const interval = setInterval(() => {
      setAnalyticsData(prev => {
        const newData = [...prev];
        const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const lastData = newData[newData.length - 1];
        
        const simulatedRequestsIncrement = Math.floor(Math.random() * 3) + 1; // 1-3 new requests
        newData.push({ 
           time: currentTime, 
           requests: (lastData?.requests || 0) + simulatedRequestsIncrement 
        });
        
        if (newData.length > 20) newData.shift();
        return newData;
      });
    }, 15000);

    return () => clearInterval(interval);
  }, []);

  const handleReset = () => {
    initChat();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage, timestamp: Date.now() }]);
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: userMessage
      });
      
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
      
      setMessages(prev => [...prev, { role: 'assistant', text: resultText, timestamp: Date.now() }]);
      
      setAnalyticsData(prev => {
        const newData = [...prev];
        const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const lastData = newData[newData.length - 1];
        if (lastData && lastData.time === currentTime) {
           newData[newData.length - 1] = { ...lastData, requests: lastData.requests + 1 };
        } else {
           newData.push({ time: currentTime, requests: (lastData?.requests || 0) + 1 });
           if (newData.length > 20) newData.shift();
        }
        return newData;
      });
    } catch (error: any) {
      console.error(error);
      
      let errorMessage = "Sorry, an error occurred while generating the response.";
      const errStr = String(error?.message || error).toLowerCase();

      if (error?.message?.startsWith('Content Filtered:')) {
        errorMessage = error.message;
      } else if (errStr.includes('api_key_invalid') || errStr.includes('api key not valid')) {
        errorMessage = "Invalid API Key. Please make sure you have configured a valid GEMINI_API_KEY.";
      } else if (errStr.includes('429') || errStr.includes('quota') || errStr.includes('rate limit')) {
        errorMessage = "You've hit the rate limit or quota. Please wait a moment and try again.";
      } else if (errStr.includes('safety') || errStr.includes('blocked') || errStr.includes('prohibited')) {
        errorMessage = "The response was blocked due to safety guidelines or content filtering.";
      } else if (errStr.includes('network error') || errStr.includes('failed to fetch')) {
        errorMessage = "A network error occurred. Please check your internet connection.";
      } else if (error?.message) {
        errorMessage = `API Error: ${error.message}`;
      }

      setMessages(prev => [...prev, { 
        role: 'assistant', 
        text: errorMessage,
        timestamp: Date.now()
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full bg-[#020617] text-slate-200 font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 border-r border-slate-800 bg-slate-950/50 flex flex-col hidden md:flex">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <h1 className="font-bold tracking-tight text-lg">XER AI</h1>
          </div>
          
          <nav className="space-y-1">
            <div className="relative group">
              <button 
                onClick={() => setActiveTab('chat')}
                className={cn("w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer text-left", activeTab === 'chat' ? "bg-slate-800 text-slate-200" : "text-slate-500 hover:text-slate-300")}
              >
                <MessageSquare className="w-4 h-4" />
                Chat Dashboard
              </button>
              <div className="absolute left-1/2 -translate-x-1/2 -bottom-8 px-2 py-1 bg-slate-800 text-slate-200 text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg border border-slate-700 whitespace-nowrap md:left-full md:-translate-x-0 md:bottom-auto md:ml-2 md:top-1/2 md:-translate-y-1/2 hidden group-hover:block">
                Chat Dashboard
              </div>
            </div>
            <div className="relative group">
              <button 
                onClick={() => setActiveTab('analytics')}
                className={cn("w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer text-left", activeTab === 'analytics' ? "bg-slate-800 text-slate-200" : "text-slate-500 hover:text-slate-300")}
              >
                <BarChart2 className="w-4 h-4" />
                Analytics
              </button>
              <div className="absolute left-1/2 -translate-x-1/2 -bottom-8 px-2 py-1 bg-slate-800 text-slate-200 text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg border border-slate-700 whitespace-nowrap md:left-full md:-translate-x-0 md:bottom-auto md:ml-2 md:top-1/2 md:-translate-y-1/2 hidden group-hover:block">
                Analytics
              </div>
            </div>
            <div className="relative group">
              <button 
                onClick={() => setActiveTab('docs')}
                className={cn("w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer text-left", activeTab === 'docs' ? "bg-slate-800 text-slate-200" : "text-slate-500 hover:text-slate-300")}
              >
                <FileText className="w-4 h-4" />
                API Documentation
              </button>
              <div className="absolute left-1/2 -translate-x-1/2 -bottom-8 px-2 py-1 bg-slate-800 text-slate-200 text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg border border-slate-700 whitespace-nowrap md:left-full md:-translate-x-0 md:bottom-auto md:ml-2 md:top-1/2 md:-translate-y-1/2 hidden group-hover:block">
                API Documentation
              </div>
            </div>
            <div className="relative group">
              <button 
                onClick={() => setActiveTab('enhancer')}
                className={cn("w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer text-left", activeTab === 'enhancer' ? "bg-slate-800 text-slate-200" : "text-slate-500 hover:text-slate-300")}
              >
                <ImageIcon className="w-4 h-4" />
                Photos Enhancer
              </button>
              <div className="absolute left-1/2 -translate-x-1/2 -bottom-8 px-2 py-1 bg-slate-800 text-slate-200 text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg border border-slate-700 whitespace-nowrap md:left-full md:-translate-x-0 md:bottom-auto md:ml-2 md:top-1/2 md:-translate-y-1/2 hidden group-hover:block">
                Photos Enhancer
              </div>
            </div>
            <div className="relative group">
              <button 
                onClick={() => setActiveTab('video')}
                className={cn("w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer text-left", activeTab === 'video' ? "bg-slate-800 text-slate-200" : "text-slate-500 hover:text-slate-300")}
              >
                <Video className="w-4 h-4" />
                Video Generator
              </button>
              <div className="absolute left-1/2 -translate-x-1/2 -bottom-8 px-2 py-1 bg-slate-800 text-slate-200 text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-lg border border-slate-700 whitespace-nowrap md:left-full md:-translate-x-0 md:bottom-auto md:ml-2 md:top-1/2 md:-translate-y-1/2 hidden group-hover:block">
                Video Generator
              </div>
            </div>
          </nav>
        </div>
        
        <div className="mt-auto p-6 border-t border-slate-800">
          <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-2 font-semibold">System Status</div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-xs font-mono text-emerald-400">Operational</span>
          </div>
          <div className="text-[10px] text-slate-500 font-mono">
            DEV: @PNL_CODEX<br/>
            VER: 1.0.0-STABLE
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative w-full h-full">
        {/* Header */}
        <header className="h-16 flex-none border-b border-slate-800 bg-slate-900/30 flex items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-4 hidden sm:flex">
            <span className="text-sm text-slate-400">Endpoint:</span>
            <code className="bg-slate-800 px-3 py-1 rounded text-xs text-blue-400 flex items-center gap-2">
              <Terminal className="w-3 h-3 text-slate-500" />
              /api/ask?prompt=...
            </code>
          </div>
          
          {activeTab === 'chat' && (
            <div className="flex items-center gap-2 mx-4 hidden sm:flex flex-1 max-w-2xl">
              <div className="relative flex-1">
                <input 
                  type="text" 
                  placeholder="Search messages..." 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-800/50 border border-slate-700 text-slate-200 text-sm rounded-full pl-9 pr-4 py-1.5 focus:outline-none focus:border-blue-500/50 transition-colors placeholder:text-slate-500"
                />
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
              <select
                value={searchRole}
                onChange={(e) => setSearchRole(e.target.value as any)}
                className="bg-slate-800/50 border border-slate-700 text-slate-200 text-xs rounded-full px-3 py-1.5 focus:outline-none focus:border-blue-500/50 appearance-none min-w-[90px]"
              >
                <option value="all">All Roles</option>
                <option value="user">User</option>
                <option value="assistant">Assistant</option>
              </select>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as any)}
                className="bg-slate-800/50 border border-slate-700 text-slate-200 text-xs rounded-full px-3 py-1.5 focus:outline-none focus:border-blue-500/50 appearance-none min-w-[90px]"
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="week">Past Week</option>
                <option value="month">Past Month</option>
                <option value="year">Past Year</option>
              </select>
            </div>
          )}

          <div className="flex items-center gap-6 ml-auto">
            <div className="hidden md:flex items-center gap-2">
              <label htmlFor="model-select" className="text-[10px] uppercase text-slate-500 font-semibold">Model</label>
              <select
                id="model-select"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2 py-1 focus:outline-none focus:border-blue-500/50 appearance-none min-w-[140px]"
              >
                <optgroup label="Latest Models">
                  <option value="gemini-3-flash-preview">Gemini 3 Flash Preview</option>
                  <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
                  <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
                  <option value="gemini-2.0-pro-exp">Gemini 2.0 Pro Exp</option>
                  <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
                  <option value="gemini-1.5-pro">Gemini 1.5 Pro</option>
                </optgroup>
                <optgroup label="Specific Versions">
                  <option value="gemini-1.5-pro-preview-0409">Gemini 1.5 Pro Preview 0409</option>
                  <option value="gemini-1.5-flash-preview-0409">Gemini 1.5 Flash Preview 0409</option>
                  <option value="gemini-1.0-pro-vision-latest">Gemini 1.0 Pro Vision</option>
                </optgroup>
              </select>
            </div>
            
            <div className="w-[1px] h-8 bg-slate-800 hidden md:block"></div>

            <div className="hidden sm:block text-right">
              <div className="text-[10px] uppercase text-slate-500">Status</div>
              <div className="text-sm font-semibold text-emerald-400">Online</div>
            </div>
            <div className="w-[1px] h-8 bg-slate-800 hidden sm:block"></div>
            <button 
              onClick={handleReset}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset Chat
            </button>
          </div>
        </header>

        {activeTab === 'chat' && (
          <>
            {/* Chat Area */}
            <div className="flex-1 p-4 md:p-8 flex flex-col gap-6 overflow-y-auto">
          <div className="w-full max-w-4xl mx-auto space-y-6 pb-4 flex col flex-col">
            {messages.filter(m => {
              const matchesSearch = m.text.toLowerCase().includes(searchQuery.toLowerCase());
              const matchesRole = searchRole === 'all' || m.role === searchRole;
              
              let matchesDate = true;
              if (dateFilter !== 'all') {
                if (!m.timestamp) {
                  matchesDate = false;
                } else {
                  const now = Date.now();
                  const diff = now - m.timestamp;
                  if (dateFilter === 'today') matchesDate = diff <= 24 * 60 * 60 * 1000;
                  else if (dateFilter === 'week') matchesDate = diff <= 7 * 24 * 60 * 60 * 1000;
                  else if (dateFilter === 'month') matchesDate = diff <= 30 * 24 * 60 * 60 * 1000;
                  else if (dateFilter === 'year') matchesDate = diff <= 365 * 24 * 60 * 60 * 1000;
                }
              }
              
              return matchesSearch && matchesRole && matchesDate;
            }).map((message, index) => (
              <div 
                key={index} 
                className={cn(
                  "flex w-full items-start gap-4",
                  message.role === 'user' ? "flex-row-reverse" : "flex-row"
                )}
              >
                {/* Avatar */}
                <div 
                  className={cn(
                    "w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center shadow-lg",
                    message.role === 'user' 
                      ? "bg-blue-600 shadow-blue-500/20" 
                      : "bg-slate-800 border border-slate-700 shadow-slate-900/20"
                  )}
                >
                  {message.role === 'user' ? (
                    <User className="w-5 h-5 text-white" />
                  ) : (
                    <Sparkles className="w-5 h-5 text-blue-400" />
                  )}
                </div>

                {/* Message Bubble */}
                <div 
                  className={cn(
                    "p-4 md:px-6 rounded-2xl max-w-2xl text-sm leading-relaxed",
                    message.role === 'user' 
                      ? "bg-blue-600 rounded-tr-none shadow-xl shadow-blue-900/10 text-white" 
                      : "bg-slate-800/50 border border-slate-700 rounded-tl-none"
                  )}
                >
                  {message.role === 'assistant' ? (
                    <div className="markdown-body prose prose-invert prose-slate max-w-none prose-p:leading-relaxed prose-pre:bg-slate-900 prose-pre:border prose-pre:border-slate-800 prose-pre:text-slate-200 prose-code:text-blue-300">
                      <Markdown>{message.text}</Markdown>
                    </div>
                  ) : (
                    <div className="whitespace-pre-wrap">{message.text}</div>
                  )}
                </div>
              </div>
            ))}

            {isLoading && messages[messages.length - 1]?.role === 'user' && (
              <div className="flex w-full items-start gap-4 justify-start">
                <div className="w-10 h-10 rounded-full bg-slate-800 flex-shrink-0 flex items-center justify-center border border-slate-700">
                  <Sparkles className="w-5 h-5 text-purple-400" />
                </div>
                <div className="bg-slate-800/50 border border-slate-700 p-4 px-6 rounded-2xl rounded-tl-none max-w-2xl text-sm">
                  <div className="flex gap-1 h-5 items-center">
                    <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-pulse"></div>
                    <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-pulse" style={{ animationDelay: "0.2s" }}></div>
                    <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-pulse" style={{ animationDelay: "0.4s" }}></div>
                  </div>
                </div>
              </div>
            )}
            
            <div ref={endOfMessagesRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="p-4 md:p-8 flex-none bg-gradient-to-t from-[#020617] to-transparent">
          <div className="max-w-3xl mx-auto relative flex flex-col items-center">
            <form onSubmit={handleSubmit} className="w-full relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isLoading}
                placeholder="Type your prompt for XER AI..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-6 py-4 pr-16 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/50 transition-all shadow-2xl disabled:opacity-60 placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-blue-600 p-2 rounded-lg text-white hover:bg-blue-500 transition-colors disabled:opacity-50 disabled:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <p className="text-center text-slate-600 text-[10px] mt-4 uppercase tracking-[0.2em] font-semibold">
              Powered by XER AI &bull; Scraper Backend v1.0
            </p>
          </div>
        </div>
          </>
        )}

        {activeTab === 'docs' && (
          <div className="flex-1 overflow-y-auto p-4 md:p-8">
            <div className="max-w-4xl mx-auto space-y-8">
               <div>
                  <h2 className="text-2xl font-bold text-slate-100 mb-2">API Documentation</h2>
                  <p className="text-slate-400">Documentation for the XER AI wrapper endpoints.</p>
               </div>

               <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                 <div className="border-b border-slate-800 bg-slate-950/50 p-4">
                    <div className="flex items-center gap-3">
                       <span className="bg-emerald-500/10 text-emerald-400 text-xs font-mono font-bold px-2 py-1 rounded">GET</span>
                       <code className="text-blue-400 font-mono text-sm">/api/ask</code>
                    </div>
                 </div>
                 <div className="p-6 space-y-6">
                    <div>
                       <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">Description</h3>
                       <p className="text-slate-400 text-sm">Generates a response from the AI model based on the provided prompt.</p>
                    </div>

                    <div>
                       <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">Parameters</h3>
                       <div className="bg-slate-950/50 border border-slate-800 rounded-lg overflow-hidden">
                          <table className="w-full text-left text-sm">
                             <thead className="border-b border-slate-800 bg-slate-900/50 text-slate-400 text-xs uppercase">
                                <tr>
                                   <th className="px-4 py-3 font-medium">Name</th>
                                   <th className="px-4 py-3 font-medium">Type</th>
                                   <th className="px-4 py-3 font-medium">Required</th>
                                   <th className="px-4 py-3 font-medium">Description</th>
                                </tr>
                             </thead>
                             <tbody className="divide-y divide-slate-800 text-slate-300">
                                <tr>
                                   <td className="px-4 py-3 font-mono text-blue-400">prompt</td>
                                   <td className="px-4 py-3 font-mono text-slate-500">string</td>
                                   <td className="px-4 py-3">Yes</td>
                                   <td className="px-4 py-3">Your question or message for the AI</td>
                                </tr>
                                <tr>
                                   <td className="px-4 py-3 font-mono text-blue-400">model</td>
                                   <td className="px-4 py-3 font-mono text-slate-500">string</td>
                                   <td className="px-4 py-3 text-slate-500">No</td>
                                   <td className="px-4 py-3">The model to use (e.g., gemini-1.5-flash)</td>
                                </tr>
                             </tbody>
                          </table>
                       </div>
                    </div>

                    <div>
                       <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">Example Usage</h3>
                       <div className="bg-[#0b0f19] border border-slate-800 rounded-lg p-4 font-mono text-sm overflow-x-auto text-slate-300 whitespace-nowrap">
                          <span className="text-slate-500">curl</span> -X GET <span className="text-green-400">"https://xer.ai/api/ask?prompt=Hello,+how+are+you?"</span>
                       </div>
                    </div>

                    <div>
                       <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">Success Response</h3>
                       <div className="bg-[#0b0f19] border border-slate-800 rounded-lg p-4 font-mono text-sm overflow-x-auto">
<pre className="text-slate-300">
{`{
  "success": true,
  "response": "Hello! I am doing well, thank you for asking. How can I help you today?",
  "api_dev": "@PNL_CODEX",
  "prompt": "Hello, how are you?",
  "metadata": {
    "response_time": "1.24s",
    "timestamp": "2023-10-27T10:00:00Z",
    "model": "xer-ai",
    "character_count": 76,
    "word_count": 14
  }
}`}
</pre>
                       </div>
                    </div>
                    
                    <div>
                       <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">Error Responses</h3>
                       <div className="space-y-4">
                         <div>
                           <p className="text-xs text-slate-400 mb-2 font-mono">400 Bad Request - Missing Parameter</p>
                           <div className="bg-[#0b0f19] border border-slate-800 rounded-lg p-4 font-mono text-sm overflow-x-auto">
<pre className="text-slate-300">
{`{
  "success": false,
  "error": "Missing required parameter: prompt",
  "api_dev": "@PNL_CODEX"
}`}
</pre>
                           </div>
                         </div>
                         
                         <div>
                           <p className="text-xs text-slate-400 mb-2 font-mono">400 Bad Request - Empty Prompt</p>
                           <div className="bg-[#0b0f19] border border-slate-800 rounded-lg p-4 font-mono text-sm overflow-x-auto">
<pre className="text-slate-300">
{`{
  "success": false,
  "error": "Prompt cannot be empty",
  "api_dev": "@PNL_CODEX"
}`}
</pre>
                           </div>
                         </div>

                         <div>
                           <p className="text-xs text-slate-400 mb-2 font-mono">404 Not Found - Invalid Endpoint</p>
                           <div className="bg-[#0b0f19] border border-slate-800 rounded-lg p-4 font-mono text-sm overflow-x-auto">
<pre className="text-slate-300">
{`{
  "success": false,
  "error": "Endpoint not found",
  "api_dev": "@PNL_CODEX",
  "available_endpoints": ["/", "/api/ask"]
}`}
</pre>
                           </div>
                         </div>
                       </div>
                    </div>

                 </div>
               </div>
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="flex-1 overflow-y-auto p-4 md:p-8">
            <div className="max-w-4xl mx-auto space-y-8">
               <div>
                  <h2 className="text-2xl font-bold text-slate-100 mb-2">Analytics Dashboard</h2>
                  <p className="text-slate-400">Monitor API request volume and usage trends.</p>
               </div>

               <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden p-6">
                 <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-6">Cumulative API Requests (Over Time)</h3>
                 <div className="h-[400px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={analyticsData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                        <XAxis 
                          dataKey="time" 
                          stroke="#64748b" 
                          fontSize={12} 
                          tickLine={false} 
                          axisLine={false} 
                          dy={10} 
                        />
                        <YAxis 
                          stroke="#64748b" 
                          fontSize={12} 
                          tickLine={false} 
                          axisLine={false} 
                          dx={-10} 
                        />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px' }}
                          itemStyle={{ color: '#818cf8' }}
                          labelStyle={{ color: '#cbd5e1', marginBottom: '4px' }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="requests" 
                          stroke="#6366f1" 
                          strokeWidth={3}
                          dot={{ r: 4, fill: '#6366f1', strokeWidth: 2, stroke: '#0f172a' }}
                          activeDot={{ r: 6, fill: '#818cf8', strokeWidth: 0 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                 </div>
               </div>
            </div>
          </div>
        )}

        {activeTab === 'enhancer' && (
          <PhotoEnhancer />
        )}

        {activeTab === 'video' && (
          <VideoGenerator />
        )}
      </main>
    </div>
  );
}

