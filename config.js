const TERRAIN = { 
    DEEP_WATER: 0, 
    SHALLOW_WATER: 1, 
    SAND: 2, 
    GRASS: 3, 
    FOREST: 4, 
    MOUNTAIN: 5, 
    SNOW: 6 
};

const COLORS = {
    [TERRAIN.DEEP_WATER]: '#1a4266', [TERRAIN.SHALLOW_WATER]: '#2b6a9e', [TERRAIN.SAND]: '#e3d3a5',
    [TERRAIN.GRASS]: '#4a7c36', [TERRAIN.FOREST]: '#2b4d21', [TERRAIN.MOUNTAIN]: '#6e6e6e', [TERRAIN.SNOW]: '#ffffff',
    'UNIT': '#f1c40f', // Made yellow so they are easier to see on mobile
    'BASE': '#e74c3c'  
};

const gameState = {
    mapWidth: 0,
    mapHeight: 0,
    mapData: null,        
    offscreenCanvas: null, 
    offscreenCtx: null,
    isRunning: false,
    wood: 0,
    units: [],
    baseX: 0,
    baseY: 0
};