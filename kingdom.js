class Kingdom {
    constructor(species, color, startX, startY) {
        this.id = Math.random().toString(36).substr(2, 9);
        this.species = species;
        this.color = color;
        this.x = startX;
        this.y = startY;
        
        this.population = 0;
        this.maxPopulation = 5; 
        this.wood = 100; 
        this.stone = 50;
        this.food = 0;
        
        this.spawnTimer = 0;
        this.currentBuildTask = null;

        this.unitSprites = {
            male: this.createKingdomUnitSprite('male'),
            female: this.createKingdomUnitSprite('female')
        };
    }

    createKingdomUnitSprite(gender) {
        const ascii = SPECIES[this.species.id][gender];
        const palette = { ...SPECIES[this.species.id].palette };
        palette['C'] = this.color; 

        const canvas = document.createElement('canvas');
        canvas.width = 16; canvas.height = 16;
        const ctx = canvas.getContext('2d');
        
        for (let y = 0; y < 16; y++) {
            for (let x = 0; x < 16; x++) {
                const char = ascii[y][x];
                if (palette[char]) {
                    ctx.fillStyle = palette[char];
                    ctx.fillRect(x, y, 1, 1);
                }
            }
        }
        return canvas;
    }

    update(dt, units) {
        if (dt === 0) return;

        if (this.population < this.maxPopulation) {
            this.spawnTimer += (dt / 60);
            if (this.spawnTimer > 3.0) { 
                this.spawnTimer = 0;
                units.push(new Unit(this.x, this.y, this));
                this.population++;
            }
        }

        if (!this.currentBuildTask) {
            if (this.population >= this.maxPopulation && this.wood >= BUILDINGS.HOUSE.costWood) {
                this.currentBuildTask = { ...BUILDINGS.HOUSE, progress: 0 };
                this.wood -= BUILDINGS.HOUSE.costWood;
            } else if (this.food < 50 && this.wood >= BUILDINGS.FARM.costWood) {
                this.currentBuildTask = { ...BUILDINGS.FARM, progress: 0 };
                this.wood -= BUILDINGS.FARM.costWood;
            }
        }

        if (this.currentBuildTask) {
            this.currentBuildTask.progress += (dt / 60);
            
            if (this.currentBuildTask.progress >= this.currentBuildTask.time) {
                const bType = this.currentBuildTask.name;
                this.maxPopulation += this.currentBuildTask.popCap;
                
                // SMART PLACEMENT: Try 10 times to find a clear spot
                let bx = 0, by = 0, validSpot = false;
                for (let attempt = 0; attempt < 10; attempt++) {
                    bx = this.x + Math.floor(Math.random() * 10) - 5;
                    by = this.y + Math.floor(Math.random() * 10) - 5;
                    
                    // Check map bounds
                    if (bx < 0 || bx >= gameState.mapWidth || by < 0 || by >= gameState.mapHeight) continue;
                    
                    // Check terrain (no water/mountain)
                    const t = gameState.mapData[by * gameState.mapWidth + bx];
                    if (t === TERRAIN.DEEP_WATER || t === TERRAIN.SHALLOW_WATER || t === TERRAIN.MOUNTAIN) continue;

                    // Check overlap with existing buildings
                    let overlap = false;
                    for (let b of gameState.buildings) {
                        if (Math.abs(b.x - bx) < 5 && Math.abs(b.y - by) < 5) {
                            overlap = true; break;
                        }
                    }
                    if (!overlap) { validSpot = true; break; }
                }

                if (validSpot) {
                    gameState.buildings.push({
                        type: bType,
                        x: bx,
                        y: by,
                        color: this.color,
                        kingdomId: this.id
                    });
                }
                
                this.currentBuildTask = null;
            }
        }
    }
}