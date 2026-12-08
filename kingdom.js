class Kingdom {
    constructor(species, color, startX, startY) {
        this.id = Math.random().toString(36).substr(2, 9);
        this.species = species;
        this.color = color;
        this.x = startX;
        this.y = startY;
        
        this.population = 0;
        this.maxPopulation = 5; // Starts with 5
        this.wood = 0;
        this.stone = 0;
        this.food = 0;
        
        this.buildQueue = [];
        this.spawnTimer = 0;
    }

    update(dt, units) {
        if (dt === 0) return;

        // 1. Resource generation based on units working
        // (Simplified: units add wood directly in their update)

        // 2. Spawn new units if under cap
        if (this.population < this.maxPopulation) {
            this.spawnTimer += (dt / 60);
            if (this.spawnTimer > 2.0) { // Every 2 seconds
                this.spawnTimer = 0;
                units.push(new Unit(this.x, this.y, this));
                this.population++;
            }
        }

        // 3. Autonomous Building (Stronghold mechanics)
        if (this.population >= this.maxPopulation && this.wood >= 50) {
            // Check if we are already building
            if (!this.isBuilding) {
                this.isBuilding = true;
                this.wood -= 50; // Cost of house
                this.buildTime = 5.0; // 5 seconds to build
            }
        }

        if (this.isBuilding) {
            this.buildTime -= (dt / 60);
            if (this.buildTime <= 0) {
                this.isBuilding = false;
                this.maxPopulation += 5; // House increases pop cap
                // Visually place a house (in a real game, we'd find a valid tile nearby)
                const houseX = this.x + Math.floor(Math.random() * 4) - 2;
                const houseY = this.y + Math.floor(Math.random() * 4) - 2;
                drawBuildingOnOffscreen(houseX, houseY, this.color);
            }
        }
    }
}