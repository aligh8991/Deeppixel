class Kingdom {
    constructor(species, color, startX, startY) {
        this.id = Math.random().toString(36).substr(2, 9);
        this.species = species;
        this.color = color;
        this.x = startX;
        this.y = startY;
        
        this.population = 0;
        this.maxPopulation = 5; 
        this.wood = 0;
        this.stone = 0;
        this.food = 0;
        
        this.spawnTimer = 0;
        this.isBuilding = false;

        // Generate the specific unit sprite for this kingdom (tinted with kingdom color)
        this.unitSprite = this.createKingdomUnitSprite();
    }

    createKingdomUnitSprite() {
        // Get the base ASCII template for this species
        const ascii = this.species.ascii;
        const palette = { ...this.species.palette }; // Copy base palette
        
        // Replace the 'C' (Cloth) color with the Kingdom's color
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
            if (this.spawnTimer > 2.0) { 
                this.spawnTimer = 0;
                units.push(new Unit(this.x, this.y, this));
                this.population++;
            }
        }

        if (this.population >= this.maxPopulation && this.wood >= 50) {
            if (!this.isBuilding) {
                this.isBuilding = true;
                this.wood -= 50; 
                this.buildTime = 5.0; 
            }
        }

        if (this.isBuilding) {
            this.buildTime -= (dt / 60);
            if (this.buildTime <= 0) {
                this.isBuilding = false;
                this.maxPopulation += 5; 
                const houseX = this.x + Math.floor(Math.random() * 6) - 3;
                const houseY = this.y + Math.floor(Math.random() * 6) - 3;
                drawBuildingOnOffscreen(houseX, houseY, this.color);
            }
        }
    }
}