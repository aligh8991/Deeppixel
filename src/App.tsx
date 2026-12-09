import { useState } from 'react'
import PixiGame from './components/PixiGame'

function App() {
  const [gameStarted, setGameStarted] = useState(false)

  return (
    <div className="app-container">
      {!gameStarted && (
        <div className="ui-overlay">
          <h1>God Sim RTS</h1>
          <button onClick={() => setGameStarted(true)}>Start World</button>
        </div>
      )}
      
      {gameStarted && <PixiGame />}
    </div>
  )
}

export default App