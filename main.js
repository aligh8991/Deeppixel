const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// --- CAMERA & ZOOM FIXES ---
const targetCamera = { x: 0, y: 0, zoom: 3 };
const camera = { x: 0, y: 0, zoom: 3, minZoom: 1, maxZoom: 12 };

// Delta Time Loop
let lastTime = 0;
function gameLoop(timestamp) {
    if (!gameState.isRunning) return;
    if (!lastTime) lastTime = timestamp;
    let dt = (timestamp - lastTime) / 16.666; 
    lastTime = timestamp;
    dt = Math.min(dt, 3);
    const simDt = dt * gameState.timeScale;

    updateSimulation(simDt);
    render();

    requestAnimationFrame(gameLoop);
}

// --- UI LOGIC ---
const categories = {
    pan: [
        { id: 'inspect', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>' }
    ],
    terrain: [
        { id: 'grass', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>' },
        { id: 'water', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>' },
        { id: 'mountain', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3l4 8 5-5 5 15H2L8 3z"></path></svg>' }
    ],
    nature: [
        { id: 'tree', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22v-7"/><path d="M12 2L4 12h5v5h6v-5h5L12 2z"/></svg>' }
    ],
    factions: [
        { id: 'spawn_human', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>', label: 'Human' },
        { id: 'spawn_orc', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>', label: 'Orc' },
        { id: 'spawn_elf', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>', label: 'Elf' },
        { id: 'spawn_dwarf', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>', label: 'Dwarf' }
    ],
    disasters: [
        { id: 'meteor', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2c0 0-4 5-4 9a4 4 0 0 0 8 0c0-4-4-9-4-9z"></path></svg>' }
    ]
};

document.querySelectorAll('#main-toolbar .tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#main-toolbar .tool-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const cat = btn.dataset.category;
        gameState.activeCategory = cat;
        
        const subMenu = document.getElementById('sub-menu');
        subMenu.innerHTML = '';
        
        if (categories[cat]) {
            categories[cat].forEach(tool => {
                const b = document.createElement('button');
                b.className = 'sub-btn';
                b.innerHTML = tool.icon;
                if (tool.label) b.title = tool.label;
                b.onclick = () => {
                    document.querySelectorAll('.sub-btn').forEach(sb => sb.classList.remove('active'));
                    b.classList.add('active');
                    gameState.activeTool = tool.id;
                };
                subMenu.appendChild(b);
            });
            // Default select first tool
            if(subMenu.firstChild) subMenu.firstChild.classList.add('active');
            gameState.activeTool = categories[cat][0].id;
            subMenu.classList.add('show');
        } else {
            subMenu.classList.remove('show');
            gameState.activeTool = 'inspect';
        }
    });
});

// Time buttons
document.querySelectorAll('.time-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        gameState.timeScale = parseFloat(btn.dataset.speed);
    });
});

// Toggle Borders
document.getElementById('toggle-borders').addEventListener('click', (e) => {
    gameState.showBorders = !gameState.showBorders;
    e.currentTarget.classList.toggle('active', gameState.showBorders);
});

// --- INPUT HANDLING ---
const keys = {};
window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// Zoom fix: Target cursor/pinch point
let touchState = { isDragging: false, lastX: 0, lastY: 0, initialPinchDistance: 0, initialZoom: 1, pinchCenter: {x:0, y:0} };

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
        
        // Calculate center of pinch
        const rect = canvas.getBoundingClientRect();
        touchState.pinchCenter = {
            x: (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left,
            y: (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top
        };
    }
}, { passive: false });

canvas.addEventListener('touchmove', e => {
    if (!gameState.isRunning) return;
    e.preventDefault();
    
    if (e.touches.length === 1 && touchState.isDragging) {
        const touchX = e.touches[0].clientX;
        const touchY = e.touches[0].clientY;
        
        // 3x Faster Panning
        const panSpeedMultiplier = 3.0;
        targetCamera.x += ((touchX - touchState.lastX) / camera.zoom) * panSpeedMultiplier;
        targetCamera.y += ((touchY - touchState.lastY) / camera.zoom) * panSpeedMultiplier;
        
        touchState.lastX = touchX;
        touchState.lastY = touchY;
    } else if (e.touches.length === 2) {
        const currentDistance = getPinchDistance(e.touches);
        const zoomFactor = currentDistance / touchState.initialPinchDistance;
        const newZoom = Math.max(camera.minZoom, Math.min(touchState.initialZoom * zoomFactor, camera.maxZoom));
        
        // Zoom towards pinch center
        const worldX = (touchState.pinchCenter.x - camera.x) / camera.zoom;
        const worldY = (touchState.pinchCenter.y - camera.y) / camera.zoom;
        
        targetCamera.zoom = newZoom;
        targetCamera.x = touchState.pinchCenter.x - worldX * newZoom;
        targetCamera.y = touchState.pinchCenter.y - worldY * newZoom;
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

// Desktop Mouse
canvas.addEventListener('mousedown', (e) => {
    if (gameState.activeTool === 'inspect' || gameState.activeCategory === 'pan') {
        touchState.isDragging = true;
        touchState.lastX = e.clientX;
        touchState.lastY = e.clientY;
    } else {
        applyTool(e);
    }
});

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    gameState.hoverX = Math.floor((-camera.x + (e.clientX - rect.left)) / camera.zoom);
    gameState.hoverY = Math.floor((-camera.y + (e.clientY - rect.top)) / camera.zoom);

    if (touchState.isDragging) {
        const panSpeedMultiplier = 3.0;
        targetCamera.x += ((e.clientX - touchState.lastX) / camera.zoom) * panSpeedMultiplier;
        targetCamera.y += ((e.clientY - touchState.lastY) / camera.zoom) * panSpeedMultiplier;
        touchState.lastX = e.clientX;
        touchState.lastY = e.clientY;
    }
});
canvas.addEventListener('mouseup', () => touchState.isDragging = false);

window.addEventListener('wheel', e => {
    if (!gameState.isRunning) return;
    e.preventDefault();
    
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const worldX = (mouseX - camera.x) / camera.zoom;
    const worldY = (mouseY - camera.y) / camera.zoom;
    
    const zoomFactor = 1.1;
    let newZoom = targetCamera.zoom;
    if (e.deltaY < 0) newZoom = Math.min(targetCamera.zoom * zoomFactor, camera.maxZoom);
    else newZoom = Math.max(targetCamera.zoom / zoomFactor, camera.minZoom);
    
    targetCamera.zoom = newZoom;
    targetCamera.x = mouseX - worldX * newZoom;
    targetCamera.y = mouseY - worldY * newZoom;
}, { passive: false });


function applyTool(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);
    
    const worldX = Math.floor((-camera.x + (clientX - rect.left)) / camera.zoom);
    const worldY = Math.floor((-camera.y + (clientY - rect.top)) / camera.zoom);
    
    if (worldX < 0 || worldX >= gameState.mapWidth || worldY < 0 || worldY >= gameState.mapHeight) return;
    
    const idx = worldY * gameState.mapWidth + worldX;
    
    if (gameState.activeTool === 'inspect') {
        // Find kingdom at this location
        let clickedKingdom = null;
        for (let k of gameState.kingdoms) {
            if (Math.abs(k.x - worldX) < 5 && Math.abs(k.y - worldY) < 5) {
                clickedKingdom = k;
                break;
            }
        }
        if (clickedKingdom) {
            gameState.selectedKingdomId = clickedKingdom.id;
            updateKingdomUI(clickedKingdom);
            document.getElementById('kingdom-panel').style.display = 'block';
        } else {
            gameState.selectedKingdomId = null;
            document.getElementById('kingdom-panel').style.display = 'none';
        }
        return;
    }

    // Terrain tools
    if (gameState.activeTool === 'grass') {
        gameState.mapData[idx] = TERRAIN.GRASS;
        drawTileOnOffscreen(worldX, worldY, TERRAIN.GRASS);
    } else if (gameState.activeTool === 'water') {
        gameState.mapData[idx] = TERRAIN.SHALLOW_WATER;
        drawTileOnOffscreen(worldX, worldY, TERRAIN.SHALLOW_WATER);
    } else if (gameState.activeTool === 'mountain') {
        gameState.mapData[idx] = TERRAIN.MOUNTAIN;
        drawTileOnOffscreen(worldX, worldY, TERRAIN.MOUNTAIN);
    } else if (gameState.activeTool === 'tree') {
        if (gameState.mapData[idx] === TERRAIN.GRASS) {
            gameState.mapData[idx] = TERRAIN.FOREST;
            drawTileOnOffscreen(worldX, worldY, TERRAIN.FOREST);
        }
    }
    
    // Spawn Kingdom
    if (gameState.activeTool.startsWith('spawn_')) {
        const speciesKey = gameState.activeTool.replace('spawn_', '').toUpperCase();
        if (SPECIES[speciesKey]) {
            spawnKingdom(speciesKey, worldX, worldY);
        }
    }
}

function updateKingdomUI(kingdom) {
    document.getElementById('kp-name').innerText = `${kingdom.species.name} Kingdom`;
    document.getElementById('kp-name').style.color = kingdom.color;
    document.getElementById('kp-pop').innerText = `Population: ${kingdom.population}/${kingdom.maxPopulation}`;
    document.getElementById('kp-res').innerText = `🪵 ${kingdom.wood} | 🪨 ${kingdom.stone}`;
}

function spawnKingdom(speciesKey, x, y) {
    const species = SPECIES[speciesKey];
    const color = KINGDOM_COLORS[Math.floor(Math.random() * KINGDOM_COLORS.length)];
    const newKingdom = new Kingdom(species, color, x, y);
    gameState.kingdoms.push(newKingdom);
    
    // Spawn 5 starting units
    for (let i = 0; i < 5; i++) {
        gameState.units.push(new Unit(x, y, newKingdom));
        newKingdom.population++;
    }
    
    // Draw Town Center (Base)
    drawBuildingOnOffscreen(x, y, color);
}

function updateSimulation(dt) {
    // Camera
    let moveSpeed = 15; // Faster keyboard movement
    if (keys['w'] || keys['arrowup']) targetCamera.y += moveSpeed / camera.zoom;
    if (keys['s'] || keys['arrowdown']) targetCamera.y -= moveSpeed / camera.zoom;
    if (keys['a'] || keys['arrowleft']) targetCamera.x += moveSpeed / camera.zoom;
    if (keys['d'] || keys['arrowright']) targetCamera.x -= moveSpeed / camera.zoom;

    // Clamp Camera
    const mapPixelWidth = gameState.mapWidth * camera.zoom;
    const mapPixelHeight = gameState.mapHeight * camera.zoom;
    if (mapPixelWidth > canvas.width) {
        if (targetCamera.x > 0) targetCamera.x = 0;
        if (targetCamera.x < canvas.width - mapPixelWidth) targetCamera.x = canvas.width - mapPixelWidth;
    } else { targetCamera.x = (canvas.width - mapPixelWidth) / 2; }
    if (mapPixelHeight > canvas.height) {
        if (targetCamera.y > 0) targetCamera.y = 0;
        if (targetCamera.y < canvas.height - mapPixelHeight) targetCamera.y = canvas.height - mapPixelHeight;
    } else { targetCamera.y = (canvas.height - mapPixelHeight) / 2; }

    camera.x += (targetCamera.x - camera.x) * 0.2;
    camera.y += (targetCamera.y - camera.y) * 0.2;
    camera.zoom += (targetCamera.zoom - camera.zoom) * 0.15;

    // Simulate Kingdoms & Units
    gameState.kingdoms.forEach(k => k.update(dt, gameState.units));
    
    const unitsPerFrame = Math.min(100, Math.floor(50 * gameState.timeScale));
    if (unitsPerFrame > 0) {
        for (let i = 0; i < unitsPerFrame; i++) {
            if (gameState.units.length === 0) break;
            const idx = (frameCount * unitsPerFrame + i) % gameState.units.length;
            gameState.units[idx].update(dt);
        }
    }
    frameCount++;
}

function render() {
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(camera.x, camera.y);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.imageSmoothingEnabled = false;

    ctx.drawImage(gameState.offscreenCanvas, 0, 0, gameState.mapWidth, gameState.mapHeight);

    // Draw Territory Borders (Thick outline)
    if (gameState.showBorders) {
        gameState.kingdoms.forEach(k => {
            ctx.strokeStyle = k.color;
            ctx.lineWidth = 0.3; // Thick outline
            // Draw a square around their territory for now (simplified)
            ctx.strokeRect(k.x - 5, k.y - 5, 10, 10);
        });
    }

    // Selection Cursor
    if (gameState.hoverX >= 0 && gameState.hoverX < gameState.mapWidth && 
        gameState.hoverY >= 0 && gameState.hoverY < gameState.mapHeight && 
        gameState.activeTool !== 'inspect' && gameState.activeCategory !== 'pan') {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1 / camera.zoom;
        ctx.strokeRect(gameState.hoverX, gameState.hoverY, 1, 1);
    }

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
}

// --- GRAPHICS & SETUP (Same as Phase 3) ---
function createSpriteFromASCII(ascii, palette) { /* ... same as before ... */ }
function generateSprites() { /* ... same as before ... */ }
function drawTileOnOffscreen(x, y, terrain) { /* ... same as before ... */ }

function drawBuildingOnOffscreen(x, y, color) {
    const scale = gameState.currentRenderScale;
    const cx = x * scale;
    const cy = y * scale;
    const octx = gameState.offscreenCtx;
    
    // Draw a house
    octx.fillStyle = color;
    octx.fillRect(cx, cy, scale * 2, scale * 2);
    octx.fillStyle = '#333'; // Roof
    octx.beginPath();
    octx.moveTo(cx - 2, cy);
    octx.lineTo(cx + scale, cy - 4);
    octx.lineTo(cx + scale * 2 + 2, cy);
    octx.fill();
}

function generateMap(size, type) { 
    /* Same map generation from Phase 3, but remove Base creation and initial units */
    // ... (Keep the Perlin noise and offscreen canvas setup) ...
    
    // Don't spawn a base or units. The world is empty until the user spawns a kingdom.
    document.getElementById('ui-overlay').style.display = 'none';
    document.getElementById('top-controls').style.display = 'flex';
    document.getElementById('bottom-ui').style.display = 'flex';
    
    gameState.isRunning = true;
    requestAnimationFrame(gameLoop);
}

function startGame(size, type) {
    // Just call generateMap directly
    generateMap(size, type);
}

let frameCount = 0;