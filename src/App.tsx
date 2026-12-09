import { useState, useEffect } from 'react'
import PixiGame from './components/PixiGame'

function App() {
  const [gameStarted, setGameStarted] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [worker, setWorker] = useState<Worker | null>(null) 
  
  const [kingdomStats, setKingdomStats] = useState<{color: string, wood: number, food: number}[]>([])
  const [activeTool, setActiveTool] = useState<string>('inspect')

  useEffect(() => {
    if (!gameStarted) return;

    const w = new Worker(new URL('./engine/worker.ts', import.meta.url), { type: 'module' });
    setWorker(w);

    w.onmessage = (event) => {
      if (event.data.type === 'STATE_UPDATE') {
        const { kingdoms } = event.data.payload;
        setKingdomStats(kingdoms.map((k: any) => ({ 
          color: k.color, 
          wood: Math.floor(k.wood), 
          food: Math.floor(k.food) 
        })));
      }
    };

    return () => w.terminate();
  }, [gameStarted]);

  const togglePause = () => {
    const newPausedState = !isPaused;
    setIsPaused(newPausedState);
    worker?.postMessage({ type: 'TOGGLE_PAUSE', payload: { isPaused: newPausedState } });
  };

  return (
    <div className="app-container">
      {!gameStarted && (
        <div className="ui-overlay">
          <h1>God Sim RTS</h1>
          <button onClick={() => setGameStarted(true)}>Start World</button>
        </div>
      )}
      
      {gameStarted && (
        <>
          <PixiGame worker={worker} activeTool={activeTool} />
          
          <div className="top-bar">
            <button className="icon-btn" onClick={togglePause}>
              <i className={`fa-solid ${isPaused ? 'fa-play' : 'fa-pause'}`}></i>
            </button>
          </div>

          <div className="stats-hud">
            {kingdomStats.map((k, i) => (
              <div key={i} className="stat-pill" style={{ borderColor: k.color }}>
                <span style={{ color: k.color }}>●</span> 
                🪵 {k.wood} | 🍞 {k.food}
              </div>
            ))}
          </div>

          <div className="god-toolbar">
            <button className={`action-btn ${activeTool === 'spawn_human' ? 'active' : ''}`} onClick={() => setActiveTool('spawn_human')}>👤 Human</button>
            <button className={`action-btn ${activeTool === 'spawn_orc' ? 'active' : ''}`} onClick={() => setActiveTool('spawn_orc')}>👹 Orc</button>
            <button className={`action-btn ${activeTool === 'spawn_tree' ? 'active' : ''}`} onClick={() => setActiveTool('spawn_tree')}>🌲 Tree</button>
            <button className={`action-btn ${activeTool === 'water' ? 'active' : ''}`} onClick={() => setActiveTool('water')}>💧 Water</button>
          </div>
        </>
      )}
    </div>
  )
}

export default App