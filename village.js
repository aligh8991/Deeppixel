class Village {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.population = 0;
        this.maxPopulation = 10; // Initial cap
        this.spawnTimer = 0;
        this.spawnInterval = 120; // Spawn a new unit every 2 seconds (at 60fps)
    }

    update() {
        // Gradual expansion: spawn units up to the current max population
        if (this.population < this.maxPopulation) {
            this.spawnTimer++;
            if (this.spawnTimer >= this.spawnInterval) {
                this.spawnTimer = 0;
                // Spawn a new unit at the village center with a small random offset
                const newUnit = new Unit(this.x, this.y);
                gameState.units.push(newUnit);
                this.population++;
                document.getElementById('unit-count').innerText = `Units: ${gameState.units.length}`;
            }
        }
    }
}