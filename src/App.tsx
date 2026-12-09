import { useState, useEffect } from 'react'
import PixiGame from './components/PixiGame'

function App() {
  const [gameStarted, setGameStarted] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [worker, setWorker] = useState<Worker | null>(null) 
  const [kingdomStats, setKingdomStats] = useState<{color: string, wood: number}[]>([])

  useEffect(() => {
    if (!gameStarted) return;

    const w = new Worker(new URL('./engine/worker.ts', import.meta.url), { type: 'module' });
    setWorker(w);
    
    w.postMessage({ type: 'INIT_WORLD' });

    w.onmessage = (event) => {
      if (event.data.type === 'STATE_UPDATE') {
        const { kingdoms } = event.data.payload;
        setKingdomStats(kingdoms.map((k: any) => ({ color: k.color, wood: k.wood })));
      }
    };

    return () => w.terminate();
  }, [gameStarted]);

  const togglePause = () => {
    const newPausedState = !isPaused;
    setIsPaused(newPausedState);
    worker?.postMessage({ type: 'TOGGLE_PAUSE', payload: { isPaused: newPausedState } });
  };

  const spawnKingdom = () => {
    worker?.postMessage({ type: 'SPAWN_KINGDOM' });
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
          <PixiGame worker={worker} />
          
          <div className="top-bar">
            <button className="icon-btn" onClick={togglePause}>
              <i className={`fa-solid ${isPaused ? 'fa-play' : 'fa-pause'}`}></i>
            </button>
          </div>

          {/* Kingdom Stats HUD */}
          <div className="stats-hud">
            {kingdomStats.map((k, i) => (
              <div key={i} className="stat-pill" style={{ borderColor: k.color }}>
                <span style={{ color: k.color }}>●</span> Wood: {k.wood}
              </div>
            ))}
          </div>

          <div className="bottom-bar">
            <button className="action-btn" onClick={spawnKingdom}>
              <i className="fa-solid fa-castle"></i> Spawn Kingdom
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default App