import { useState, useEffect, useRef } from 'react'
import PixiGame from './components/PixiGame'

function App() {
  const [gameStarted, setGameStarted] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const workerRef = useRef<Worker | null>(null)

  // Initialize Worker
  useEffect(() => {
    if (!gameStarted) return;

    workerRef.current = new Worker(new URL('./engine/worker.ts', import.meta.url), { type: 'module' });
    workerRef.current.postMessage({ type: 'INIT_WORLD' });

    return () => {
      workerRef.current?.terminate();
    };
  }, [gameStarted]);

  const togglePause = () => {
    const newPausedState = !isPaused;
    setIsPaused(newPausedState);
    workerRef.current?.postMessage({ type: 'TOGGLE_PAUSE', payload: { isPaused: newPausedState } });
  };

  const spawnUnit = () => {
    workerRef.current?.postMessage({ type: 'SPAWN_UNIT' });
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
          <PixiGame worker={workerRef.current} />
          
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