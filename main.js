const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const targetCamera = { x: 0, y: 0, zoom: 3 };
const camera = { x: 0, y: 0, zoom: 3, minZoom: 1, maxZoom: 12 };
const keys = {};

// --- Input Handling ---
window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// Mouse Wheel Zoom
window.addEventListener('wheel', e => {
    if (!gameState.isRunning) return;
    e.preventDefault();
    const zoomFactor = 1.15;
    if (e.deltaY < 0) targetCamera.zoom = Math.min(targetCamera.zoom * zoomFactor, camera.maxZoom);
    else targetCamera.zoom = Math.max(targetCamera.zoom / zoomFactor, camera.minZoom);
}, { passive: false });

// Mobile Touch Controls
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
        touchState.initialZoom = targetCamera.zoom;
    }
}, { passive: false });

canvas.addEventListener('touchmove', e => {
    if (!gameState.isRunning) return;
    e.preventDefault();
    if (e.touches.length === 1 && touchState.isDragging) {
        const touchX = e.touches[0].clientX;
        const touchY = e.touches[0].clientY;
        targetCamera.x += (touchX - touchState.lastX) / camera.zoom;
        targetCamera.y += (touchY - touchState.lastY) / camera.zoom;
        touchState.lastX = touchX;
        touchState.lastY = touchY;
    } else if (e.touches.length === 2) {
        const currentDistance = getPinchDistance(e.touches);
        const zoomFactor = currentDistance / touchState.initialPinchDistance;
        targetCamera.zoom = Math.max(camera.minZoom, Math.min(touchState.initialZoom * zoomFactor, camera.maxZoom));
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

// --- God Mode Toolbar Logic ---
document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        // Remove active class from all buttons
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        // Add active class to clicked button
        btn.classList.add('active');
        gameState.activeTool = btn.dataset.tool;
    });
});

// God Mode: Click/Tap on Canvas to apply tool
canvas.addEventListener('click', (e) => {
    if (!gameState.isRunning) return;
    
    // Convert screen coordinates to world coordinates
    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    
    const worldX = Math.floor((-camera.x + screenX) / camera.zoom);
    const worldY = Math.floor((-camera.y + screenY) / camera.zoom);

    applyTool(worldX, worldY);
});

function applyTool(x, y) {
    if (x < 0 || x >= gameState.mapWidth || y < 0 || y >= gameState.mapHeight) return;

    const idx = y * gameState.mapWidth + x;
    const currentTerrain = gameState.mapData[idx];

    switch (gameState.activeTool) {
        case 'terraform_grass':
            gameState.mapData[idx] = TERRAIN.GRASS;
            drawTileOnOffscreen(x, y, TERRAIN.GRASS);
            break;
        case 'terraform_water':
            gameState.mapData[idx] = TERRAIN.SHALLOW_WATER;
            drawTileOnOffscreen(x, y, TERRAIN.SHALLOW_WATER);
            break;
        case 'spawn_tree':
            if (currentTerrain === TERRAIN.GRASS || currentTerrain === TERRAIN.SAND) {
                gameState.mapData[idx] = TERRAIN.FOREST;
                drawTileOnOffscreen(x, y, TERRAIN.FOREST);
            }
            break;
        case 'spawn_unit':
            const newUnit = new Unit(x, y);
            gameState.units.push(newUnit);
            document.getElementById('unit-count').innerText = `Units: ${gameState.units.length}`;
            break;
        case 'inspect':
            // Placeholder for inspect tool
            break;
    }
}

// --- PROCEDURAL SPRITE GENERATION ---
function generateSprites() {
    // 1. Generate Unit Sprite (8x8 pixel art style)
    const unitCanvas = document.createElement('canvas');
    unitCanvas.width = 8; unitCanvas.height = 8;
    const uCtx = unitCanvas.getContext('2d');
    // Head
    uCtx.fillStyle = '#f4c542'; // Skin tone
    uCtx.fillRect(2, 1, 4, 3); 
    // Body
    uCtx.fillStyle = '#3498db'; // Blue shirt
    uCtx.fillRect(2, 4, 4, 3);
    // Legs
    uCtx.fillStyle = '#2c3e50'; // Dark pants
    uCtx.fillRect(2, 7, 1, 1);
    uCtx.fillRect(5, 7, 1, 1);
    gameState.spriteUnit = unitCanvas;

    // 2. Generate Tree Sprite (8x8 pixel art style)
    const treeCanvas = document.createElement('canvas');
    treeCanvas.width = 8; treeCanvas.height = 8;
    const tCtx = treeCanvas.getContext('2d');
    // Trunk
    tCtx.fillStyle = '#4a3b2c';
    tCtx.fillRect(3, 5, 2, 3);
    // Canopy
    tCtx.fillStyle = '#1b421b';
    tCtx.beginPath();
    tCtx.arc(4, 3, 3, 0, Math.PI * 2);
    tCtx.fill();
    gameState.spriteTree = treeCanvas;
}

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
            let detailNoise = (perlin.noise2D(x * scale * 4, y * scale * 4) + 1) / 2;
            noiseVal = (noiseVal * 0.75) + (detailNoise * 0.25);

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

    // Offscreen Canvas
    gameState.offscreenCanvas = document.createElement('canvas');
    gameState.offscreenCanvas.width = size;
    gameState.offscreenCanvas.height = size;
    gameState.offscreenCtx = gameState.offscreenCanvas.getContext('2d');

    // Render initial map
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            drawTileOnOffscreen(x, y, gameState.mapData[y * size + x]);
        }
    }

    // Find Base
    gameState.baseX = Math.floor(size / 2);
    gameState.baseY = Math.floor(size / 2);
    while (gameState.mapData[gameState.baseY * size + gameState.baseX] < TERRAIN.SAND) {
        gameState.baseX++; gameState.baseY++;
    }
    
    // Draw Base Structure
    gameState.offscreenCtx.fillStyle = COLORS['BASE'];
    gameState.offscreenCtx.fillRect(gameState.baseX - 1, gameState.baseY - 1, 3, 3);

    // Initialize Village
    gameState.village = new Village(gameState.baseX, gameState.baseY);
    gameState.units = []; 
    
    // Spawn the initial 10 units
    for (let i = 0; i < 10; i++) {
        gameState.units.push(new Unit(gameState.baseX, gameState.baseY));
        gameState.village.population++;
    }
    document.getElementById('unit-count').innerText = `Units: ${gameState.units.length}`;

    // Generate Sprites
    generateSprites();

    // Center Camera
    targetCamera.x = (canvas.width / 2) - (gameState.baseX * targetCamera.zoom);
    targetCamera.y = (canvas.height / 2) - (gameState.baseY * targetCamera.zoom);
    camera.x = targetCamera.x; camera.y = targetCamera.y; camera.zoom = targetCamera.zoom;
}

// Helper to draw a single tile on the offscreen canvas (used for terrain editing)
function drawTileOnOffscreen(x, y, terrain) {
    gameState.offscreenCtx.fillStyle = COLORS[terrain];
    gameState.offscreenCtx.fillRect(x, y, 1, 1);

    if (terrain === TERRAIN.FOREST) {
        if (gameState.spriteTree) {
            // Draw the tree sprite, centered on the tile
            gameState.offscreenCtx.drawImage(gameState.spriteTree, x - 0.5, y - 0.5, 2, 2);
        } else {
            gameState.offscreenCtx.fillStyle = COLORS['TREE_CANOPY'];
            gameState.offscreenCtx.fillRect(x + 0.2, y + 0.2, 0.6, 0.6);
        }
    } else if (terrain === TERRAIN.MOUNTAIN) {
        gameState.offscreenCtx.fillStyle = COLORS['MTN_PEAK'];
        gameState.offscreenCtx.fillRect(x + 0.3, y + 0.3, 0.4, 0.4);
    }
}

// --- GAME LOOP ---
let frameCount = 0;

function clampCamera() {
    const mapPixelWidth = gameState.mapWidth * camera.zoom;
    const mapPixelHeight = gameState.mapHeight * camera.zoom;

    if (mapPixelWidth > canvas.width) {
        if (targetCamera.x > 0) targetCamera.x = 0;
        if (targetCamera.x < canvas.width - mapPixelWidth) targetCamera.x = canvas.width - mapPixelWidth;
    } else {
        targetCamera.x = (canvas.width - mapPixelWidth) / 2;
    }

    if (mapPixelHeight > canvas.height) {
        if (targetCamera.y > 0) targetCamera.y = 0;
        if (targetCamera.y < canvas.height - mapPixelHeight) targetCamera.y = canvas.height - mapPixelHeight;
    } else {
        targetCamera.y = (canvas.height - mapPixelHeight) / 2;
    }
}

function gameLoop() {
    if (!gameState.isRunning) return;

    // Keyboard movement
    let moveSpeed = 6;
    if (keys['w'] || keys['arrowup']) targetCamera.y += moveSpeed / camera.zoom;
    if (keys['s'] || keys['arrowdown']) targetCamera.y -= moveSpeed / camera.zoom;
    if (keys['a'] || keys['arrowleft']) targetCamera.x += moveSpeed / camera.zoom;
    if (keys['d'] || keys['arrowright']) targetCamera.x -= moveSpeed / camera.zoom;

    clampCamera();

    // Lerp Camera
    camera.x += (targetCamera.x - camera.x) * 0.15;
    camera.y += (targetCamera.y - camera.y) * 0.15;
    camera.zoom += (targetCamera.zoom - camera.zoom) * 0.15;

    // Update Village
    if (gameState.village) {
        gameState.village.update();
    }

    // Update AI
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

    // 1. Draw Map
    ctx.drawImage(gameState.offscreenCanvas, 0, 0);

    // 2. Draw Units
    const viewLeft = -camera.x / camera.zoom;
    const viewTop = -camera.y / camera.zoom;
    const viewRight = viewLeft + (canvas.width / camera.zoom);
    const viewBottom = viewTop + (canvas.height / camera.zoom);

    for (let unit of gameState.units) {
        if (unit.renderX >= viewLeft - 2 && unit.renderX <= viewRight + 2 && 
            unit.renderY >= viewTop - 2 && unit.renderY <= viewBottom + 2) {
            unit.draw(ctx);
        }
    }

    ctx.restore();
    requestAnimationFrame(gameLoop);
}

function startGame(size, type) {
    document.getElementById('ui-overlay').style.display = 'none';
    document.getElementById('hud').style.display = 'flex';
    document.getElementById('god-toolbar').style.display = 'flex';
    
    // Set default active tool
    document.querySelector('[data-tool="inspect"]').classList.add('active');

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