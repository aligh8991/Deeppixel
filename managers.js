class SimulationManager {
    constructor() {
        this.kingdoms = new Map(); 
        this.units = [];           
        this.buildings = [];
        this.cultures = new Map();
        
        this.tickRate = 60; 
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

        for (let i = 0; i < 5; i++) {
            this.spawnUnit(x, y, speciesId, id, cultureId);
        }
        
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

    findNearestTree(unit) {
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
    
    findNearestEnemy(unit) {
        const myKingdom = this.kingdoms.get(unit.data.kingdomId);
        if (!myKingdom) return null;

        let bestDist = 8; 
        let bestEnemy = null;

        for (let other of this.units) {
            if (other.data.isDead || other.data.kingdomId === myKingdom.id) continue;
            
            const dist = Math.hypot(other.data.x - unit.data.x, other.data.y - unit.data.y);
            if (dist < bestDist) {
                bestDist = dist;
                bestEnemy = other;
            }
        }
        return bestEnemy;
    }

    update(dt) {
        // 1. Kingdom Updates
        this.kingdoms.forEach(k => {
            // Recalculate population accurately based on living units
            k.population = this.units.filter(u => u.data.kingdomId === k.id && !u.data.isDead).length;

            // Expand territory based on population
            const targetRadius = Math.min(25, 5 + (k.population * 0.5));
            if (k.territoryRadius < targetRadius) k.territoryRadius += 0.05 * dt;

            // Passive resource gathering
            k.wood += 0.5 * dt;
            k.stone += 0.2 * dt;

            // AI Building Logic
            if (!k.currentBuildTask) {
                if (k.population >= k.maxPopulation && k.wood >= BUILDINGS.HOUSE.costWood) {
                    k.currentBuildTask = { ...BUILDINGS.HOUSE, progress: 0 };
                    k.wood -= BUILDINGS.HOUSE.costWood;
                } else if (k.food < 50 && k.wood >= BUILDINGS.FARM.costWood) {
                    k.currentBuildTask = { ...BUILDINGS.FARM, progress: 0 };
                    k.wood -= BUILDINGS.FARM.costWood;
                }
            }

            if (k.currentBuildTask) {
                k.currentBuildTask.progress += 0.05 * dt; // Build speed
                if (k.currentBuildTask.progress >= k.currentBuildTask.time) {
                    k.maxPopulation += k.currentBuildTask.popCap || 0;
                    
                    // Spawn building near capital
                    this.buildings.push({
                        type: k.currentBuildTask.name,
                        x: k.capitalX + (Math.random() * 8 - 4),
                        y: k.capitalY + (Math.random() * 8 - 4),
                        color: k.color,
                        kingdomId: k.id
                    });
                    k.currentBuildTask = null;
                }
            }
        });

        // 2. Unit Updates
        for (let u of this.units) {
            u.update(dt, this);
        }

        // 3. Cleanup Dead Units
        if (Math.random() < 0.05) {
            this.units = this.units.filter(u => !u.data.isDead);
        }
    }
}

const simManager = new SimulationManager();