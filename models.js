class CultureData {
    constructor(id) {
        this.id = id;
        this.traits = []; 
        this.language = 'Common';
    }
}

class KingdomData {
    constructor(id, speciesId, color) {
        this.id = id;
        this.speciesId = speciesId;
        this.color = color;
        
        this.cultureId = null;
        this.leaderId = null;
        
        this.allies = new Set();
        this.enemies = new Set();
        
        this.wood = 100;
        this.stone = 50;
        this.food = 100;
        
        this.capitalX = 0;
        this.capitalY = 0;
        this.territoryRadius = 5; // Starts small
        this.population = 0;
        this.maxPopulation = 5; // Starts at 5
        
        this.currentBuildTask = null;
    }
}

class UnitData {
    constructor(id, x, y, speciesId, kingdomId, cultureId) {
        this.id = id;
        this.x = x;
        this.y = y;
        
        this.speciesId = speciesId;
        this.kingdomId = kingdomId;
        this.cultureId = cultureId;
        
        this.gender = Math.random() > 0.5 ? 'male' : 'female';
        this.age = 0;
        this.health = 100;
        this.maxHealth = 100;
        
        this.hunger = Math.random() * 20;
        this.fear = 0;
        this.loyalty = 100;
        
        this.currentAction = 'IDLE';
        this.isDead = false;
        this.thinkCooldown = 0;
    }
}