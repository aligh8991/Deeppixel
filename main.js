const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// Start zoomed in more for portrait phones
const camera = { x: 0, y: 0, zoom: 3, speed: 8, minZoom: 1, maxZoom: 15 };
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
        const touchX = e.touches[0].clientX;
        const touchY = e.touches[0].clientY;
        camera.x += (touchX - touchState.lastX) / camera.zoom;
        camera.y += (touchY - touchState.lastY) / camera.zoom;
        touchState.lastX = touchX;
        touchState.lastY = touchY;
    } else if (e.touches.length === 2) {
        const currentDistance = getPinchDistance(e.touches);
        const zoomFactor = currentDistance / touchState.initialPinchDistance;
        camera.zoom = Math.max(camera.minZoom, Math.min(touchState.initialZoom * zoomFactor, camera.maxZoom));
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

    // Offscreen Canvas (The Map Image)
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

    // Find Base
    gameState.baseX = Math.floor(size / 2);
    gameState.baseY = Math.floor(size / 2);
    while (gameState.mapData[gameState.baseY * size + gameState.baseX] < TERRAIN.SAND) {
        gameState.baseX++; gameState.baseY++;
    }
    
    gameState.offscreenCtx.fillStyle = COLORS['BASE'];
    gameState.offscreenCtx.fillRect(gameState.baseX - 1, gameState.baseY - 1, 3, 3);

    // Spawn Units
    gameState.units = []; 
    for (let i = 0; i < 1000; i++) {
        gameState.units.push(new Unit(gameState.baseX, gameState.baseY));
    }
    document.getElementById('unit-count').innerText = `Units: ${gameState.units.length}`;

    // Center Camera
    camera.x = (canvas.width / 2) - (gameState.baseX * camera.zoom);
    camera.y = (canvas.height / 2) - (gameState.baseY * camera.zoom);
}

// --- GAME LOOP ---
let frameCount = 0;

function clampCamera() {
    // Calculate the total width/height of the map in screen pixels at current zoom
    const mapPixelWidth = gameState.mapWidth * camera.zoom;
    const mapPixelHeight = gameState.mapHeight * camera.zoom;

    // If the map is larger than the screen, clamp camera so we don't see outside it
    if (mapPixelWidth > canvas.width) {
        if (camera.x > 0) camera.x = 0; // Left edge
        if (camera.x < canvas.width - mapPixelWidth) camera.x = canvas.width - mapPixelWidth; // Right edge
    } else {
        // If map is smaller than screen, center it horizontally
        camera.x = (canvas.width - mapPixelWidth) / 2;
    }

    if (mapPixelHeight > canvas.height) {
        if (camera.y > 0) camera.y = 0; // Top edge
        if (camera.y < canvas.height - mapPixelHeight) camera.y = canvas.height - mapPixelHeight; // Bottom edge
    } else {
        // If map is smaller than screen, center it vertically
        camera.y = (canvas.height - mapPixelHeight) / 2;
    }
}

function gameLoop() {
    if (!gameState.isRunning) return;

    // Camera Keyboard Movement
    let dx = 0, dy = 0;
    if (keys['w'] || keys['arrowup']) dy += camera.speed;
    if (keys['s'] || keys['arrowdown']) dy -= camera.speed;
    if (keys['a'] || keys['arrowleft']) dx += camera.speed;
    if (keys['d'] || keys['arrowright']) dx -= camera.speed;
    camera.x += dx / camera.zoom;
    camera.y += dy / camera.zoom;

    // Clamp Camera to prevent black void
    clampCamera();

    // Update AI (50 units per frame)
    for (let i = 0; i < 50; i++) {
        if (gameState.units.length === 0) break;
        const unitIndex = (frameCount * 50 + i) % gameState.units.length;
        gameState.units[unitIndex].update();
    }
    frameCount++;

    // --- RENDER ---
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(camera.x, camera.y);
    ctx.scale(camera.zoom, camera.zoom);

    // 1. Draw Map (1 single GPU call)
    ctx.drawImage(gameState.offscreenCanvas, 0, 0);

    // 2. Draw Units
    // Calculate what part of the world is currently on the screen
    const viewLeft = -camera.x / camera.zoom;
    const viewTop = -camera.y / camera.zoom;
    const viewRight = viewLeft + (canvas.width / camera.zoom);
    const viewBottom = viewTop + (canvas.height / camera.zoom);

    for (let unit of gameState.units) {
        if (unit.renderX >= viewLeft && unit.renderX <= viewRight && 
            unit.renderY >= viewTop && unit.renderY <= viewBottom) {
            unit.draw(ctx);
        }
    }

    ctx.restore();
    requestAnimationFrame(gameLoop);
}

function startGame(size, type) {
    document.getElementById('ui-overlay').style.display = 'none';
    document.getElementById('hud').style.display = 'flex';
    
    ctx.fillStyle = 'white';
    ctx.font = '16px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('Generating World...', canvas.width / 2, canvas.height / 2);
    
    setTimeout(() => {
        generateMap(size, type);
        gameState.isRunning = true;
        requestAnimationFrame(gameLoop);
    }, 50);
}