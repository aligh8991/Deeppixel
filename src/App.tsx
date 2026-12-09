import { useState, useEffect } from 'react'
import PixiGame from './components/PixiGame'

function App() {
  const [gameStarted, setGameStarted] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  // Changed from useRef to useState so PixiGame knows when the worker is ready
  const [worker, setWorker] = useState<Worker | null>(null) 

  useEffect(() => {
    if (!gameStarted) return;

    const w = new Worker(new URL('./engine/worker.ts', import.meta.url), { type: 'module' });
    setWorker(w);
    
    // Tell worker to start generating
    w.postMessage({ type: 'INIT_WORLD' });

    return () => {
      w.terminate();
    };
  }, [gameStarted]);

  const togglePause = () => {
    const newPausedState = !isPaused;
    setIsPaused(newPausedState);
    worker?.postMessage({ type: 'TOGGLE_PAUSE', payload: { isPaused: newPausedState } });
  };

  const spawnUnit = () => {
    worker?.postMessage({ type: 'SPAWN_UNIT' });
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
          
          {/* Top Bar UI */}
          <div className="top-bar">
            <button className="icon-btn" onClick={togglePause}>
              <i className={`fa-solid ${isPaused ? 'fa-play' : 'fa-pause'}`}></i>
            </button>
          </div>

          {/* Bottom Bar UI */}
          <div className="bottom-bar">
            <button className="action-btn" onClick={spawnUnit}>
              <i className="fa-solid fa-user-plus"></i> Spawn Unit
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default App