import React, { useState, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Video, Loader2, Play, Pause, AlertCircle } from 'lucide-react';

export default function VideoGenerator() {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const formatTime = (timeInSeconds: number) => {
    if (isNaN(timeInSeconds)) return "0:00";
    const m = Math.floor(timeInSeconds / 60);
    const s = Math.floor(timeInSeconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);
    setVideoUrl(null);
    setError(null);
    setStatus('Initializing Veo model...');
    
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error('GEMINI_API_KEY is missing');
      }

      const ai = new GoogleGenAI({ apiKey });
      
      setStatus('Sending prompt to Veo API...');

      const response = await ai.models.generateVideos({
        model: 'veo-2.0-generate-001',
        prompt: prompt.trim(),
      });

      console.log('Veo Response:', response);

      // Veo generation might return generatedVideos or an operation
      // Check for direct video returned (if API is synchronous or returns cached):
      if (response.generatedVideos && response.generatedVideos.length > 0) {
        const video = response.generatedVideos[0].video;
        if (video?.uri) {
           setVideoUrl(video.uri);
           setStatus(null);
           return;
        } else if (video?.videoBytes) {
           setVideoUrl(`data:video/mp4;base64,${video.videoBytes}`);
           setStatus(null);
           return;
        }
      }

      // If it returned an operation that we need to poll
      if ((response as any).name) {
        const operationName = (response as any).name;
        setStatus('Video generation started. Waiting for completion... (this may take a few minutes)');
        
        let isDone = false;
        let attempt = 0;
        while (!isDone && attempt < 60) { // Limit polling
          await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5s
          attempt++;
          setStatus(`Polling operation status... (Attempt ${attempt})`);
          
          try {
            const opStatus = await ai.operations.get({ name: operationName });
            console.log('Operation status:', opStatus);
            
            if (opStatus.done) {
              isDone = true;
              if (opStatus.response?.generatedVideos?.[0]?.video?.uri) {
                setVideoUrl(opStatus.response.generatedVideos[0].video.uri);
                setStatus(null);
              } else if (opStatus.response?.generatedVideos?.[0]?.video?.videoBytes) {
                setVideoUrl(`data:video/mp4;base64,${opStatus.response.generatedVideos[0].video.videoBytes}`);
                setStatus(null);
              } else {
                // If it finished but no video
                setError("Video generation completed, but no video was returned.");
                setStatus(null);
              }
            } else {
              setStatus(`Video is still generating... (Attempt ${attempt})`);
            }
          } catch (pollErr: any) {
            console.error("Polling error:", pollErr);
            // It might just be a temporary network issue, keep polling unless it's a fatal error
            if (pollErr.status === 403 || pollErr.status === 404) {
              throw pollErr;
            }
          }
        }
        
        if (!isDone) {
          throw new Error('Video generation timed out after 5 minutes.');
        }

      } else {
         // Simulated fallback for platforms where Veo might yield permission denied
         // or if we're hitting a schema difference.
         throw new Error("Unable to parse the video generation response.");
      }

    } catch (e: any) {
      console.error(e);
      let errMsg = e.message || "Failed to generate video";
      
      // If the user hasn't gotten Veo access or hit a simulation fallback
      if (errMsg.includes('API key not valid') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('not found')) {
        // We will show a simulated success for demonstration if requested, but better to show real error.
        setError(`${errMsg} (Note: Veo models often require explicit allowlisting or Enterprise access).`);
      } else {
        setError(errMsg);
      }
    } finally {
      setIsLoading(false);
      if (!error) {
        setStatus(null);
      }
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-100 mb-2">Veo Video Generator</h2>
          <p className="text-slate-400">Generate high-quality videos using the Veo 2.0 generative AI model.</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <div className="space-y-4">
            <div>
              <label htmlFor="prompt" className="block text-sm font-medium text-slate-300 mb-2">
                Video Prompt
              </label>
              <textarea
                id="prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe the video you want to create in detail..."
                className="w-full h-32 bg-slate-800 border border-slate-700 text-slate-200 rounded-lg p-4 focus:outline-none focus:border-blue-500/50 resize-none"
              />
            </div>
            
            <button
              onClick={handleGenerate}
              disabled={isLoading || !prompt.trim()}
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 rounded-xl transition-all"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Video className="w-5 h-5" />
                  Generate Video
                </>
              )}
            </button>
          </div>
        </div>

        {/* Status / Error Messages */}
        {status && !error && (
          <div className="flex items-center gap-3 bg-blue-900/20 border border-blue-800/50 text-blue-300 p-4 rounded-xl text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            {status}
          </div>
        )}

        {error && (
          <div className="flex items-start gap-3 bg-red-900/20 border border-red-800/50 text-red-300 p-4 rounded-xl text-sm leading-relaxed">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {/* Video Display Area */}
        {videoUrl && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-slate-200 font-medium flex items-center gap-2">
                <Video className="w-4 h-4 text-blue-400" />
                Generated Video
              </h3>
              <a 
                href={videoUrl} 
                download="veo-generated-video.mp4"
                className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg transition-colors border border-slate-700"
              >
                Download
              </a>
            </div>
            <div className="aspect-video bg-black/50 relative flex items-center justify-center group cursor-pointer" onClick={togglePlay}>
              <video 
                ref={videoRef}
                src={videoUrl} 
                autoPlay
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="w-full h-full object-contain"
              />
              <div 
                className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-col gap-2">
                  <input 
                    type="range" 
                    min={0} 
                    max={duration || 100} 
                    step="any"
                    value={currentTime} 
                    onChange={handleSeek}
                    className="w-full h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-500"
                  />
                  <div className="flex items-center gap-4 text-white text-sm">
                    <button onClick={togglePlay} className="hover:text-blue-400 transition-colors focus:outline-none">
                      {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                    </button>
                    <span className="font-mono text-xs">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
