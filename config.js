const TERRAIN = { 
    DEEP_WATER: 0, SHALLOW_WATER: 1, SAND: 2, GRASS: 3, 
    FOREST: 4, MOUNTAIN: 5, SNOW: 6 
};

const COLORS = {
    [TERRAIN.DEEP_WATER]: '#2e4a76', [TERRAIN.SHALLOW_WATER]: '#3e7cb1', 
    [TERRAIN.SAND]: '#e8d8a6', [TERRAIN.GRASS]: '#5c9e48', 
    [TERRAIN.FOREST]: '#2a5c2a', [TERRAIN.MOUNTAIN]: '#6b6b6b', 
    [TERRAIN.SNOW]: '#ffffff',
    'TREE_CANOPY': '#1b421b', 'TREE_TRUNK': '#4a3b2c', 'MTN_PEAK': '#9e9e9e',
    'UNIT': '#ffca28', 'UNIT_OUTLINE': '#000000', 'BASE': '#d32f2f'  
};

const gameState = {
    mapWidth: 0, mapHeight: 0, mapData: null,        
    offscreenCanvas: null, offscreenCtx: null,
    isRunning: false, wood: 0, 
    units: [], 
    village: null,
    baseX: 0, baseY: 0,
    activeTool: 'inspect',
    timeScale: 1, // 0 = pause, 1 = normal, 10 = ultra fast
    
    // Graphics: We draw the map at 4x scale for crisp pixel art
    TILE_SCALE: 4, 

    spriteUnit: null,
    spriteTree: null
};