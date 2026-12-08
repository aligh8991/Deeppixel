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

window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

document.querySelectorAll('.time-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        gameState.timeScale = parseFloat(btn.dataset.speed);
    });
});

window.addEventListener('wheel', e => {
    if (!gameState.isRunning) return;
    e.preventDefault();
    const zoomFactor = 1.1;
    if (e.deltaY < 0) targetCamera.zoom = Math.min(targetCamera.zoom * zoomFactor, camera.maxZoom);
    else targetCamera.zoom = Math.max(targetCamera.zoom / zoomFactor, camera.minZoom);
}, { passive: false });

// Touch Controls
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
    const worldX = Math.floor((-camera.x + (e.clientX - rect.left)) / camera.zoom);
    const worldY = Math.floor((-camera.y + (e.clientY - rect.top)) / camera.zoom);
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

// --- SPRITES & GRAPHICS ---
function createSpriteFromASCII(ascii, palette) {
    const c = document.createElement('canvas');
    c.width = 8; c.height = 8;
    const sCtx = c.getContext('2d');
    for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
            const char = ascii[y] ? ascii[y][x] : null;
            if (char && palette[char]) {
                sCtx.fillStyle = palette[char];
                sCtx.fillRect(x, y, 1, 1);
            }
        }
    }
    return c;
}

function generateSprites() {
    const unitPalette = { '1': '#f4c542', '2': '#3498db', '3': '#2c3e50' };
    const treePalette = { '1': '#1b421b', '2': '#4a3b2c', '3': '#2a5c2a' };
    const mtnPalette  = { '1': '#6b6b6b', '2': '#9e9e9e', '3': '#ffffff' };

    const unitASCII = [
        "  1111  ",
        " 111111 ",
        "  1111  ",
        "  2222  ",
        " 222222 ",
        " 2 22 2 ",
        "   22   ",
        "  3  3  "
    ];

    const treeASCII = [
        "   33   ",
        "  3331  ",
        " 133331 ",
        " 113331 ",
        "  1111  ",
        "   22   ",
        "   22   ",
        "  2222  "
    ];

    const mtnASCII = [
        "   33   ",
        "  333   ",
        " 33331  ",
        " 33311  ",
        "333111  ",
        "331111  ",
        "311111  ",
        "1111111 "
    ];

    gameState.spriteUnit = createSpriteFromASCII(unitASCII, unitPalette);
    gameState.spriteTree = createSpriteFromASCII(treeASCII, treePalette);
    gameState.spriteMountain = createSpriteFromASCII(mtnASCII, mtnPalette);
}

function drawTileOnOffscreen(x, y, terrain) {
    const scale = gameState.currentRenderScale;
    const cx = x * scale;
    const cy = y * scale;
    const octx = gameState.offscreenCtx;

    octx.fillStyle = COLORS[terrain];
    octx.fillRect(cx, cy, scale, scale);

    if (terrain === TERRAIN.FOREST) {
        octx.drawImage(gameState.spriteTree, cx, cy, scale, scale);
    } else if (terrain === TERRAIN.MOUNTAIN) {
        octx.drawImage(gameState.spriteMountain, cx, cy, scale, scale);
    } else if (terrain === TERRAIN.GRASS) {
        if (Math.random() > 0.7) {
            octx.fillStyle = '#3d6e2b';
            octx.fillRect(cx + Math.random()*scale, cy + Math.random()*scale, 2, 2);
        }
    } else if (terrain === TERRAIN.DEEP_WATER || terrain === TERRAIN.SHALLOW_WATER) {
        if (Math.random() > 0.8) {
            octx.fillStyle = '#5a9cb5';
            octx.fillRect(cx + 2, cy + 4, 4, 1);
        }
    }
}

function generateMap(size, type) {
    gameState.mapWidth = size; gameState.mapHeight = size;
    gameState.mapData = new Uint8Array(size * size);
    const perlin = new PerlinNoise();
    let noiseScale = type === 'islands' ? 0.04 : type === 'pangaea' ? 0.006 : 0.015;

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let noiseVal = (perlin.noise2D(x * noiseScale, y * noiseScale) + 1) / 2;
            let detail = (perlin.noise2D(x * noiseScale * 4, y * noiseScale * 4) + 1) / 2;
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

    // --- FIX: DYNAMIC RENDER SCALE ---
    // A 1024x1024 map at 8x scale is 8192x8192, which crashes mobile.
    // We cap the offscreen canvas at 2048x2048 max.
    let renderScale = 8;
    if (size * renderScale > 2048) {
        renderScale = Math.floor(2048 / size); 
    }
    gameState.currentRenderScale = renderScale;

    gameState.offscreenCanvas = document.createElement('canvas');
    gameState.offscreenCanvas.width = size * renderScale;
    gameState.offscreenCanvas.height = size * renderScale;
    gameState.offscreenCtx = gameState.offscreenCanvas.getContext('2d');
    gameState.offscreenCtx.imageSmoothingEnabled = false;

    generateSprites();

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
    
    const bx = gameState.baseX * renderScale;
    const by = gameState.baseY * renderScale;
    gameState.offscreenCtx.fillStyle = COLORS['BASE'];
    gameState.offscreenCtx.fillRect(bx - renderScale, by - renderScale, renderScale * 3, renderScale * 3);
    gameState.offscreenCtx.fillStyle = '#000';
    gameState.offscreenCtx.fillRect(bx - 2, by - 2, 4, 4);

    gameState.village = new Village(gameState.baseX, gameState.baseY);
    gameState.units = []; 
    for (let i = 0; i < 10; i++) {
        gameState.units.push(new Unit(gameState.baseX, gameState.baseY));
        gameState.village.population++;
    }
    document.getElementById('unit-count').innerText = `Units: ${gameState.units.length}`;

    targetCamera.x = (canvas.width / 2) - (gameState.baseX * targetCamera.zoom);
    targetCamera.y = (canvas.height / 2) - (gameState.baseY * targetCamera.zoom);
    camera.x = targetCamera.x; camera.y = targetCamera.y; camera.zoom = targetCamera.zoom;
}

let lastTime = 0;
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

function gameLoop(timestamp) {
    if (!gameState.isRunning) return;
    if (!lastTime) lastTime = timestamp;
    
    let dt = (timestamp - lastTime) / 16.666; 
    lastTime = timestamp;
    dt = Math.min(dt, 3);

    const simDt = dt * gameState.timeScale;

    let moveSpeed = 6;
    if (keys['w'] || keys['arrowup']) targetCamera.y += moveSpeed / camera.zoom;
    if (keys['s'] || keys['arrowdown']) targetCamera.y -= moveSpeed / camera.zoom;
    if (keys['a'] || keys['arrowleft']) targetCamera.x += moveSpeed / camera.zoom;
    if (keys['d'] || keys['arrowright']) targetCamera.x -= moveSpeed / camera.zoom;

    clampCamera();

    camera.x += (targetCamera.x - camera.x) * 0.2;
    camera.y += (targetCamera.y - camera.y) * 0.2;
    camera.zoom += (targetCamera.zoom - camera.zoom) * 0.15;

    if (gameState.village) gameState.village.update(simDt);
    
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
    
    ctx.imageSmoothingEnabled = false; // Keep pixel art crisp

    ctx.drawImage(gameState.offscreenCanvas, 0, 0, gameState.mapWidth, gameState.mapHeight);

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
    document.getElementById('god-toolbar').style.display = 'flex';
    
    ctx.fillStyle = 'white';
    ctx.font = '16px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('Generating World...', canvas.width / 2, canvas.height / 2);
    
    // Give the browser a moment to draw the text before the heavy generation starts
    setTimeout(() => {
        generateMap(size, type);
        gameState.isRunning = true;
        requestAnimationFrame(gameLoop);
    }, 100);
}