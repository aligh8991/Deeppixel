class Kingdom {
    constructor(species, color, startX, startY) {
        this.id = Math.random().toString(36).substr(2, 9);
        this.species = species;
        this.color = color;
        this.x = startX;
        this.y = startY;
        
        this.population = 0;
        this.maxPopulation = 10; 
        this.wood = 200; 
        this.stone = 100;
        this.food = 50;
        
        this.spawnTimer = 0;
        this.currentBuildTask = null;
        this.territoryRadius = 10;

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

        // Expand territory as population grows
        if (this.population > this.territoryRadius * 2) {
            this.territoryRadius += 0.5;
        }

        if (this.population < this.maxPopulation) {
            this.spawnTimer += (dt / 60);
            if (this.spawnTimer > 2.0) { 
                this.spawnTimer = 0;
                units.push(new Unit(this.x, this.y, this));
                this.population++;
            }
        }

        // AI Building Logic
        if (!this.currentBuildTask) {
            if (this.population >= this.maxPopulation && this.wood >= BUILDINGS.HOUSE.costWood) {
                this.currentBuildTask = { ...BUILDINGS.HOUSE, progress: 0 };
                this.wood -= BUILDINGS.HOUSE.costWood;
            } else if (this.wood >= BUILDINGS.TOWER.costWood && this.stone >= BUILDINGS.TOWER.costStone && Math.random() > 0.7) {
                // Randomly build towers to defend
                this.currentBuildTask = { ...BUILDINGS.TOWER, progress: 0 };
                this.wood -= BUILDINGS.TOWER.costWood;
                this.stone -= BUILDINGS.TOWER.costStone;
            }
        }

        if (this.currentBuildTask) {
            this.currentBuildTask.progress += (dt / 60);
            if (this.currentBuildTask.progress >= this.currentBuildTask.time) {
                const bType = this.currentBuildTask.name;
                this.maxPopulation += this.currentBuildTask.popCap;
                
                let bx = this.x + Math.floor(Math.random() * 10) - 5;
                let by = this.y + Math.floor(Math.random() * 10) - 5;
                
                gameState.buildings.push({
                    type: bType,
                    x: bx,
                    y: by,
                    color: this.color,
                    kingdomId: this.id
                });
                this.currentBuildTask = null;
            }
        }
    }
}