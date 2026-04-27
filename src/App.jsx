import React, { useState, useEffect, useRef, useCallback } from 'react';
import { morseMap, reverseMorseMap, morseTree } from './morse';

// Simple Toast Component
const Toast = ({ message, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed bottom-24 right-4 bg-gray-800 text-white px-4 py-3 rounded-lg shadow-lg flex items-center space-x-3 z-50 animate-bounce border border-gray-700">
      <span className="material-symbols-outlined text-green-400">check_circle</span>
      <span>{message}</span>
    </div>
  );
};

// SVG Tree Component for reliable lines and compactness
const MorseTreeSVG = ({ activeCode }) => {
  const nodeRadius = 18;
  const levelHeight = 60;
  
  // Calculate node positions recursively
  const getNodes = (node, x, y, width, level = 0) => {
    if (!node || level > 4) return [];
    
    const nodes = [{ ...node, x, y }];
    const nextWidth = width / 2;
    
    if (node.dot) {
      nodes.push(...getNodes(node.dot, x - nextWidth, y + levelHeight, nextWidth, level + 1));
    }
    if (node.dash) {
      nodes.push(...getNodes(node.dash, x + nextWidth, y + levelHeight, nextWidth, level + 1));
    }
    return nodes;
  };

  const allNodes = getNodes(morseTree, 400, 40, 200);

  return (
    <div className="w-full overflow-x-auto overflow-y-hidden py-4 bg-gray-800/30 rounded-2xl border border-gray-700/50 mb-6 flex justify-center shadow-inner touch-pan-x">
      <svg viewBox="0 0 800 320" className="w-full max-w-[800px] min-w-[600px] h-auto font-sans">
        {/* Lines First */}
        {allNodes.map((node, i) => (
          <React.Fragment key={`lines-${i}`}>
            {node.dot && (
              <line 
                x1={node.x} y1={node.y} 
                x2={node.x - (allNodes.find(n => n.code === node.dot.code)?.x ? (node.x - allNodes.find(n => n.code === node.dot.code).x) : 0)} 
                y2={node.y + levelHeight}
                className={`transition-colors duration-300 stroke-2 ${activeCode.startsWith(node.dot.code) ? 'stroke-blue-500' : 'stroke-gray-700'}`}
                x2={allNodes.find(n => n.code === node.dot.code).x}
              />
            )}
            {node.dash && (
              <line 
                x1={node.x} y1={node.y} 
                x2={allNodes.find(n => n.code === node.dash.code).x} 
                y2={node.y + levelHeight}
                className={`transition-colors duration-300 stroke-2 ${activeCode.startsWith(node.dash.code) ? 'stroke-blue-500' : 'stroke-gray-700'}`}
              />
            )}
          </React.Fragment>
        ))}
        
        {/* Nodes Second */}
        {allNodes.map((node, i) => {
          const isActive = activeCode === node.code;
          const isPath = activeCode.startsWith(node.code) && node.code !== '';
          
          return (
            <g key={`node-${i}`} className="cursor-default">
              <circle 
                cx={node.x} cy={node.y} r={nodeRadius}
                className={`transition-all duration-300 ${isActive ? 'fill-blue-500 stroke-blue-300 stroke-2' : isPath ? 'fill-blue-900 stroke-blue-700 stroke-1' : 'fill-gray-900 stroke-gray-700 stroke-1'}`}
              />
              <text 
                x={node.x} y={node.y + 1} 
                textAnchor="middle" dominantBaseline="middle"
                className={`text-[12px] font-bold ${isActive ? 'fill-white' : isPath ? 'fill-blue-200' : 'fill-gray-500'}`}
              >
                {node.char || (node.code === '' ? '●' : '')}
              </text>
              {/* Dot/Dash indicator text on paths */}
              {node.code && (
                <text 
                  x={node.x + (node.code.endsWith('.') ? -10 : 10)} 
                  y={node.y - 20}
                  className="text-[10px] fill-gray-600 font-mono"
                  textAnchor="middle"
                >
                  {node.code.slice(-1)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState('translator'); // Swapped default
  const [settings, setSettings] = useState({ diffPitch: false, haptic: true });
  const [inputBuffer, setInputBuffer] = useState('');
  const [outputBuffer, setOutputBuffer] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  
  // Translator state
  const [transMode, setTransMode] = useState('t2m');
  const [transInput, setTransInput] = useState('');
  
  const audioCtxRef = useRef(null);
  const oscRef = useRef(null);
  const spaceDownTimeRef = useRef(0);
  const lastInputTimeRef = useRef(Date.now());
  const inputBufferRef = useRef('');
  const isKeyDownRef = useRef({ space: false, ControlLeft: false, ControlRight: false });

  const initAudio = () => {
    if (!audioCtxRef.current) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      audioCtxRef.current = new AudioContext();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
  };

  const playTone = (type) => {
    initAudio();
    const ctx = audioCtxRef.current;
    if (oscRef.current) {
      oscRef.current.stop();
      oscRef.current.disconnect();
    }
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    let freq = 700;
    if (settings.diffPitch) {
      freq = type === 'dot' ? 800 : 600;
    }
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.01);
    
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start();
    oscRef.current = osc;
  };

  const stopTone = () => {
    if (oscRef.current && audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      oscRef.current.stop(ctx.currentTime + 0.01);
      oscRef.current = null;
    }
  };

  const triggerHaptic = (duration) => {
    if (settings.haptic && navigator.vibrate) {
      navigator.vibrate(duration);
    }
  };

  const processSymbol = useCallback((symbol) => {
    setInputBuffer((prev) => {
      const next = prev + symbol;
      inputBufferRef.current = next;
      return next;
    });
    lastInputTimeRef.current = Date.now();
  }, []);

  const evaluateBuffer = useCallback(() => {
    const code = inputBufferRef.current;
    if (code) {
      const char = reverseMorseMap[code];
      if (char) {
        setOutputBuffer((prev) => prev + char);
      } else {
        setOutputBuffer((prev) => prev + '#');
      }
      setInputBuffer('');
      inputBufferRef.current = '';
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'interactive') return;
    
    const interval = setInterval(() => {
      const now = Date.now();
      const idleTime = now - lastInputTimeRef.current;
      
      if (idleTime > 800 && inputBufferRef.current !== '') {
        evaluateBuffer();
      }
      if (idleTime > 2000) {
        setOutputBuffer((prev) => {
          if (prev.length > 0 && prev[prev.length - 1] !== ' ') {
            return prev + ' ';
          }
          return prev;
        });
        lastInputTimeRef.current = now;
      }
    }, 100);
    
    return () => clearInterval(interval);
  }, [activeTab, evaluateBuffer]);

  useEffect(() => {
    if (activeTab !== 'interactive') return;

    const handleKeyDown = (e) => {
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        isKeyDownRef.current.space = true;
        spaceDownTimeRef.current = Date.now();
        playTone('dot');
      } else if (e.code === 'ControlLeft') {
        e.preventDefault();
        isKeyDownRef.current.ControlLeft = true;
        playTone('dot');
        triggerHaptic(50);
        processSymbol('.');
      } else if (e.code === 'ControlRight') {
        e.preventDefault();
        isKeyDownRef.current.ControlRight = true;
        playTone('dash');
        triggerHaptic(200);
        processSymbol('-');
      }
    };

    const handleKeyUp = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        isKeyDownRef.current.space = false;
        const duration = Date.now() - spaceDownTimeRef.current;
        stopTone();
        if (duration < 250) {
          triggerHaptic(50);
          processSymbol('.');
        } else {
          triggerHaptic(200);
          processSymbol('-');
        }
      } else if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
        e.preventDefault();
        isKeyDownRef.current[e.code] = false;
        stopTone();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [activeTab, processSymbol, settings.haptic, settings.diffPitch]);

  const getTranslatedText = () => {
    if (!transInput) return '';
    if (transMode === 't2m') {
      return transInput.toUpperCase().split('').map(char => {
        if (char === ' ') return '/';
        return morseMap[char] || char;
      }).join(' ');
    } else {
      return transInput.split(' ').map(code => {
        if (code === '/' || code === '|') return ' ';
        return reverseMorseMap[code] || '#';
      }).join('');
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      setToastMessage('Copied to clipboard!');
    }).catch(() => {
      setToastMessage('Failed to copy');
    });
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4 sm:p-6 pb-32">
      <header className="w-full max-w-4xl flex justify-between items-center mb-6">
        <h1 className="text-xl sm:text-2xl font-black tracking-tighter text-white">
          MORSE <span className="text-blue-500">LAB</span>
        </h1>
        <div className="flex space-x-2">
          <button 
            onClick={() => setSettings(s => ({ ...s, diffPitch: !s.diffPitch }))}
            className={`p-2 rounded-lg transition-colors ${settings.diffPitch ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400'}`}
          >
            <span className="material-symbols-outlined text-sm">tune</span>
          </button>
          <button 
            onClick={() => setSettings(s => ({ ...s, haptic: !s.haptic }))}
            className={`p-2 rounded-lg transition-colors ${settings.haptic ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400'}`}
          >
            <span className="material-symbols-outlined text-sm">vibration</span>
          </button>
        </div>
      </header>

      <div className="flex bg-gray-900 p-1 rounded-xl mb-6 w-full max-w-xs border border-gray-800">
        <button 
          onClick={() => setActiveTab('translator')}
          className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'translator' ? 'bg-gray-800 text-white shadow-sm' : 'text-gray-500'}`}
        >
          Translator
        </button>
        <button 
          onClick={() => setActiveTab('interactive')}
          className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'interactive' ? 'bg-gray-800 text-white shadow-sm' : 'text-gray-500'}`}
        >
          Interactive
        </button>
      </div>

      <main className="w-full max-w-4xl flex flex-col flex-grow">
        {activeTab === 'translator' && (
          <div className="w-full flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="grid grid-cols-1 gap-4">
              <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden">
                <div className="px-4 py-2 border-b border-gray-800 flex justify-between items-center bg-gray-900/50">
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Input</span>
                  <button 
                    onClick={() => setTransMode(m => m === 't2m' ? 'm2t' : 't2m')}
                    className="flex items-center space-x-1 text-blue-500 text-[10px] font-bold"
                  >
                    <span>{transMode === 't2m' ? 'TEXT → MORSE' : 'MORSE → TEXT'}</span>
                    <span className="material-symbols-outlined text-xs">swap_horiz</span>
                  </button>
                </div>
                <textarea 
                  className="w-full bg-transparent p-4 outline-none resize-none h-32 text-lg font-mono placeholder-gray-700"
                  placeholder={transMode === 't2m' ? "Type text..." : "Type morse (.-)..."}
                  value={transInput}
                  onChange={(e) => setTransInput(e.target.value)}
                />
              </div>
              
              <div className="bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden relative group">
                <div className="px-4 py-2 border-b border-gray-800 bg-gray-900/50">
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Result</span>
                </div>
                <div className="p-4 h-32 text-lg font-mono break-all overflow-y-auto text-blue-400">
                  {getTranslatedText() || <span className="text-gray-800 italic">Empty...</span>}
                </div>
                {getTranslatedText() && (
                  <button 
                    onClick={() => copyToClipboard(getTranslatedText())}
                    className="absolute bottom-3 right-3 bg-blue-600 hover:bg-blue-500 text-white p-2 rounded-lg shadow-xl transition-all active:scale-95"
                  >
                    <span className="material-symbols-outlined text-sm">content_copy</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'interactive' && (
          <div className="w-full flex flex-col animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="bg-gray-900 rounded-2xl p-4 mb-4 border border-gray-800 shadow-sm">
              <div className="flex justify-between items-end mb-1">
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-gray-600 uppercase tracking-widest">Buffer</span>
                  <div className="h-6 flex items-center space-x-1">
                    {inputBuffer.split('').map((s, i) => (
                      <span key={i} className={`w-2 h-2 rounded-full ${s === '.' ? 'bg-blue-400' : 'bg-blue-600 w-4'}`}></span>
                    ))}
                    <span className="text-blue-500 font-mono text-xs ml-2">{inputBuffer}</span>
                  </div>
                </div>
                <button onClick={() => setOutputBuffer('')} className="text-red-900 hover:text-red-500 transition-colors">
                  <span className="material-symbols-outlined text-sm">delete</span>
                </button>
              </div>
              <div className="text-2xl font-mono text-white break-all min-h-[3rem] border-t border-gray-800 pt-2">
                {outputBuffer}<span className="inline-block w-2 h-6 bg-blue-500 animate-pulse ml-1 align-middle"></span>
              </div>
            </div>

            <MorseTreeSVG activeCode={inputBuffer} />

            <div className="text-[10px] text-gray-600 font-bold uppercase tracking-widest mb-2 text-center">Controls</div>
            <div className="grid grid-cols-2 gap-4 text-[10px] text-gray-500 px-4">
              <div className="flex items-center space-x-2"><kbd className="bg-gray-800 px-1 rounded border border-gray-700 text-gray-300">SPACE</kbd> <span>Timing based</span></div>
              <div className="flex items-center space-x-2"><kbd className="bg-gray-800 px-1 rounded border border-gray-700 text-gray-300">CTRL L/R</kbd> <span>Instant ./ -</span></div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Input Area - Fixed at bottom */}
      {activeTab === 'interactive' && (
        <div className="fixed bottom-0 left-0 w-full bg-gray-950 border-t border-gray-800 p-4 pb-6 flex flex-col gap-3 z-40">
          <div className="flex gap-3 h-16">
            <button 
              onMouseDown={(e) => { e.preventDefault(); playTone('dot'); triggerHaptic(50); processSymbol('.'); }}
              onMouseUp={(e) => { e.preventDefault(); stopTone(); }}
              onTouchStart={(e) => { e.preventDefault(); playTone('dot'); triggerHaptic(50); processSymbol('.'); }}
              onTouchEnd={(e) => { e.preventDefault(); stopTone(); }}
              className="flex-1 bg-gray-900 border border-gray-800 rounded-xl active:bg-blue-900/20 active:border-blue-500 transition-all flex flex-col items-center justify-center group"
            >
              <div className="w-2 h-2 rounded-full bg-blue-500 group-active:scale-125 transition-transform"></div>
              <span className="text-[10px] font-black text-gray-500 mt-1 uppercase">Dot</span>
            </button>
            <button 
              onMouseDown={(e) => { e.preventDefault(); playTone('dash'); triggerHaptic(200); processSymbol('-'); }}
              onMouseUp={(e) => { e.preventDefault(); stopTone(); }}
              onTouchStart={(e) => { e.preventDefault(); playTone('dash'); triggerHaptic(200); processSymbol('-'); }}
              onTouchEnd={(e) => { e.preventDefault(); stopTone(); }}
              className="flex-1 bg-gray-900 border border-gray-800 rounded-xl active:bg-blue-900/20 active:border-blue-500 transition-all flex flex-col items-center justify-center group"
            >
              <div className="w-6 h-2 rounded-full bg-blue-500 group-active:scale-110 transition-transform"></div>
              <span className="text-[10px] font-black text-gray-500 mt-1 uppercase">Dash</span>
            </button>
          </div>
          <button 
            onMouseDown={(e) => { e.preventDefault(); spaceDownTimeRef.current = Date.now(); playTone('dot'); }}
            onMouseUp={(e) => { 
              e.preventDefault(); 
              stopTone();
              const duration = Date.now() - spaceDownTimeRef.current;
              if (duration < 250) { triggerHaptic(50); processSymbol('.'); }
              else { triggerHaptic(200); processSymbol('-'); }
            }}
            onTouchStart={(e) => { e.preventDefault(); spaceDownTimeRef.current = Date.now(); playTone('dot'); }}
            onTouchEnd={(e) => { 
              e.preventDefault(); 
              stopTone();
              const duration = Date.now() - spaceDownTimeRef.current;
              if (duration < 250) { triggerHaptic(50); processSymbol('.'); }
              else { triggerHaptic(200); processSymbol('-'); }
            }}
            className="w-full h-20 bg-blue-600 border border-blue-500 rounded-2xl active:bg-blue-700 active:scale-[0.98] transition-all flex flex-col items-center justify-center shadow-lg shadow-blue-900/20"
          >
            <span className="material-symbols-outlined text-white text-3xl">keyboard_space</span>
            <span className="text-[10px] font-black text-blue-200 uppercase tracking-widest">Hold for timing</span>
          </button>
        </div>
      )}

      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage('')} />}
    </div>
  );
}
