import React, { useState, useRef } from 'react';
import { Upload, Sliders, Image as ImageIcon, Download, Sparkles } from 'lucide-react';

export default function PhotoEnhancer() {
  const [image, setImage] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    brightness: 100,
    contrast: 100,
    saturation: 100,
    sepia: 0,
    blur: 0
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
         setImage(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => setImage(e.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const resetFilters = () => {
    setFilters({
      brightness: 100,
      contrast: 100,
      saturation: 100,
      sepia: 0,
      blur: 0
    });
  };

  const autoEnhance = () => {
    setFilters({
      brightness: 110,
      contrast: 115,
      saturation: 120,
      sepia: 0,
      blur: 0
    });
  };

  const handleDownload = () => {
    if (!image) return;

    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.filter = `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%) sepia(${filters.sepia}%) blur(${filters.blur}px)`;
      ctx.drawImage(img, 0, 0);

      const link = document.createElement('a');
      link.download = `enhanced-photo-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = image;
  };

  const filterStyle = {
    filter: `brightness(${filters.brightness}%) contrast(${filters.contrast}%) saturate(${filters.saturation}%) sepia(${filters.sepia}%) blur(${filters.blur}px)`
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-100 mb-2">Photos Enhancer</h2>
          <p className="text-slate-400">Upload a photo to tweak styling or use auto-enhancement presets.</p>
        </div>

        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          accept="image/*"
          onChange={handleImageUpload}
        />

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Main Workspace */}
          <div className="flex-1 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden p-6 min-h-[400px] flex flex-col items-center justify-center relative">
            {!image ? (
              <div 
                className="w-full h-full min-h-[300px] border-2 border-dashed border-slate-700 bg-slate-800/50 rounded-xl flex flex-col items-center justify-center p-8 text-center cursor-pointer hover:border-blue-500/50 hover:bg-slate-800 transition-colors"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              >
                <Upload className="w-8 h-8 text-slate-500 mb-4" />
                <h3 className="text-slate-300 font-medium mb-2">Upload a photo</h3>
                <p className="text-slate-500 text-sm">Drag and drop or click to browse</p>
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center relative bg-black/20 rounded-xl overflow-hidden">
                <img 
                  src={image} 
                  alt="Workspace" 
                  style={filterStyle}
                  className="max-w-full max-h-[600px] object-contain transition-all duration-300" 
                />
              </div>
            )}
          </div>

          {/* Sidebar Controls */}
          <div className="w-full lg:w-80 space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
              <div className="flex items-center gap-2 mb-6 text-slate-300 font-semibold uppercase text-xs tracking-wider">
                <Sliders className="w-4 h-4 text-blue-400" />
                Adjustments
              </div>
              
              <div className="space-y-6">
                {/* Brightness */}
                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-2">
                    <label>Brightness</label>
                    <span className="font-mono">{filters.brightness}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="200" 
                    value={filters.brightness}
                    onChange={(e) => setFilters({...filters, brightness: Number(e.target.value)})}
                    className="w-full accent-blue-500 bg-slate-800"
                  />
                </div>

                {/* Contrast */}
                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-2">
                    <label>Contrast</label>
                    <span className="font-mono">{filters.contrast}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="200" 
                    value={filters.contrast}
                    onChange={(e) => setFilters({...filters, contrast: Number(e.target.value)})}
                    className="w-full accent-blue-500 bg-slate-800"
                  />
                </div>

                {/* Saturation */}
                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-2">
                    <label>Saturation</label>
                    <span className="font-mono">{filters.saturation}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="200" 
                    value={filters.saturation}
                    onChange={(e) => setFilters({...filters, saturation: Number(e.target.value)})}
                    className="w-full accent-blue-500 bg-slate-800"
                  />
                </div>

                {/* Sepia */}
                <div>
                  <div className="flex justify-between text-xs text-slate-400 mb-2">
                    <label>Sepia</label>
                    <span className="font-mono">{filters.sepia}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="100" 
                    value={filters.sepia}
                    onChange={(e) => setFilters({...filters, sepia: Number(e.target.value)})}
                    className="w-full accent-blue-500 bg-slate-800"
                  />
                </div>

                <div className="pt-4 border-t border-slate-800 space-y-3">
                  <button 
                    onClick={autoEnhance}
                    className="w-full flex justify-center items-center gap-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-sm font-semibold py-2.5 rounded-lg transition-all"
                  >
                    <Sparkles className="w-4 h-4" />
                    Auto Enhance
                  </button>
                  <button 
                    onClick={resetFilters}
                    className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold py-2.5 rounded-lg transition-colors border border-slate-700"
                  >
                    Reset Filters
                  </button>
                </div>
              </div>
            </div>
            
            {image && (
              <div className="space-y-3">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex justify-center items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold py-3 rounded-xl transition-all border border-slate-700"
                >
                  <Upload className="w-4 h-4" />
                  Upload New Image
                </button>
                <button 
                  onClick={handleDownload}
                  className="w-full flex justify-center items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold py-3 rounded-xl transition-all"
                >
                  <Download className="w-4 h-4" />
                  Download Image
                </button>
                <button 
                  onClick={() => setImage(null)}
                  className="w-full flex justify-center items-center gap-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 hover:border-slate-700 text-slate-400 hover:text-red-400 text-sm font-semibold py-3 rounded-xl transition-all"
                >
                  Close Image
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
