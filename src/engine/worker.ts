import { PerlinNoise } from './noise';
import { findPath } from './pathfinding';

interface Unit {
  id: number;
  x: number;
  y: number;
  kingdomId: number;
  color: string;
  species: 'human' | 'orc';
  health: number;
  state: 'IDLE' | 'TO_RESOURCE' | 'GATHERING' | 'TO_BASE' | 'TO_ENEMY' | 'COMBAT' | 'WANDER';
  path: { x: number, y: number }[];
  targetResource: { x: number, y: number, type: 'wood' | 'stone' } | null;
  enemyTargetId: number | null;
  gatherTimer: number;
}

interface Building {
  type: 'towncenter' | 'house' | 'farm';
  x: number;
  y: number;
  color: string;
}

interface Kingdom {
  id: number;
  species: 'human' | 'orc';
  wood: number;
  food: number;
  stone: number;
  color: string;
  baseX: number;
  baseY: number;
  buildings: Building[];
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

// This is used in gameTick to regrow trees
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
        id: nextKingdomId++, 
        species,
        wood: 100, 
        food: 100,
        stone: 0,
        color, 
        baseX: x, 
        baseY: y,
        buildings: [{ type: 'towncenter', x, y, color }],
        maxPopulation: 5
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

    // 1. Regrowth (Uses regrowQueue)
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

      k.food -= (currentPopulation * 0.05);
      if (k.food < 0) k.food = 0;

      if (k.food === 0) {
        units.forEach(u => {
          if (u.kingdomId === k.id) u.health -= 0.1;
        });
      }

      if (k.wood >= 50 && k.maxPopulation < 30) {
        k.wood -= 50;
        k.maxPopulation += 5;
        let buildX = k.baseX + Math.floor(Math.random() * 10) - 5;
        let buildY = k.baseY + Math.floor(Math.random() * 10) - 5;
        if (buildX >= 0 && buildX < mapSize && buildY >= 0 && buildY < mapSize) {
            k.buildings.push({ type: 'house', x: buildX, y: buildY, color: k.color });
        }
      }

      if (k.wood >= 30 && k.food < 50 && k.buildings.filter(b => b.type === 'farm').length < 3) {
        k.wood -= 30;
        let buildX = k.baseX + Math.floor(Math.random() * 12) - 6;
        let buildY = k.baseY + Math.floor(Math.random() * 12) - 6;
        if (buildX >= 0 && buildX < mapSize && buildY >= 0 && buildY < mapSize) {
            k.buildings.push({ type: 'farm', x: buildX, y: buildY, color: k.color });
        }
      }

      const farms = k.buildings.filter(b => b.type === 'farm').length;
      k.food += (farms * 0.2);

      if (currentPopulation < k.maxPopulation && k.food > 10) {
        const spawnBuilding = k.buildings[Math.floor(Math.random() * k.buildings.length)];
        units.push({
          id: nextUnitId++, x: spawnBuilding.x, y: spawnBuilding.y, kingdomId: k.id, color: k.color, species: k.species,
          health: 100, state: 'IDLE', path: [], targetResource: null, enemyTargetId: null, gatherTimer: 0
        });
      }
    }

    // 3. Unit Logic (Uses findPath)
    for (let u of units) {
      if (u.health <= 0) continue;

      let nearestEnemy: Unit | null = null;
      let nearestEnemyDist = 9999;
      const aggroRange = u.species === 'orc' ? 10 : 8;

      for (let other of units) {
        if (other.kingdomId !== u.kingdomId && other.health > 0) {
          const dist = Math.hypot(other.x - u.x, other.y - u.y);
          if (dist < aggroRange && dist < nearestEnemyDist) {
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
          u.path = [{ x: nearestEnemy.x, y: nearestEnemy.y }]; 
        }
      } else if (u.state === 'TO_ENEMY' || u.state === 'COMBAT') {
        u.state = 'IDLE';
        u.enemyTargetId = null;
      }

      if (u.state === 'IDLE') {
        const kingdom = kingdoms.find(k => k.id === u.kingdomId);
        if (!kingdom) continue;

        let bestTarget = null;
        let bestDist = 9999;
        const r = 25;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const nx = Math.floor(u.x) + dx;
            const ny = Math.floor(u.y) + dy;
            if (nx >= 0 && nx < mapSize && ny >= 0 && ny < mapSize) {
              const terr = mapData[ny * mapSize + nx];
              if (terr === 4 || terr === 5) { 
                const dist = Math.hypot(dx, dy);
                if (dist < bestDist) {
                  bestDist = dist;
                  bestTarget = { x: nx, y: ny, type: terr === 4 ? 'wood' : 'stone' };
                }
              }
            }
          }
        }

        if (bestTarget) {
          // USES findPath HERE
          const path = findPath(u.x, u.y, bestTarget.x, bestTarget.y, mapData, mapSize);
          if (path) {
            u.path = path;
            u.targetResource = bestTarget as any;
            u.state = 'TO_RESOURCE';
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
          const damage = u.species === 'orc' ? 1.0 : 0.5;
          target.health -= damage; 
        } else {
          u.state = 'IDLE';
          u.enemyTargetId = null;
        }
      }
      else if (u.state === 'WANDER') {
        if (moveAlongPath(u)) u.state = 'IDLE';
      }
      else if (u.state === 'TO_RESOURCE') {
        if (moveAlongPath(u)) {
          u.state = 'GATHERING';
          u.gatherTimer = 40; 
        }
      } 
      else if (u.state === 'GATHERING') {
        u.gatherTimer--;
        if (u.gatherTimer <= 0) {
          if (u.targetResource) {
            const idx = u.targetResource.y * mapSize + u.targetResource.x;
            
            if (u.targetResource.type === 'wood') {
              mapData[idx] = 3; 
              // USES regrowQueue HERE
              regrowQueue.push({ x: u.targetResource.x, y: u.targetResource.y, timer: 600 }); 
              self.postMessage({ type: 'TILE_UPDATED', payload: { x: u.targetResource.x, y: u.targetResource.y, terrain: 3 } });
            }
            
            u.targetResource = null;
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
          if (k) {
            if (u.targetResource?.type === 'stone' || mapData[Math.floor(u.y) * mapSize + Math.floor(u.x)] === 5) {
               k.stone += (u.species === 'orc' ? 5 : 10);
            } else {
               k.wood += 10;
            }
          }
          u.state = 'IDLE';
        }
      }
    }

    units = units.filter(u => u.health > 0);

    self.postMessage({ type: 'STATE_UPDATE', payload: { units, kingdoms } });

  } catch (err: any) {
    self.postMessage({ type: 'ERROR', payload: { message: "Tick Error: " + err.message } });
  }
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