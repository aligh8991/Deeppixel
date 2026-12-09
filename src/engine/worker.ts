import { PerlinNoise } from './noise';
import { findPath } from './pathfinding';

interface Unit {
  id: number;
  x: number;
  y: number;
  kingdomId: number;
  color: string;
  health: number;
  state: 'IDLE' | 'TO_TREE' | 'CHOPPING' | 'TO_BASE' | 'TO_ENEMY' | 'COMBAT' | 'WANDER';
  path: { x: number, y: number }[];
  targetTree: { x: number, y: number } | null;
  enemyTargetId: number | null;
  chopTimer: number;
}

interface Kingdom {
  id: number;
  wood: number;
  color: string;
  baseX: number;
  baseY: number;
  buildings: { x: number, y: number }[];
  maxPopulation: number;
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
      id: nextKingdomId++, 
      wood: 0, 
      color, 
      baseX: x, 
      baseY: y,
      buildings: [{ x, y }],
      maxPopulation: 5
    };
    kingdoms.push(kingdom);

    for (let i = 0; i < 5; i++) {
      units.push({
        id: nextUnitId++, x: x, y: y, kingdomId: kingdom.id, color: color,
        health: 100, state: 'IDLE', path: [], targetTree: null, enemyTargetId: null, chopTimer: 0
      });
    }
    
    self.postMessage({ type: 'STATE_UPDATE', payload: { units, kingdoms } });
  }

  if (type === 'TOGGLE_PAUSE') {
    isPaused = payload.isPaused;
  }
};

function gameTick() {
  if (isPaused) return;

  // 1. Tree Regrowth
  for (let i = regrowQueue.length - 1; i >= 0; i--) {
    regrowQueue[i].timer -= 1;
    if (regrowQueue[i].timer <= 0) {
      const { x, y } = regrowQueue[i];
      mapData[y * mapSize + x] = 4;
      self.postMessage({ type: 'TILE_UPDATED', payload: { x, y, terrain: 4 } });
      regrowQueue.splice(i, 1);
    }
  }

  // 2. Kingdom Logic
  for (let k of kingdoms) {
    const currentPopulation = units.filter(u => u.kingdomId === k.id && u.health > 0).length;

    if (k.wood >= 50 && k.maxPopulation < 30) {
      k.wood -= 50;
      k.maxPopulation += 5;
      let buildX = k.baseX + Math.floor(Math.random() * 10) - 5;
      let buildY = k.baseY + Math.floor(Math.random() * 10) - 5;
      if (buildX >= 0 && buildX < mapSize && buildY >= 0 && buildY < mapSize) {
          k.buildings.push({ x: buildX, y: buildY });
      }
    }

    if (currentPopulation < k.maxPopulation) {
      const spawnBuilding = k.buildings[Math.floor(Math.random() * k.buildings.length)];
      units.push({
        id: nextUnitId++, x: spawnBuilding.x, y: spawnBuilding.y, kingdomId: k.id, color: k.color,
        health: 100, state: 'IDLE', path: [], targetTree: null, enemyTargetId: null, chopTimer: 0
      });
    }
  }

  // 3. Unit Logic
  for (let u of units) {
    if (u.health <= 0) continue; // Dead units don't act

    // Find nearby enemies (Combat)
    let nearestEnemy: Unit | null = null;
    let nearestEnemyDist = 9999;
    
    for (let other of units) {
      if (other.kingdomId !== u.kingdomId && other.health > 0) {
        const dist = Math.hypot(other.x - u.x, other.y - u.y);
        if (dist < 8 && dist < nearestEnemyDist) { // Aggro range of 8 tiles
          nearestEnemyDist = dist;
          nearestEnemy = other;
        }
      }
    }

    if (nearestEnemy) {
      u.enemyTargetId = nearestEnemy.id;
      if (nearestEnemyDist < 1.5) {
        u.state = 'COMBAT';
      } else if (u.state !== 'COMBAT') {
        u.state = 'TO_ENEMY';
        u.path = [{ x: nearestEnemy.x, y: nearestEnemy.y }]; // Direct path for simplicity in combat
      }
    } else if (u.state === 'TO_ENEMY' || u.state === 'COMBAT') {
      u.state = 'IDLE';
      u.enemyTargetId = null;
    }

    // Execute State
    if (u.state === 'IDLE') {
      const kingdom = kingdoms.find(k => k.id === u.kingdomId);
      if (!kingdom) continue;

      let bestTree = null;
      let bestDist = 9999;
      const r = 25;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = Math.floor(u.x) + dx;
          const ny = Math.floor(u.y) + dy;
          if (nx >= 0 && nx < mapSize && ny >= 0 && ny < mapSize) {
            if (mapData[ny * mapSize + nx] === 4) {
              const dist = Math.hypot(dx, dy);
              if (dist < bestDist) {
                bestDist = dist;
                bestTree = { x: nx, y: ny };
              }
            }
          }
        }
      }

      if (bestTree) {
        const path = findPath(u.x, u.y, bestTree.x, bestTree.y, mapData, mapSize);
        if (path) {
          u.path = path;
          u.targetTree = bestTree;
          u.state = 'TO_TREE';
        } else {
          u.state = 'WANDER';
          u.path = [{ x: u.x + (Math.random() * 5 - 2.5), y: u.y + (Math.random() * 5 - 2.5) }];
        }
      } else {
         u.state = 'WANDER';
         u.path = [{ x: u.x + (Math.random() * 5 - 2.5), y: u.y + (Math.random() * 5 - 2.5) }];
      }
    } 
    else if (u.state === 'TO_ENEMY') {
      if (moveAlongPath(u)) u.state = 'IDLE';
    }
    else if (u.state === 'COMBAT') {
      const target = units.find(t => t.id === u.enemyTargetId);
      if (target && target.health > 0) {
        // Deal damage every tick
        target.health -= 0.5; 
      } else {
        u.state = 'IDLE';
        u.enemyTargetId = null;
      }
    }
    else if (u.state === 'WANDER') {
      if (moveAlongPath(u)) u.state = 'IDLE';
    }
    else if (u.state === 'TO_TREE') {
      if (moveAlongPath(u)) {
        u.state = 'CHOPPING';
        u.chopTimer = 40; 
      }
    } 
    else if (u.state === 'CHOPPING') {
      u.chopTimer--;
      if (u.chopTimer <= 0) {
        if (u.targetTree) {
          const idx = u.targetTree.y * mapSize + u.targetTree.x;
          mapData[idx] = 3; 
          regrowQueue.push({ x: u.targetTree.x, y: u.targetTree.y, timer: 600 }); 
          self.postMessage({ type: 'TILE_UPDATED', payload: { x: u.targetTree.x, y: u.targetTree.y, terrain: 3 } });
          
          u.targetTree = null;
          const k = kingdoms.find(k => k.id === u.kingdomId);
          if (k) {
            const path = findPath(u.x, u.y, k.baseX, k.baseY, mapData, mapSize);
            u.path = path || [];
            u.state = 'TO_BASE';
          }
        }
      }
    } 
    else if (u.state === 'TO_BASE') {
      if (moveAlongPath(u)) {
        const k = kingdoms.find(k => k.id === u.kingdomId);
        if (k) k.wood += 10;
        u.state = 'IDLE';
      }
    }
  }

  // 4. Cleanup dead units
  units = units.filter(u => u.health > 0);

  self.postMessage({ type: 'STATE_UPDATE', payload: { units, kingdoms } });
}

function moveAlongPath(u: Unit): boolean {
  if (u.path.length === 0) return true;
  const target = u.path[0];
  const dx = target.x - u.x;
  const dy = target.y - u.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < 0.1) {
    u.x = target.x; u.y = target.y;
    u.path.shift();
  } else {
    const speed = 0.15;
    u.x += (dx / dist) * speed;
    u.y += (dy / dist) * speed;
  }
  return u.path.length === 0;
}