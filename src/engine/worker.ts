import { PerlinNoise } from './noise';
import { findPath } from './pathfinding';

// ... (Interfaces remain the same) ...

interface Unit {
  id: number; x: number; y: number; kingdomId: number; color: string; species: 'human' | 'orc';
  health: number; state: 'IDLE' | 'TO_RESOURCE' | 'GATHERING' | 'TO_BASE' | 'TO_ENEMY' | 'COMBAT' | 'WANDER';
  path: { x: number, y: number }[]; targetResource: { x: number, y: number, type: 'wood' | 'stone' } | null;
  enemyTargetId: number | null; gatherTimer: number;
}

interface Building {
  type: 'towncenter' | 'house' | 'farm'; x: number; y: number; color: string;
}

interface Kingdom {
  id: number; species: 'human' | 'orc'; wood: number; food: number; stone: number; color: string;
  baseX: number; baseY: number; buildings: Building[]; maxPopulation: number;
}

let mapSize = 256; 
let mapData = new Uint8Array(0);
let units: Unit[] = [];
let kingdoms: Kingdom[] = [];
let isPaused = false;
let nextUnitId = 1;
let nextKingdomId = 1;
let gameLoopInterval: any = null;

let regrowQueue: { x: number, y: number, timer: number }[] = [];
const KINGDOM_COLORS = ['#e74c3c', '#3498db', '#9b59b6', '#e67e22', '#f1c40f'];

self.onmessage = (event) => {
  try {
    const { type, payload } = event.data; 

    if (type === 'INIT_WORLD') {
      mapSize = 256; 
      mapData = new Uint8Array(mapSize * mapSize);
      const perlin = new PerlinNoise();
      const noiseScale = 0.03; 

      for (let y = 0; y < mapSize; y++) {
        for (let x = 0; x < mapSize; x++) {
          let noiseVal = (perlin.noise2D(x * noiseScale, y * noiseScale) + 1) / 2;
          let detail = (perlin.noise2D(x * noiseScale * 4, y * noiseScale * 4) + 1) / 2;
          noiseVal = (noiseVal * 0.75) + (detail * 0.25);

          let terrain = 0;
          if (noiseVal >= 0.85) terrain = 5;
          else if (noiseVal >= 0.70) terrain = 4;
          else if (noiseVal >= 0.45) terrain = 3;
          else if (noiseVal >= 0.40) terrain = 2;
          else if (noiseVal >= 0.35) terrain = 1;
          
          mapData[y * mapSize + x] = terrain;
        }
      }

      self.postMessage({ type: 'WORLD_GENERATED', payload: { size: mapSize, mapData } });
      
      if (gameLoopInterval) clearInterval(gameLoopInterval);
      gameLoopInterval = setInterval(gameTick, 1000 / 20); 
    }

    if (type === 'SPAWN_KINGDOM') {
      const { species } = payload;
      let x = 0, y = 0, valid = false;
      let attempts = 0;
      
      while (!valid && attempts < 100) {
        x = Math.floor(Math.random() * mapSize);
        y = Math.floor(Math.random() * mapSize);
        const terrain = mapData[y * mapSize + x];
        if (terrain === 2 || terrain === 3 || terrain === 4) valid = true;
        attempts++;
      }

      if (!valid) { x = Math.floor(mapSize/2); y = Math.floor(mapSize/2); }

      const color = KINGDOM_COLORS[kingdoms.length % KINGDOM_COLORS.length];
      const kingdom: Kingdom = { 
        id: nextKingdomId++, species, wood: 100, food: 100, stone: 0, color, baseX: x, baseY: y,
        buildings: [{ type: 'towncenter', x, y, color }], maxPopulation: 5
      };
      kingdoms.push(kingdom);

      for (let i = 0; i < 5; i++) {
        units.push({
          id: nextUnitId++, x: x, y: y, kingdomId: kingdom.id, color: color, species: species,
          health: 100, state: 'IDLE', path: [], targetResource: null, enemyTargetId: null, gatherTimer: 0
        });
      }
      
      self.postMessage({ type: 'STATE_UPDATE', payload: { units, kingdoms } });
    }

    if (type === 'SPAWN_TREE') {
      const { x, y } = payload;
      const idx = y * mapSize + x;
      if (mapData[idx] === 3) {
        mapData[idx] = 4;
        self.postMessage({ type: 'TILE_UPDATED', payload: { x, y, terrain: 4 } });
      }
    }

    if (type === 'TERRAFORM_WATER') {
      const { x, y } = payload;
      const idx = y * mapSize + x;
      mapData[idx] = 1; 
      self.postMessage({ type: 'TILE_UPDATED', payload: { x, y, terrain: 1 } });
    }

    if (type === 'TOGGLE_PAUSE') {
      isPaused = payload.isPaused;
    }
  } catch (err: any) {
    self.postMessage({ type: 'ERROR', payload: { message: err.message } });
  }
};

function gameTick() {
  try {
    if (isPaused) return;
    // ... (Rest of the gameTick function remains exactly the same) ...
    
    // [PASTE THE REST OF gameTick FROM PREVIOUS MESSAGE HERE]
    // ...
    
  } catch (err: any) {
    self.postMessage({ type: 'ERROR', payload: { message: "Tick Error: " + err.message } });
  }
}
// ... (moveAlongPath function remains the same) ...