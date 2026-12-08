// --- Configuration & Constants ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Resize canvas to fill window
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// Terrain Types (Stored as numbers in the Uint8Array to save memory)
const TERRAIN = {
    DEEP_WATER: 0,
    SHALLOW_WATER: 1,
    SAND: 2,
    GRASS: 3,
    FOREST: 4,
    MOUNTAIN: 5,
    SNOW: 6
};

// Colors for rendering (WorldBox style palette)
const COLORS = {
    [TERRAIN.DEEP_WATER]: '#1a4266',
    [TERRAIN.SHALLOW_WATER]: '#2b6a9e',
    [TERRAIN.SAND]: '#e3d3a5',
    [TERRAIN.GRASS]: '#4a7c36',
    [TERRAIN.FOREST]: '#2b4d21',
    [TERRAIN.MOUNTAIN]: '#6e6e6e',
    [TERRAIN.SNOW]: '#ffffff'
};

// --- Game State ---
let mapWidth = 0;
let mapHeight = 0;
let mapData = null; 
let isGameRunning = false;

// Camera
const camera = {
    x: 0,
    y: 0,
    zoom: 1,
    speed: 10,
    minZoom: 0.5,
    maxZoom: 10
};

// Keyboard input
const keys = {};
window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// Mouse wheel zoom
window.addEventListener('wheel', e => {
    if (!isGameRunning) return;
    e.preventDefault();
    if (e.deltaY < 0) camera.zoom = Math.min(camera.zoom * 1.1, camera.maxZoom);
    else camera.zoom = Math.max(camera.zoom / 1.1, camera.minZoom);
}, { passive: false });


// --- World Generation ---
function generateMap(size) {
    mapWidth = size;
    mapHeight = size;
    
    // We use Uint8Array because it only uses 1 byte per tile.
    // A 1024x1024 map uses ~1MB of RAM instead of massive JS objects.
    mapData = new Uint8Array(mapWidth * mapHeight);
    const perlin = new PerlinNoise();
    
    // Scale determines how "zoomed in" the noise is
    const scale = 0.02; 

    for (let y = 0; y < mapHeight; y++) {
        for (let x = 0; x < mapWidth; x++) {
            
            // Get noise value (-1 to 1) and normalize to 0 - 1
            let noiseVal = (perlin.noise2D(x * scale, y * scale) + 1) / 2;
            
            // Add a secondary noise layer for detail
            let detailNoise = (perlin.noise2D(x * scale * 3, y * scale * 3) + 1) / 2;
            noiseVal = (noiseVal * 0.8) + (detailNoise * 0.2);

            // Map noise value to terrain types
            let terrainType = TERRAIN.DEEP_WATER;
            if (noiseVal < 0.35) terrainType = TERRAIN.DEEP_WATER;
            else if (noiseVal < 0.4) terrainType = TERRAIN.SHALLOW_WATER;
            else if (noiseVal < 0.45) terrainType = TERRAIN.SAND;
            else if (noiseVal < 0.7) terrainType = TERRAIN.GRASS;
            else if (noiseVal < 0.85) terrainType = TERRAIN.FOREST;
            else if (noiseVal < 0.95) terrainType = TERRAIN.MOUNTAIN;
            else terrainType = TERRAIN.SNOW;

            // Store in 1D array (x + y * width)
            mapData[y * mapWidth + x] = terrainType;
        }
    }

    // Center camera on map
    camera.x = -(window.innerWidth / camera.zoom) / 2 + mapWidth / 2;
    camera.y = -(window.innerHeight / camera.zoom) / 2 + mapHeight / 2;
}

// --- Rendering & Game Loop ---
function draw() {
    if (!isGameRunning) return;

    // Clear screen
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Handle Camera Movement
    let dx = 0, dy = 0;
    if (keys['w'] || keys['arrowup']) dy += camera.speed;
    if (keys['s'] || keys['arrowdown']) dy -= camera.speed;
    if (keys['a'] || keys['arrowleft']) dx += camera.speed;
    if (keys['d'] || keys['arrowright']) dx -= camera.speed;
    camera.x += dx / camera.zoom;
    camera.y += dy / camera.zoom;

    // Apply Camera Transformations
    ctx.save();
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(camera.x, camera.y);

    // View Culling: Only draw tiles currently visible on screen
    // This is how we run huge maps at 60fps
    const startX = Math.max(0, Math.floor(-camera.x));
    const startY = Math.max(0, Math.floor(-camera.y));
    const endX = Math.min(mapWidth, Math.ceil(-camera.x + canvas.width / camera.zoom));
    const endY = Math.min(mapHeight, Math.ceil(-camera.y + canvas.height / camera.zoom));

    // Render Tiles
    for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
            const terrain = mapData[y * mapWidth + x];
            ctx.fillStyle = COLORS[terrain];
            
            // Draw tile (1x1 pixel, scaled by zoom)
            ctx.fillRect(x, y, 1, 1);
        }
    }

    ctx.restore();

    requestAnimationFrame(draw);
}

// --- Start Game Function (Called by buttons) ---
function startGame(size) {
    document.getElementById('ui-overlay').style.display = 'none';
    
    // Show loading text (Map generation takes a second on large maps)
    ctx.fillStyle = 'white';
    ctx.font = '20px Arial';
    ctx.fillText('Generating World...', canvas.width / 2 - 80, canvas.height / 2);
    
    // Use setTimeout to let the browser render the "Loading" text before freezing
    setTimeout(() => {
        generateMap(size);
        isGameRunning = true;
        requestAnimationFrame(draw);
    }, 50);
}a
