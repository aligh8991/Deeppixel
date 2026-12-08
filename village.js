class Village {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.population = 0;
        this.maxPopulation = 10; 
        this.spawnTimer = 0;
        this.spawnInterval = 2.0; // Spawn every 2 seconds
    }

    update(dt) {
        if (dt === 0) return;
        if (this.population < this.maxPopulation) {
            this.spawnTimer += (dt / 60);
            if (this.spawnTimer >= this.spawnInterval) {
                this.spawnTimer = 0;
                const newUnit = new Unit(this.x, this.y);
                gameState.units.push(newUnit);
                this.population++;
                document.getElementById('unit-count').innerText = `Units: ${gameState.units.length}`;
            }
        }
    }
}