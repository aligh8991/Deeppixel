// --- MODELS.JS ---
// We use these classes to keep our data clean and separate from our logic.

class CultureData {
    constructor(id) {
        this.id = id;
        this.traits = []; // e.g., 'militaristic', 'peaceful'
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
        
        // Diplomacy
        this.allies = new Set();
        this.enemies = new Set();
        
        // Resources
        this.wood = 100;
        this.stone = 50;
        this.food = 100;
        
        // Territory
        this.capitalX = 0;
        this.capitalY = 0;
        this.territoryRadius = 10;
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
        
        // Needs (0 to 100)
        this.hunger = Math.random() * 20;
        this.fear = 0;
        this.loyalty = 100;
        
        // AI State
        this.currentAction = 'IDLE';
        this.targetId = null; 
    }
}