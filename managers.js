// --- MANAGERS.JS ---
class SimulationManager {
    constructor() {
        this.kingdoms = new Map(); // id -> KingdomData
        this.units = [];           // Array of Unit objects
        this.buildings = [];
        this.cultures = new Map();
        
        this.tickRate = 60; // Fixed simulation tick
        this.accumulator = 0;
    }

    spawnKingdom(speciesId, x, y) {
        const id = Math.random().toString(36).substr(2, 9);
        const color = KINGDOM_COLORS[Math.floor(Math.random() * KINGDOM_COLORS.length)];
        
        const cultureId = 'cult_' + Math.random().toString(36).substr(2, 5);
        this.cultures.set(cultureId, new CultureData(cultureId));

        const kData = new KingdomData(id, speciesId, color);
        kData.cultureId = cultureId;
        kData.capitalX = x;
        kData.capitalY = y;
        this.kingdoms.set(id, kData);

        // Spawn initial units
        for (let i = 0; i < 5; i++) {
            this.spawnUnit(x, y, speciesId, id, cultureId);
        }
        
        // Spawn Town Center
        this.buildings.push({ type: 'House', x: x, y: y, color: color, kingdomId: id });
        
        return kData;
    }

    spawnUnit(x, y, speciesId, kingdomId, cultureId) {
        const uData = new UnitData(Math.random().toString(36).substr(2, 9), x, y, speciesId, kingdomId, cultureId);
        const unit = new Unit(uData);
        this.units.push(unit);
        return unit;
    }

    getKingdom(id) {
        return this.kingdoms.get(id);
    }

    // Find the nearest tree for a unit
    findNearestTree(unit) {
        // Simplified search for performance
        let bestDist = 9999;
        let bestNode = null;
        const radius = 15;
        
        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const nx = Math.floor(unit.data.x) + dx;
                const ny = Math.floor(unit.data.y) + dy;
                if (nx >= 0 && nx < gameState.mapWidth && ny >= 0 && ny < gameState.mapHeight) {
                    if (gameState.mapData[ny * gameState.mapWidth + nx] === TERRAIN.FOREST) {
                        const dist = Math.hypot(dx, dy);
                        if (dist < bestDist) {
                            bestDist = dist;
                            bestNode = { x: nx, y: ny };
                        }
                    }
                }
            }
        }
        return bestNode;
    }
    
    // Find nearest enemy based on Kingdom diplomacy
    findNearestEnemy(unit) {
        const myKingdom = this.kingdoms.get(unit.data.kingdomId);
        if (!myKingdom) return null;

        let bestDist = 8; // Aggro range
        let bestEnemy = null;

        for (let other of this.units) {
            if (other.data.isDead) continue;
            if (other.data.kingdomId === myKingdom.id) continue;
            
            // Check diplomacy (are they enemies?)
            if (myKingdom.enemies.has(other.data.kingdomId) || Math.random() < 0.1) { // 10% chance to aggro neutrals
                const dist = Math.hypot(other.data.x - unit.data.x, other.data.y - unit.data.y);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestEnemy = other;
                }
            }
        }
        return bestEnemy;
    }

    update(dt) {
        // 1. Update Kingdoms
        this.kingdoms.forEach(k => {
            // Expand territory
            if (k.territoryRadius < 25) k.territoryRadius += 0.01 * dt;
            // Generate food/wood passively
            k.wood += 0.5 * dt;
            k.stone += 0.2 * dt;
        });

        // 2. Update Units
        for (let u of this.units) {
            u.update(dt, this);
        }

        // 3. Cleanup dead
        this.units = this.units.filter(u => !u.data.isDead);
    }
}

const simManager = new SimulationManager();