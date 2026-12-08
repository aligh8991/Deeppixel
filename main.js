const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const TERRAIN = { DEEP_WATER: 0, SHALLOW_WATER: 1, SAND: 2, GRASS: 3, FOREST: 4, MOUNTAIN: 5, SNOW: 6 };
const COLORS = {
    [TERRAIN.DEEP_WATER]: '#1a4266', [TERRAIN.SHALLOW_WATER]: '#2b6a9e', [TERRAIN.SAND]: '#e3d3a5',
    [TERRAIN.GRASS]: '#4a7c36', [TERRAIN.FOREST]: '#2b4d21', [TERRAIN.MOUNTAIN]: '#6e6e6e', [TERRAIN.SNOW]: '#ffffff'
};

let mapWidth = 0, mapHeight = 0, mapData = null, isGameRunning = false;
const camera = { x: 0, y: 0, zoom: 2, speed: 8, minZoom: 0.5, maxZoom: 15 }; // Start zoomed in a bit
const keys = {};

// Desktop Controls
window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
window.addEventListener('wheel', e => {
    if (!isGameRunning) return;
    e.preventDefault();
    if (e.deltaY < 0) camera.zoom = Math.min(camera.zoom * 1.1, camera.maxZoom);
    else camera.zoom = Math.max(camera.zoom / 1.1, camera.minZoom);
}, { passive: false });

// Mobile Touch Controls (Panning & Pinching)
let touchState = {
    isDragging: false,
    lastX: 0,
    lastY: 0,
    initialPinchDistance: 0,
    initialZoom: 1
};

function getPinchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
}

canvas.addEventListener('touchstart', e => {
    if (!isGameRunning) return;
    if (e.touches.length === 1) {
        touchState.isDragging = true;
        touchState.lastX = e.touches[0].clientX;
        touchState.lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
        touchState.isDragging = false; // Stop dragging if pinching
        touchState.initialPinchDistance = getPinchDistance(e.touches);
        touchState.initialZoom = camera.zoom;
    }
}, { passive: false });

canvas.addEventListener('touchmove', e => {
    if (!isGameRunning) return;
    e.preventDefault(); // Stop browser from scrolling

    if (e.touches.length === 1 && touchState.isDragging) {
        // Panning
        const touchX = e.touches[0].clientX;
        const touchY = e.touches[0].clientY;
        camera.x += (touchX - touchState.lastX) / camera.zoom;
        camera.y += (touchY - touchState.lastY) / camera.zoom;
        touchState.lastX = touchX;
        touchState.lastY = touchY;
    } else if (e.touches.length === 2) {
        // Pinch to Zoom
        const currentDistance = getPinchDistance(e.touches);
        const zoomFactor = currentDistance / touchState.initialPinchDistance;
        camera.zoom = Math.max(camera.minZoom, Math.min(camera.initialZoom * zoomFactor, camera.maxZoom));
    }
}, { passive: false });

canvas.addEventListener('touchend', e => {
    if (e.touches.length === 0) touchState.isDragging = false;
    if (e.touches.length === 1) {
        // Reset drag anchor if one finger lifts during pinch
        touchState.isDragging = true;
        touchState.lastX = e.touches[0].clientX;
        touchState.lastY = e.touches[0].clientY;
    }
});


function generateMap(size, type) {
    mapWidth = size; mapHeight = size;
    mapData = new Uint8Array(mapWidth * mapHeight);
    const perlin = new PerlinNoise();
    
    // Adjust map generation based on type
    let scale = 0.02;
    if (type === 'islands') scale = 0.04;       // High frequency (small islands)
    if (type === 'continents') scale = 0.015;   // Medium frequency
    if (type === 'pangaea') scale = 0.006;      // Low frequency (massive landmasses)

    for (let y = 0; y < mapHeight; y++) {
        for (let x = 0; x < mapWidth; x++) {
            let noiseVal = (perlin.noise2D(x * scale, y * scale) + 1) / 2;
            let detailNoise = (perlin.noise2D(x * scale * 3, y * scale * 3) + 1) / 2;
            noiseVal = (noiseVal * 0.8) + (detailNoise * 0.2);

            let terrainType = TERRAIN.DEEP_WATER;
            if (noiseVal < 0.35) terrainType = TERRAIN.DEEP_WATER;
            else if (noiseVal < 0.4) terrainType = TERRAIN.SHALLOW_WATER;
            else if (noiseVal < 0.45) terrainType = TERRAIN.SAND;
            else if (noiseVal < 0.7) terrainType = TERRAIN.GRASS;
            else if (noiseVal < 0.85) terrainType = TERRAIN.FOREST;
            else if (noiseVal < 0.95) terrainType = TERRAIN.MOUNTAIN;
            else terrainType = TERRAIN.SNOW;

            mapData[y * mapWidth + x] = terrainType;
        }
    }
    camera.x = -(window.innerWidth / camera.zoom) / 2 + mapWidth / 2;
    camera.y = -(window.innerHeight / camera.zoom) / 2 + mapHeight / 2;
}

function draw() {
    if (!isGameRunning) return;
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    let dx = 0, dy = 0;
    if (keys['w'] || keys['arrowup']) dy += camera.speed;
    if (keys['s'] || keys['arrowdown']) dy -= camera.speed;
    if (keys['a'] || keys['arrowleft']) dx += camera.speed;
    if (keys['d'] || keys['arrowright']) dx -= camera.speed;
    camera.x += dx / camera.zoom;
    camera.y += dy / camera.zoom;

    ctx.save();
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(camera.x, camera.y);

    const startX = Math.max(0, Math.floor(-camera.x));
    const startY = Math.max(0, Math.floor(-camera.y));
    const endX = Math.min(mapWidth, Math.ceil(-camera.x + canvas.width / camera.zoom));
    const endY = Math.min(mapHeight, Math.ceil(-camera.y + canvas.height / camera.zoom));

    for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
            const terrain = mapData[y * mapWidth + x];
            ctx.fillStyle = COLORS[terrain];
            ctx.fillRect(x, y, 1, 1);
        }
    }
    ctx.restore();
    requestAnimationFrame(draw);
}

function startGame(size, type) {
    document.getElementById('ui-overlay').style.display = 'none';
    ctx.fillStyle = 'white';
    ctx.font = '20px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('Generating World...', canvas.width / 2, canvas.height / 2);
    
    setTimeout(() => {
        generateMap(size, type);
        isGameRunning = true;
        requestAnimationFrame(draw);
    }, 50);
}