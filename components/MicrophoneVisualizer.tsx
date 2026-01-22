import React from 'react';

interface MicrophoneVisualizerProps {
  isRecording: boolean;
}

const MicrophoneVisualizer: React.FC<MicrophoneVisualizerProps> = ({ isRecording }) => {
  return (
    <div className="relative flex items-center justify-center w-32 h-32 mb-8">
      {/* Outer pulsing rings */}
      {isRecording && (
        <>
          <div className="absolute w-full h-full rounded-full bg-red-500 opacity-20 animate-ping"></div>
          <div className="absolute w-28 h-28 rounded-full bg-red-500 opacity-30 animate-pulse"></div>
        </>
      )}
      
      {/* Main Microphone Icon Circle */}
      <div className={`relative z-10 flex items-center justify-center w-24 h-24 rounded-full transition-colors duration-300 shadow-xl ${isRecording ? 'bg-red-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-10 h-10">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
        </svg>
      </div>
    </div>
  );
};

export default MicrophoneVisualizer;
