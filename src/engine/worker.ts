import { PerlinNoise } from './noise';

// --- TYPES ---
interface Unit {
  id: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
}

// --- STATE ---
let mapSize = 512;
let mapData = new Uint8Array(0);
let units: Unit[] = [];
let isPaused = false;
let nextUnitId = 1;
let gameLoopInterval: any = null;

// --- INITIALIZATION ---
self.onmessage = (event) => {
  const { type, payload } = event.data; 

  if (type === 'INIT_WORLD') {
    mapSize = 512;
    mapData = new Uint8Array(mapSize * mapSize);
    const perlin = new PerlinNoise();
    const noiseScale = 0.015; 

    for (let y = 0; y < mapSize; y++) {
      for (let x = 0; x < mapSize; x++) {
        let noiseVal = (perlin.noise2D(x * noiseScale, y * noiseScale) + 1) / 2;
        let detail = (perlin.noise2D(x * noiseScale * 4, y * noiseScale * 4) + 1) / 2;
        noiseVal = (noiseVal * 0.75) + (detail * 0.25);

        let terrain = 0;
        if (noiseVal >= 0.85) terrain = 5;      // Mountain
        else if (noiseVal >= 0.70) terrain = 4; // Forest
        else if (noiseVal >= 0.45) terrain = 3; // Grass
        else if (noiseVal >= 0.40) terrain = 2; // Sand
        else if (noiseVal >= 0.35) terrain = 1; // Shallow Water
        
        mapData[y * mapSize + x] = terrain;
      }
    }

    self.postMessage({ type: 'WORLD_GENERATED', payload: { size: mapSize, mapData } });
    
    // Clear existing interval if any, then start the game loop (60 ticks per second)
    if (gameLoopInterval) clearInterval(gameLoopInterval);
    gameLoopInterval = setInterval(gameTick, 1000 / 60);
  }

  if (type === 'SPAWN_UNIT') {
    // Spawn near the center of the map
    units.push({
      id: nextUnitId++,
      x: mapSize / 2 + (Math.random() * 20 - 10),
      y: mapSize / 2 + (Math.random() * 20 - 10),
      targetX: mapSize / 2,
      targetY: mapSize / 2
    });
  }

  if (type === 'TOGGLE_PAUSE') {
    isPaused = payload.isPaused;
  }
};

// --- GAME LOOP ---
function gameTick() {
  if (isPaused) return;

  for (let u of units) {
    // Simple wander AI
    const dx = u.targetX - u.x;
    const dy = u.targetY - u.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 1) {
      // Reached target, pick a new one nearby
      u.targetX = u.x + (Math.random() * 10 - 5);
      u.targetY = u.y + (Math.random() * 10 - 5);
    } else {
      // Move towards target
      const speed = 0.1;
      u.x += (dx / dist) * speed;
      u.y += (dy / dist) * speed;
    }
  }

  // Send state to main thread
  if (units.length > 0) {
    self.postMessage({ type: 'STATE_UPDATE', payload: { units } });
  }
}