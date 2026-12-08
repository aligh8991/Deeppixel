const TERRAIN = { DEEP_WATER: 0, SHALLOW_WATER: 1, SAND: 2, GRASS: 3, FOREST: 4, MOUNTAIN: 5, SNOW: 6 };

const COLORS = {
    [TERRAIN.DEEP_WATER]: '#1e3a5f', [TERRAIN.SHALLOW_WATER]: '#2a528a', [TERRAIN.SAND]: '#e3d5a5',
    [TERRAIN.GRASS]: '#4a7c36', [TERRAIN.FOREST]: '#2a5c2a', [TERRAIN.MOUNTAIN]: '#6b6b6b', [TERRAIN.SNOW]: '#ffffff',
};

const SPECIES = {
    HUMAN: { id: 'HUMAN', name: 'Humans', baseColor: '#f4c542', boostBiome: TERRAIN.GRASS, boostType: 'food' },
    ORC: { id: 'ORC', name: 'Orcs', baseColor: '#4CAF50', boostBiome: TERRAIN.SAND, boostType: 'combat' },
    ELF: { id: 'ELF', name: 'Elves', baseColor: '#e0e0e0', boostBiome: TERRAIN.FOREST, boostType: 'wood' },
    DWARF: { id: 'DWARF', name: 'Dwarves', baseColor: '#d35400', boostBiome: TERRAIN.MOUNTAIN, boostType: 'stone' }
};

const KINGDOM_COLORS = [
    '#e74c3c', '#3498db', '#9b59b6', '#e67e22', '#1abc9c', '#f1c40f', '#34495e'
];

const gameState = {
    mapWidth: 0, mapHeight: 0, mapData: null,        
    offscreenCanvas: null, offscreenCtx: null,
    isRunning: false, 
    units: [], 
    kingdoms: [],
    selectedKingdomId: null,
    baseX: 0, baseY: 0, // Kept for compatibility, but no longer single base
    
    activeCategory: 'pan',
    activeTool: 'inspect',
    brushSize: 1,
    timeScale: 1, 
    currentRenderScale: 4, 
    showBorders: true,
    
    hoverX: -1, hoverY: -1, 
    
    spriteUnit: null, spriteTree: null, spriteMountain: null, spriteHouse: null
};