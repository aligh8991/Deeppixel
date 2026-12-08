const TERRAIN = { 
    DEEP_WATER: 0, SHALLOW_WATER: 1, SAND: 2, GRASS: 3, 
    FOREST: 4, MOUNTAIN: 5, SNOW: 6 
};

const COLORS = {
    [TERRAIN.DEEP_WATER]: '#1e3a5f', [TERRAIN.SHALLOW_WATER]: '#2a528a', 
    [TERRAIN.SAND]: '#e3d5a5', [TERRAIN.GRASS]: '#4a7c36', 
    [TERRAIN.FOREST]: '#2a5c2a', [TERRAIN.MOUNTAIN]: '#6b6b6b', 
    [TERRAIN.SNOW]: '#ffffff', 'BASE': '#d32f2f'  
};

const gameState = {
    mapWidth: 0, mapHeight: 0, mapData: null,        
    offscreenCanvas: null, offscreenCtx: null,
    isRunning: false, wood: 0, 
    units: [], 
    village: null,
    baseX: 0, baseY: 0,
    activeTool: 'inspect',
    timeScale: 1, 
    
    // This prevents canvas crashes on large maps
    currentRenderScale: 4, 
    hoverX: -1, hoverY: -1, 
    
    spriteUnit: null, spriteTree: null, spriteMountain: null
};