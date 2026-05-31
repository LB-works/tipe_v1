import React, { useEffect, useRef } from 'react';

/**
 * AudioVisualizer
 * 
 * A minimalist, grayscale audio visualizer component.
 * Uses Web Audio API to render a real-time waveform on a canvas.
 * 
 * @param mediaStream The active MediaStream from getUserMedia
 */
interface AudioVisualizerProps {
  mediaStream: MediaStream | null;
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({ mediaStream }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!mediaStream || !canvasRef.current) return;

    // Initialize AudioContext and Analyser
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const analyser = audioContext.createAnalyser();
    const source = audioContext.createMediaStreamSource(mediaStream);
    
    // Low FFT size for a minimalist, chunky bar look
    analyser.fftSize = 64; 
    analyser.smoothingTimeConstant = 0.8;
    source.connect(analyser);
    
    analyserRef.current = analyser;
    audioContextRef.current = audioContext;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);

      // Clear canvas with transparency
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const barGap = 3;
      const barWidth = (canvas.width - (bufferLength - 1) * barGap) / bufferLength;
      const centerY = canvas.height / 2;

      for (let i = 0; i < bufferLength; i++) {
        // Calculate height based on frequency data (0-255)
        // Scaled to fit within the 40px height with some padding
        const barHeight = (dataArray[i] / 255) * (canvas.height * 0.9);
        
        // Grayscale color palette (Notion-like Slate colors)
        // Opacity scales with volume for a more dynamic feel
        const opacity = 0.3 + (dataArray[i] / 255) * 0.7;
        ctx.fillStyle = `rgba(100, 116, 139, ${opacity})`; // slate-500
        
        // Draw symmetrically from the vertical center
        // Rounding for a cleaner look on high-DPI screens
        const x = i * (barWidth + barGap);
        const y = centerY - barHeight / 2;
        
        // Draw rounded-ish bars (using small rects)
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(x, y, barWidth, Math.max(2, barHeight), 2);
            ctx.fill();
        } else {
            ctx.fillRect(x, y, barWidth, Math.max(2, barHeight));
        }
      }
    };

    draw();

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(console.error);
      }
    };
  }, [mediaStream]);

  return (
    <div className="w-full flex justify-center items-center h-10 mb-8 overflow-hidden">
      <canvas 
        ref={canvasRef} 
        width={280} 
        height={40} 
        className="opacity-70"
        style={{ width: '280px', height: '40px' }}
      />
    </div>
  );
};

export default AudioVisualizer;
