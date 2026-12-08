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

// Time Controls Logic
document.querySelectorAll('.time-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        gameState.timeScale = parseFloat(btn.dataset.speed);
    });
});

// Mouse Wheel Zoom (Smooth)
window.addEventListener('wheel', e => {
    if (!gameState.isRunning) return;
    e.preventDefault();
    const zoomFactor = 1.1;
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

// Toolbar Logic
document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        gameState.activeTool = btn.dataset.tool;
    });
});

canvas.addEventListener('click', (e) => {
    if (!gameState.isRunning) return;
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
            gameState.units.push(new Unit(x, y));
            document.getElementById('unit-count').innerText = `Units: ${gameState.units.length}`;
            break;
    }
}

// --- GRAPHICS GENERATION ---
function generateSprites() {
    // 16x16 Detailed Unit Sprite
    const unitCanvas = document.createElement('canvas');
    unitCanvas.width = 16; unitCanvas.height = 16;
    const uCtx = unitCanvas.getContext('2d');
    uCtx.fillStyle = '#f4c542'; uCtx.fillRect(5, 2, 6, 6); // Head
    uCtx.fillStyle = '#3498db'; uCtx.fillRect(4, 8, 8, 6); // Body
    uCtx.fillStyle = '#2c3e50'; uCtx.fillRect(5, 14, 2, 2); // Left leg
    uCtx.fillRect(9, 14, 2, 2); // Right leg
    gameState.spriteUnit = unitCanvas;
}

function drawTileOnOffscreen(x, y, terrain) {
    const scale = gameState.TILE_SCALE;
    const cx = x * scale;
    const cy = y * scale;
    const ctx = gameState.offscreenCtx;

    // Base Color
    ctx.fillStyle = COLORS[terrain];
    ctx.fillRect(cx, cy, scale, scale);

    // Details
    if (terrain === TERRAIN.FOREST) {
        ctx.fillStyle = COLORS['TREE_TRUNK'];
        ctx.fillRect(cx + scale/2 - 1, cy + scale/2, 2, scale/2);
        ctx.fillStyle = COLORS['TREE_CANOPY'];
        ctx.beginPath();
        ctx.arc(cx + scale/2, cy + scale/2 - 2, scale/2, 0, Math.PI * 2);
        ctx.fill();
    } else if (terrain === TERRAIN.MOUNTAIN) {
        ctx.fillStyle = COLORS['MTN_PEAK'];
        ctx.beginPath();
        ctx.moveTo(cx, cy + scale);
        ctx.lineTo(cx + scale/2, cy);
        ctx.lineTo(cx + scale, cy + scale);
        ctx.fill();
    } else if (terrain === TERRAIN.GRASS) {
        // Add subtle dots for texture
        if (Math.random() > 0.5) {
            ctx.fillStyle = '#4a7c36';
            ctx.fillRect(cx + 2, cy + 2, 2, 2);
        }
    }
}

// --- MAP GENERATION ---
function generateMap(size, type) {
    gameState.mapWidth = size; gameState.mapHeight = size;
    gameState.mapData = new Uint8Array(size * size);
    const perlin = new PerlinNoise();
    let scale = type === 'islands' ? 0.04 : type === 'pangaea' ? 0.006 : 0.015;

    // 1. Generate Data
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let noiseVal = (perlin.noise2D(x * scale, y * scale) + 1) / 2;
            let detail = (perlin.noise2D(x * scale * 4, y * scale * 4) + 1) / 2;
            noiseVal = (noiseVal * 0.75) + (detail * 0.25);

            let t = TERRAIN.DEEP_WATER;
            if (noiseVal >= 0.85) t = TERRAIN.MOUNTAIN;
            else if (noiseVal >= 0.7) t = TERRAIN.FOREST;
            else if (noiseVal >= 0.45) t = TERRAIN.GRASS;
            else if (noiseVal >= 0.4) t = TERRAIN.SAND;
            else if (noiseVal >= 0.35) t = TERRAIN.SHALLOW_WATER;

            gameState.mapData[y * size + x] = t;
        }
    }

    // 2. Create High-Res Offscreen Canvas
    const TILE_SCALE = gameState.TILE_SCALE;
    gameState.offscreenCanvas = document.createElement('canvas');
    gameState.offscreenCanvas.width = size * TILE_SCALE;
    gameState.offscreenCanvas.height = size * TILE_SCALE;
    gameState.offscreenCtx = gameState.offscreenCanvas.getContext('2d');

    // 3. Draw Map to Offscreen
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            drawTileOnOffscreen(x, y, gameState.mapData[y * size + x]);
        }
    }

    // 4. Find Base & Draw
    gameState.baseX = Math.floor(size / 2);
    gameState.baseY = Math.floor(size / 2);
    while (gameState.mapData[gameState.baseY * size + gameState.baseX] < TERRAIN.SAND) {
        gameState.baseX++; gameState.baseY++;
    }
    
    const bx = gameState.baseX * TILE_SCALE;
    const by = gameState.baseY * TILE_SCALE;
    gameState.offscreenCtx.fillStyle = COLORS['BASE'];
    gameState.offscreenCtx.fillRect(bx - TILE_SCALE, by - TILE_SCALE, TILE_SCALE * 3, TILE_SCALE * 3);

    // 5. Initialize Game Entities
    generateSprites();
    gameState.village = new Village(gameState.baseX, gameState.baseY);
    gameState.units = []; 
    for (let i = 0; i < 10; i++) {
        gameState.units.push(new Unit(gameState.baseX, gameState.baseY));
        gameState.village.population++;
    }
    document.getElementById('unit-count').innerText = `Units: ${gameState.units.length}`;

    // 6. Center Camera
    targetCamera.x = (canvas.width / 2) - (gameState.baseX * targetCamera.zoom);
    targetCamera.y = (canvas.height / 2) - (gameState.baseY * targetCamera.zoom);
    camera.x = targetCamera.x; camera.y = targetCamera.y; camera.zoom = targetCamera.zoom;
}

// --- GAME LOOP ---
let lastTime = 0;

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

function gameLoop(timestamp) {
    if (!gameState.isRunning) return;
    if (!lastTime) lastTime = timestamp;
    
    // Delta Time (dt): Normalized to 60fps.
    // If the screen runs at 120fps, dt is 0.5. If 30fps, dt is 2.
    let dt = (timestamp - lastTime) / 16.666; 
    lastTime = timestamp;
    
    // Cap dt to prevent huge jumps if tab was inactive
    dt = Math.min(dt, 3);

    // Apply Time Scale to Simulation
    const simDt = dt * gameState.timeScale;

    // Keyboard movement
    let moveSpeed = 6;
    if (keys['w'] || keys['arrowup']) targetCamera.y += moveSpeed / camera.zoom;
    if (keys['s'] || keys['arrowdown']) targetCamera.y -= moveSpeed / camera.zoom;
    if (keys['a'] || keys['arrowleft']) targetCamera.x += moveSpeed / camera.zoom;
    if (keys['d'] || keys['arrowright']) targetCamera.x -= moveSpeed / camera.zoom;

    clampCamera();

    // Camera Lerp (Exponential for smoother feel)
    const zoomLerp = 0.15;
    const panLerp = 0.2;
    camera.x += (targetCamera.x - camera.x) * panLerp;
    camera.y += (targetCamera.y - camera.y) * panLerp;
    camera.zoom += (targetCamera.zoom - camera.zoom) * zoomLerp;

    // Update Simulation
    if (gameState.village) gameState.village.update(simDt);
    
    // Update AI (Run a batch of units per frame)
    // If time scale is high, update more units per frame so they don't lag behind
    const unitsPerFrame = Math.min(100, Math.floor(50 * gameState.timeScale));
    if (unitsPerFrame > 0) {
        for (let i = 0; i < unitsPerFrame; i++) {
            if (gameState.units.length === 0) break;
            const idx = (frameCount * unitsPerFrame + i) % gameState.units.length;
            gameState.units[idx].update(simDt);
        }
    }
    frameCount++;

    // --- RENDER ---
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(camera.x, camera.y);
    ctx.scale(camera.zoom, camera.zoom);

    // Draw Map (scaled down from the high-res offscreen canvas)
    ctx.drawImage(gameState.offscreenCanvas, 0, 0, gameState.mapWidth, gameState.mapHeight);

    // Draw Units
    const viewLeft = -camera.x / camera.zoom;
    const viewRight = viewLeft + (canvas.width / camera.zoom);
    const viewTop = -camera.y / camera.zoom;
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
    document.getElementById('time-controls').style.display = 'flex';
    document.getElementById('god-toolbar').style.display = 'flex';
    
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