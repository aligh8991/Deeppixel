const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const camera = { x: 0, y: 0, zoom: 2, speed: 8, minZoom: 0.5, maxZoom: 15 };
const keys = {};

// Desktop Controls
window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
window.addEventListener('wheel', e => {
    if (!gameState.isRunning) return;
    e.preventDefault();
    if (e.deltaY < 0) camera.zoom = Math.min(camera.zoom * 1.1, camera.maxZoom);
    else camera.zoom = Math.max(camera.zoom / 1.1, camera.minZoom);
}, { passive: false });

// Mobile Controls
let touchState = { isDragging: false, lastX: 0, lastY: 0, initialPinchDistance: 0, initialZoom: 1 };
function getPinchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
}
canvas.addEventListener('touchstart', e => {
    if (!gameState.isRunning) return;
    if (e.touches.length === 1) {
        touchState.isDragging = true;
        touchState.lastX = e.touches[0].clientX;
        touchState.lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
        touchState.isDragging = false;
        touchState.initialPinchDistance = getPinchDistance(e.touches);
        touchState.initialZoom = camera.zoom;
    }
}, { passive: false });

canvas.addEventListener('touchmove', e => {
    if (!gameState.isRunning) return;
    e.preventDefault();
    if (e.touches.length === 1 && touchState.isDragging) {
        camera.x += (e.touches[0].clientX - touchState.lastX) / camera.zoom;
        camera.y += (e.touches[0].clientY - touchState.lastY) / camera.zoom;
        touchState.lastX = e.touches[0].clientX;
        touchState.lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
        const currentDistance = getPinchDistance(e.touches);
        camera.zoom = Math.max(camera.minZoom, Math.min(touchState.initialZoom * (currentDistance / touchState.initialPinchDistance), camera.maxZoom));
    }
}, { passive: false });

canvas.addEventListener('touchend', e => {
    if (e.touches.length === 0) touchState.isDragging = false;
    if (e.touches.length === 1) {
        touchState.isDragging = true;
        touchState.lastX = e.touches[0].clientX;
        touchState.lastY = e.touches[0].clientY;
    }
});

// --- MAP GENERATION ---
function generateMap(size, type) {
    gameState.mapWidth = size; gameState.mapHeight = size;
    gameState.mapData = new Uint8Array(size * size);
    const perlin = new PerlinNoise();
    
    let scale = 0.02;
    if (type === 'islands') scale = 0.04;
    if (type === 'continents') scale = 0.015;
    if (type === 'pangaea') scale = 0.006;

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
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

            gameState.mapData[y * size + x] = terrainType;
        }
    }

    // --- OFFSCREEN CANVAS OPTIMIZATION ---
    // Render the map once to an offscreen canvas
    gameState.offscreenCanvas = document.createElement('canvas');
    gameState.offscreenCanvas.width = size;
    gameState.offscreenCanvas.height = size;
    gameState.offscreenCtx = gameState.offscreenCanvas.getContext('2d');

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const terrain = gameState.mapData[y * size + x];
            gameState.offscreenCtx.fillStyle = COLORS[terrain];
            gameState.offscreenCtx.fillRect(x, y, 1, 1);
        }
    }

    // Find a spawn point for the base (center-ish grass tile)
    gameState.baseX = Math.floor(size / 2);
    gameState.baseY = Math.floor(size / 2);
    // Ensure base is on land
    while (gameState.mapData[gameState.baseY * size + gameState.baseX] < TERRAIN.SAND) {
        gameState.baseX++; gameState.baseY++;
    }
    
    // Draw Base on offscreen canvas
    gameState.offscreenCtx.fillStyle = COLORS['BASE'];
    gameState.offscreenCtx.fillRect(gameState.baseX - 1, gameState.baseY - 1, 3, 3);

    // Spawn 1000 Units
    for (let i = 0; i < 1000; i++) {
        gameState.units.push(new Unit(gameState.baseX, gameState.baseY));
    }
    document.getElementById('unit-count').innerText = `Units: ${gameState.units.length}`;

    // Center Camera
    camera.x = -(window.innerWidth / camera.zoom) / 2 + gameState.baseX;
    camera.y = -(window.innerHeight / camera.zoom) / 2 + gameState.baseY;
}

// --- GAME LOOP ---
let lastTime = 0;
let frameCount = 0;

function gameLoop(time) {
    if (!gameState.isRunning) return;

    // Calculate FPS (for debugging if needed)
    // const delta = time - lastTime; lastTime = time;

    // Camera Movement (Keyboard)
    let dx = 0, dy = 0;
    if (keys['w'] || keys['arrowup']) dy += camera.speed;
    if (keys['s'] || keys['arrowdown']) dy -= camera.speed;
    if (keys['a'] || keys['arrowleft']) dx += camera.speed;
    if (keys['d'] || keys['arrowright']) dx -= camera.speed;
    camera.x += dx / camera.zoom;
    camera.y += dy / camera.zoom;

    // Update AI
    // PERFORMANCE TIP: Do not update all 1000 units every frame. 
    // We update 100 units per frame (round-robin) to keep CPU usage low.
    const unitsPerFrame = 50; 
    for (let i = 0; i < unitsPerFrame; i++) {
        const unitIndex = (frameCount * unitsPerFrame + i) % gameState.units.length;
        gameState.units[unitIndex].update();
    }
    frameCount++;

    // --- RENDER ---
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(camera.x, camera.y);

    // 1. Draw the ENTIRE map in one GPU call (Lightning fast)
    ctx.drawImage(gameState.offscreenCanvas, 0, 0);

    // 2. Draw Units
    // View culling for units: only draw if they are on screen
    const viewStartX = -camera.x;
    const viewStartY = -camera.y;
    const viewEndX = viewStartX + canvas.width / camera.zoom;
    const viewEndY = viewStartY + canvas.height / camera.zoom;

    for (let unit of gameState.units) {
        if (unit.renderX > viewStartX && unit.renderX < viewEndX && 
            unit.renderY > viewStartY && unit.renderY < viewEndY) {
            unit.draw(ctx);
        }
    }

    ctx.restore();
    requestAnimationFrame(gameLoop);
}

function startGame(size, type) {
    document.getElementById('ui-overlay').style.display = 'none';
    document.getElementById('hud').style.display = 'block';
    
    ctx.fillStyle = 'white';
    ctx.font = '20px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('Generating World...', canvas.width / 2, canvas.height / 2);
    
    setTimeout(() => {
        generateMap(size, type);
        gameState.isRunning = true;
        requestAnimationFrame(gameLoop);
    }, 50);
}