const TERRAIN = { DEEP_WATER: 0, SHALLOW_WATER: 1, SAND: 2, GRASS: 3, FOREST: 4, MOUNTAIN: 5, SNOW: 6 };

const COLORS = {
    [TERRAIN.DEEP_WATER]: '#1e3a5f', [TERRAIN.SHALLOW_WATER]: '#2a528a', [TERRAIN.SAND]: '#e3d5a5',
    [TERRAIN.GRASS]: '#4a7c36', [TERRAIN.FOREST]: '#2a5c2a', [TERRAIN.MOUNTAIN]: '#6b6b6b', [TERRAIN.SNOW]: '#ffffff',
};

const SPECIES = {
    HUMAN: { id: 'HUMAN', name: 'Humans', boostBiome: TERRAIN.GRASS, boostType: 'food', baseHealth: 100, baseDamage: 10 },
    ORC: { id: 'ORC', name: 'Orcs', boostBiome: TERRAIN.SAND, boostType: 'combat', baseHealth: 150, baseDamage: 15 },
    ELF: { id: 'ELF', name: 'Elves', boostBiome: TERRAIN.FOREST, boostType: 'wood', baseHealth: 80, baseDamage: 12 },
    DWARF: { id: 'DWARF', name: 'Dwarves', boostBiome: TERRAIN.MOUNTAIN, boostType: 'stone', baseHealth: 120, baseDamage: 14 }
};

const KINGDOM_COLORS = ['#e74c3c', '#3498db', '#9b59b6', '#e67e22', '#1abc9c', '#f1c40f', '#34495e'];

const BUILDINGS = {
    HOUSE: { name: 'House', costWood: 50, costStone: 0, time: 5.0, footprint: 2, popCap: 5 },
    FARM: { name: 'Farm', costWood: 30, costStone: 0, time: 4.0, footprint: 2, foodGen: 5 },
    BARRACKS: { name: 'Barracks', costWood: 80, costStone: 40, time: 8.0, footprint: 3, popCap: 0 },
    TOWER: { name: 'Tower', costWood: 40, costStone: 60, time: 6.0, footprint: 2, popCap: 0 },
    WALL: { name: 'Wall', costWood: 10, costStone: 20, time: 2.0, footprint: 1, popCap: 0 }
};

const gameState = {
    mapWidth: 0, mapHeight: 0, mapData: null,        
    offscreenCanvas: null, offscreenCtx: null,
    isRunning: false, 
    units: [], 
    kingdoms: [],
    buildings: [], 
    selectedKingdomId: null,
    
    activeCategory: 'pan',
    activeTool: 'inspect',
    timeScale: 1, 
    currentRenderScale: 4, 
    showBorders: true,
    
    hoverX: -1, hoverY: -1, 
    
    spriteTree: null, spriteMountain: null
};