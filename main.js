// ERROR HANDLER
window.onerror = function(msg, url, line, col, error) {
    console.error("Error: " + msg + "\nLine: " + line);
    alert("Error: " + msg + "\nLine: " + line);
    return false;
};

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
let frameCount = 0;
let lastTime = 0;

// --- UI LOGIC ---
const categories = {
    pan: [ { id: 'inspect', icon: '<i class="fa-solid fa-magnifying-glass"></i>' } ],
    terrain: [
        { id: 'grass', icon: '<i class="fa-solid fa-leaf"></i>' },
        { id: 'water', icon: '<i class="fa-solid fa-droplet"></i>' },
        { id: 'mountain', icon: '<i class="fa-solid fa-mountain"></i>' }
    ],
    nature: [ { id: 'tree', icon: '<i class="fa-solid fa-tree"></i>' } ],
    factions: [
        { id: 'spawn_human', icon: '<i class="fa-solid fa-user"></i>', label: 'Human' },
        { id: 'spawn_orc', icon: '<i class="fa-solid fa-skull"></i>', label: 'Orc' },
        { id: 'spawn_elf', icon: '<i class="fa-solid fa-hat-wizard"></i>', label: 'Elf' },
        { id: 'spawn_dwarf', icon: '<i class="fa-solid fa-hammer"></i>', label: 'Dwarf' }
    ],
    disasters: [ { id: 'meteor', icon: '<i class="fa-solid fa-meteor"></i>' } ]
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
            if(subMenu.firstChild) subMenu.firstChild.classList.add('active');
            gameState.activeTool = categories[cat][0].id;
            subMenu.classList.add('show');
        } else {
            subMenu.classList.remove('show');
            gameState.activeTool = 'inspect';
        }
    });
});

document.querySelectorAll('.time-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        gameState.timeScale = parseFloat(btn.dataset.speed);
    });
});

document.getElementById('toggle-borders').addEventListener('click', (e) => {
    gameState.showBorders = !gameState.showBorders;
    e.currentTarget.classList.toggle('active', gameState.showBorders);
});

// --- INPUT HANDLING ---
const keys = {};
window.addEventListener('keydown', e => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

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
        const panSpeedMultiplier = 3.0;
        targetCamera.x += ((touchX - touchState.lastX) / camera.zoom) * panSpeedMultiplier;
        targetCamera.y += ((touchY - touchState.lastY) / camera.zoom) * panSpeedMultiplier;
        touchState.lastX = touchX;
        touchState.lastY = touchY;
    } else if (e.touches.length === 2) {
        const currentDistance = getPinchDistance(e.touches);
        const zoomFactor = currentDistance / touchState.initialPinchDistance;
        const newZoom = Math.max(camera.minZoom, Math.min(touchState.initialZoom * zoomFactor, camera.maxZoom));
        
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
        targetCamera.x += ((e.clientX - touchState.lastX) / camera.zoom) * 3.0;
        targetCamera.y += ((e.clientY - touchState.lastY) / camera.zoom) * 3.0;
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

document.getElementById('kp-close').addEventListener('click', () => {
    gameState.selectedKingdomId = null;
    document.getElementById('kingdom-panel').style.display = 'none';
});

function applyTool(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);
    const worldX = Math.floor((-camera.x + (clientX - rect.left)) / camera.zoom);
    const worldY = Math.floor((-camera.y + (clientY - rect.top)) / camera.zoom);
    
    if (worldX < 0 || worldX >= gameState.mapWidth || worldY < 0 || worldY >= gameState.mapHeight) return;
    const idx = worldY * gameState.mapWidth + worldX;
    
    if (gameState.activeTool === 'inspect') {
        let clickedKingdom = null;
        for (let [id, k] of simManager.kingdoms) {
            if (Math.abs(k.capitalX - worldX) < 8 && Math.abs(k.capitalY - worldY) < 8) {
                clickedKingdom = k; break;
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
    } else if (gameState.activeTool.startsWith('spawn_')) {
        const speciesKey = gameState.activeTool.replace('spawn_', '').toUpperCase();
        if (SPECIES[speciesKey]) simManager.spawnKingdom(speciesKey, worldX, worldY);
    }
}

function updateKingdomUI(kingdom) {
    document.getElementById('kp-name').innerText = `${SPECIES[kingdom.speciesId].name} Kingdom`;
    document.getElementById('kp-name').style.color = kingdom.color;
    document.getElementById('kp-pop').innerText = `Population: ${kingdom.population}/${kingdom.maxPopulation}`;
    document.getElementById('kp-res').innerText = `🪵 ${Math.floor(kingdom.wood)} | 🪨 ${Math.floor(kingdom.stone)}`;
    document.getElementById('kp-build').innerText = kingdom.currentBuildTask ? `Building: ${kingdom.currentBuildTask.name}` : 'Idle';
}

// --- GRAPHICS & MAP GENERATION ---
function createSpriteFromASCII(ascii, palette) {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 16;
    const sCtx = c.getContext('2d');
    for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
            const char = ascii[y] ? ascii[y][x] : null;
            if (char && palette[char]) {
                sCtx.fillStyle = palette[char];
                sCtx.fillRect(x, y, 1, 1);
            }
        }
    }
    return c;
}

function generateSpeciesTemplates() {
    const HUMAN_PAL = { 'H': '#3e2723', 'S': '#ffccbc', 'C': '#ffffff', 'P': '#3e2723', 'B': '#000' };
    gameState.speciesSprites.HUMAN.male = createSpriteFromASCII([
        "      HH        ", "     HHHH       ", "     SSSS       ", "     SSSS       ", "      SS        ", "     CCCC       ", "    CCCCCC      ", "    CCCCCC      ", "    CCCCCC      ", "     PPPP       ", "     P  P       ", "     P  P       ", "     B  B       ", "                ", "                ", "                "
    ], HUMAN_PAL);
    gameState.speciesSprites.HUMAN.female = createSpriteFromASCII([
        "      HH        ", "     HHHH       ", "     SSSS       ", "     SSSS       ", "      SS        ", "     CCCC       ", "    CCCCCC      ", "    CCCCCC      ", "   CCCCCCCC     ", "   CCCCCCCC     ", "    PPPPPP      ", "     B  B       ", "                ", "                ", "                ", "                "
    ], HUMAN_PAL);

    const ORC_PAL = { 'H': '#1a1a1a', 'S': '#4CAF50', 'W': '#fff', 'C': '#ffffff', 'P': '#3d2616', 'B': '#111' };
    gameState.speciesSprites.ORC.male = createSpriteFromASCII([
        "                ", "     HHHH       ", "    HSSSSH      ", "    SSSSSS      ", "    SW  WS      ", "   CCCCCCCC     ", "  CCCCCCCCCC    ", "  CCCCCCCCCC    ", "  CCCCCCCCCC    ", "   PPPPPPPP     ", "   P      P     ", "   B      B     ", "                ", "                ", "                ", "                "
    ], ORC_PAL);
    gameState.speciesSprites.ORC.female = createSpriteFromASCII([
        "                ", "     HHHH       ", "    HSSSSH      ", "    SSSSSS      ", "    SW  WS      ", "   CCCCCCCC     ", "  CCCCCCCCCC    ", "  CCCCCCCCCC    ", " CCCCCCCCCCCC   ", " CCCCCCCCCCCC   ", "   PPPPPPPP     ", "   B      B     ", "                ", "                ", "                ", "                "
    ], ORC_PAL);

    const ELF_PAL = { 'H': '#f1c40f', 'S': '#fce4c4', 'C': '#ffffff', 'P': '#27ae60', 'B': '#27ae60' };
    gameState.speciesSprites.ELF.male = createSpriteFromASCII([
        "       H        ", "      HHH       ", "     HHHHH      ", "     SSSSS      ", "      SSS       ", "     CCCC       ", "     CCCC       ", "    CCCCCC      ", "    CCCCCC      ", "     PPPP       ", "     P  P       ", "     B  B       ", "                ", "                ", "                ", "                "
    ], ELF_PAL);
    gameState.speciesSprites.ELF.female = createSpriteFromASCII([
        "      HHH       ", "     HHHHH      ", "    HHHHHHH     ", "    HSSSSSH     ", "     HSSSH      ", "     CCCC       ", "     CCCC       ", "    CCCCCC      ", "   CCCCCCCC     ", "   CCCCCCCC     ", "    PPPPPP      ", "     B  B       ", "                ", "                ", "                ", "                "
    ], ELF_PAL);

    const DWARF_PAL = { 'H': '#bdc3c7', 'S': '#f4c542', 'B': '#e67e22', 'C': '#ffffff', 'P': '#2c3e50' };
    gameState.speciesSprites.DWARF.male = createSpriteFromASCII([
        "                ", "     HHHH       ", "    HHHHHH      ", "    HSSSSH      ", "    BBBBBB      ", "   BBBBBBBB     ", "   CCCCCCCC     ", "  CCCCCCCCCC    ", "   CCCCCCCC     ", "    PPPPPP      ", "    B    B      ", "                ", "                ", "                ", "                ", "                "
    ], DWARF_PAL);
    gameState.speciesSprites.DWARF.female = createSpriteFromASCII([
        "                ", "     HHHH       ", "    HHHHHH      ", "    HSSSSH      ", "    SSSSSS      ", "   SSSSSSSS     ", "   CCCCCCCC     ", "  CCCCCCCCCC    ", "  CCCCCCCCCC    ", "   PPPPPPPP     ", "    B    B      ", "                ", "                ", "                ", "                ", "                "
    ], DWARF_PAL);
}

function generateTerrainSprites() {
    const treePalette = { '1': '#1b421b', '2': '#4a3b2c', '3': '#2a5c2a' };
    const mtnPalette  = { '1': '#6b6b6b', '2': '#9e9e9e', '3': '#ffffff' };
    const treeASCII = ["      33        ", "     3331       ", "    33331       ", "   3333311      ", "  33333311      ", "  11333311      ", "  11111111      ", "   111111       ", "      22        ", "      22        ", "      22        ", "      22        ", "     2222       ", "     2222       ", "    222222      ", "                "];
    const mtnASCII = ["       33       ", "      333       ", "     33333      ", "     33311      ", "    333311      ", "   33333111     ", "   33331111     ", "  333331111     ", "  333311111     ", " 33333111111    ", " 33331111111    ", "3333311111111   ", "3333111111111   ", "33111111111111  ", "11111111111111  ", "                "];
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
        octx.drawImage(gameState.spriteTree, cx - scale/2, cy - scale/2, scale*2, scale*2);
    } else if (terrain === TERRAIN.MOUNTAIN) {
        octx.drawImage(gameState.spriteMountain, cx - scale/2, cy - scale/2, scale*2, scale*2);
    } else if (terrain === TERRAIN.GRASS) {
        if (Math.random() > 0.7) {
            octx.fillStyle = '#3d6e2b';
            octx.fillRect(cx + Math.random()*scale, cy + Math.random()*scale, 2, 2);
        }
    }
}

function drawBuildingDirect(ctx, b) {
    const s = 2;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(b.x + 0.2, b.y + 0.2, s, s);

    if (b.type === 'House') {
        ctx.fillStyle = '#bdc3c7';
        ctx.fillRect(b.x, b.y + 1, s, 1);
        ctx.fillStyle = '#8b5a2b';
        ctx.fillRect(b.x, b.y + 0.5, s, 0.5);
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x - 0.2, b.y, s + 0.4, 0.5); 
        ctx.fillRect(b.x + 0.2, b.y - 0.4, s - 0.4, 0.4); 
        ctx.fillStyle = '#111';
        ctx.fillRect(b.x + 0.7, b.y + 1.2, 0.6, 0.8);
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(b.x + 0.2, b.y + 0.6, 0.4, 0.3);
        ctx.fillRect(b.x + 1.4, b.y + 0.6, 0.4, 0.3);
    } 
    else if (b.type === 'Farm') {
        ctx.fillStyle = '#5c4033';
        ctx.fillRect(b.x, b.y, s, s);
        ctx.fillStyle = '#a4c639';
        ctx.fillRect(b.x + 0.2, b.y + 0.2, 0.4, 1.6);
        ctx.fillRect(b.x + 1.0, b.y + 0.2, 0.4, 1.6);
        ctx.strokeStyle = '#8b5a2b';
        ctx.lineWidth = 0.1;
        ctx.strokeRect(b.x, b.y, s, s);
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

    let renderScale = 8;
    if (size * renderScale > 2048) renderScale = Math.floor(2048 / size); 
    gameState.currentRenderScale = renderScale;

    gameState.offscreenCanvas = document.createElement('canvas');
    gameState.offscreenCanvas.width = size * renderScale;
    gameState.offscreenCanvas.height = size * renderScale;
    gameState.offscreenCtx = gameState.offscreenCanvas.getContext('2d');
    gameState.offscreenCtx.imageSmoothingEnabled = false;

    generateTerrainSprites();
    generateSpeciesTemplates(); 

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            drawTileOnOffscreen(x, y, gameState.mapData[y * size + x]);
        }
    }

    // Reset Simulation Manager
    simManager.kingdoms.clear();
    simManager.units = [];
    simManager.buildings = [];

    targetCamera.x = (canvas.width / 2) - (size / 2 * targetCamera.zoom);
    targetCamera.y = (canvas.height / 2) - (size / 2 * targetCamera.zoom);
    camera.x = targetCamera.x; camera.y = targetCamera.y; camera.zoom = targetCamera.zoom;
}

// --- VORONOI ORGANIC BORDERS ---
function drawOrganicBorders() {
    const kingdomList = Array.from(simManager.kingdoms.values());
    if (kingdomList.length === 0) return;

    let minX = 9999, maxX = -9999, minY = 9999, maxY = -9999;
    kingdomList.forEach(k => {
        minX = Math.min(minX, k.capitalX - k.territoryRadius);
        maxX = Math.max(maxX, k.capitalX + k.territoryRadius);
        minY = Math.min(minY, k.capitalY - k.territoryRadius);
        maxY = Math.max(maxY, k.capitalY + k.territoryRadius);
    });

    minX = Math.max(0, Math.floor(minX));
    maxX = Math.min(gameState.mapWidth, Math.ceil(maxX));
    minY = Math.max(0, Math.floor(minY));
    maxY = Math.min(gameState.mapHeight, Math.ceil(maxY));

    for (let y = minY; y < maxY; y++) {
        for (let x = minX; x < maxX; x++) {
            let closestKingdom = null;
            let closestDist = 9999;

            for (let k of kingdomList) {
                const dist = Math.hypot(x - k.capitalX, y - k.capitalY);
                if (dist <= k.territoryRadius && dist < closestDist) {
                    closestDist = dist;
                    closestKingdom = k;
                }
            }

            if (closestKingdom) {
                let isEdge = false;
                if (Math.hypot(x+1 - closestKingdom.capitalX, y - closestKingdom.capitalY) > closestKingdom.territoryRadius) isEdge = true;
                if (Math.hypot(x-1 - closestKingdom.capitalX, y - closestKingdom.capitalY) > closestKingdom.territoryRadius) isEdge = true;
                if (Math.hypot(x - closestKingdom.capitalX, y+1 - closestKingdom.capitalY) > closestKingdom.territoryRadius) isEdge = true;
                if (Math.hypot(x - closestKingdom.capitalX, y-1 - closestKingdom.capitalY) > closestKingdom.territoryRadius) isEdge = true;

                ctx.fillStyle = closestKingdom.color + '33'; 
                ctx.fillRect(x, y, 1, 1);

                if (isEdge) {
                    ctx.fillStyle = closestKingdom.color; 
                    ctx.fillRect(x, y, 1, 1);
                }
            }
        }
    }
}

// --- GAME LOOP ---
function updateSimulation(dt) {
    let moveSpeed = 15;
    if (keys['w'] || keys['arrowup']) targetCamera.y += moveSpeed / camera.zoom;
    if (keys['s'] || keys['arrowdown']) targetCamera.y -= moveSpeed / camera.zoom;
    if (keys['a'] || keys['arrowleft']) targetCamera.x += moveSpeed / camera.zoom;
    if (keys['d'] || keys['arrowright']) targetCamera.x -= moveSpeed / camera.zoom;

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

    // TICK SYSTEM
    simManager.accumulator += dt;
    const tickTime = 1.0; 
    while (simManager.accumulator >= tickTime) {
        simManager.update(1.0); 
        simManager.accumulator -= tickTime;
    }
    
    if (gameState.selectedKingdomId) {
        const k = simManager.getKingdom(gameState.selectedKingdomId);
        if (k) updateKingdomUI(k);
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

    if (gameState.showBorders) {
        drawOrganicBorders();
    }

    for (let b of simManager.buildings) {
        drawBuildingDirect(ctx, b);
    }

    const viewLeft = -camera.x / camera.zoom;
    const viewRight = viewLeft + (canvas.width / camera.zoom);
    const viewTop = -camera.y / camera.zoom;
    const viewBottom = viewTop + (canvas.height / camera.zoom);

    for (let unit of simManager.units) {
        if (unit.renderX >= viewLeft - 2 && unit.renderX <= viewRight + 2 && 
            unit.renderY >= viewTop - 2 && unit.renderY <= viewBottom + 2) {
            unit.draw(ctx);
        }
    }

    ctx.restore();
}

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

function startGame(size, type) {
    document.getElementById('ui-overlay').style.display = 'none';
    document.getElementById('top-controls').style.display = 'flex';
    document.getElementById('bottom-ui').style.display = 'flex';

    ctx.fillStyle = 'white';
    ctx.font = '16px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('Generating World...', canvas.width / 2, canvas.height / 2);
    
    setTimeout(() => {
        try {
            generateMap(size, type);
            gameState.isRunning = true;
            requestAnimationFrame(gameLoop);
        } catch (e) {
            alert("Map Generation Error: " + e.message + "\nCheck console for details.");
            console.error(e);
        }
    }, 100);
}