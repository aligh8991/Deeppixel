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
    pan: [ { id: 'inspect', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>' } ],
    terrain: [
        { id: 'grass', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>' },
        { id: 'water', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>' },
        { id: 'mountain', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3l4 8 5-5 5 15H2L8 3z"></path></svg>' }
    ],
    nature: [ { id: 'tree', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22v-7"/><path d="M12 2L4 12h5v5h6v-5h5L12 2z"/></svg>' } ],
    factions: [
        { id: 'spawn_human', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>', label: 'Human' },
        { id: 'spawn_orc', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>', label: 'Orc' },
        { id: 'spawn_elf', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>', label: 'Elf' },
        { id: 'spawn_dwarf', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>', label: 'Dwarf' }
    ],
    disasters: [ { id: 'meteor', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2c0 0-4 5-4 9a4 4 0 0 0 8 0c0-4-4-9-4-9z"></path></svg>' } ]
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
        for (let k of gameState.kingdoms) {
            if (Math.abs(k.x - worldX) < 5 && Math.abs(k.y - worldY) < 5) {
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
        if (SPECIES[speciesKey]) spawnKingdom(speciesKey, worldX, worldY);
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
    
    for (let i = 0; i < 5; i++) {
        gameState.units.push(new Unit(x, y, newKingdom));
        newKingdom.population++;
    }
    
    // Create the initial Town Center building
    const townCenter = {
        type: 'House',
        x: x,
        y: y,
        color: color,
        kingdomId: newKingdom.id
    };
    gameState.buildings.push(townCenter);
    drawBuildingOnOffscreen(townCenter);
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
    SPECIES.HUMAN.palette = { 'H': '#4a3b2c', 'S': '#f4c542', 'C': '#ffffff', 'P': '#2c3e50', 'B': '#111' };
    SPECIES.HUMAN.male = [
        "     HHHHH      ", "    HHHHHHH     ", "    HSSSSSH     ", "    SSSSSSS     ",
        "     SSSSS      ", "    CCCCCCC     ", "   CCCCCCCCC    ", "   CCCCCCCCC    ",
        "   CCCCCCCCC    ", "    PPPPPPP     ", "    PPP PPP     ", "    PPP PPP     ",
        "    PPP PPP     ", "    BBB BBB     ", "                ", "                "
    ];
    SPECIES.HUMAN.female = [
        "    HHHHHHH     ", "   HHHHHHHHH    ", "   HHSSSSSHH    ", "   HHSSSSSHH    ",
        "    HSSSSSH     ", "    CCCCCCC     ", "   CCCCCCCCC    ", "   CCCCCCCCC    ",
        "  CCCCCCCCCCC   ", "  CCCCCCCCCCC   ", "   PPPPPPPPP    ", "    PPP PPP     ",
        "    BBB BBB     ", "                ", "                ", "                "
    ];

    SPECIES.ORC.palette = { 'H': '#111', 'S': '#4CAF50', 'W': '#f1c40f', 'C': '#ffffff', 'P': '#3d2616', 'B': '#111' };
    SPECIES.ORC.male = [
        "    HHHHHH      ", "   HHHHHHHH     ", "   HSSSSSSH     ", "   SSSSSSSSS    ",
        "   SS W  W SS   ", "    SSSSSSS     ", "   CCCCCCCCC    ", "  CCCCCCCCCCC   ",
        "  CCCCCCCCCCC   ", "   PPPPPPPPP    ", "   PPP   PPP    ", "  PPP     PPP   ",
        "  BBB     BBB   ", "                ", "                ", "                "
    ];
    SPECIES.ORC.female = [
        "    HHHHHH      ", "   HHHHHHHH     ", "   HSSSSSSH     ", "   SSSSSSSSS    ",
        "   SS W  W SS   ", "    SSSSSSS     ", "   CCCCCCCCC    ", "  CCCCCCCCCCC   ",
        "  CCCCCCCCCCC   ", "  CCCCCCCCCCC   ", "   PPPPPPPPP    ", "    PPP PPP     ",
        "    BBB BBB     ", "                ", "                ", "                "
    ];

    SPECIES.ELF.palette = { 'H': '#f1c40f', 'S': '#fce4c4', 'C': '#ffffff', 'P': '#27ae60', 'B': '#27ae60' };
    SPECIES.ELF.male = [
        "       HHH      ", "      HHHHH     ", "     HSSSSSH    ", "    SSSSSSSSS   ",
        "    SSSSSSSSS   ", "     SSSSSSS    ", "    CCCCCCC     ", "   CCCCCCCCC    ",
        "   CCCCCCCCC    ", "    PPPPPPP     ", "    PPP PPP     ", "    PPP PPP     ",
        "    BBB BBB     ", "                ", "                ", "                "
    ];
    SPECIES.ELF.female = [
        "      HHHHH     ", "     HHHHHHH    ", "    HHSSSSSHH   ", "   HSSSSSSSSSH  ",
        "   HSSSSSSSSSH  ", "   HHSSSSSSSHH  ", "    CCCCCCC     ", "   CCCCCCCCC    ",
        "  CCCCCCCCCCC   ", "  CCCCCCCCCCC   ", "   PPPPPPPPP    ", "    PPP PPP     ",
        "    BBB BBB     ", "                ", "                ", "                "
    ];

    SPECIES.DWARF.palette = { 'H': '#bdc3c7', 'S': '#f4c542', 'B': '#e67e22', 'C': '#ffffff', 'P': '#2c3e50' };
    SPECIES.DWARF.male = [
        "     HHHHH      ", "    HHHHHHH     ", "    HSSSSSH     ", "    SSSSSSS     ",
        "    BBBBBBB     ", "   BBBBBBBBB    ", "   CCCCCCCCC    ", "  CCCCCCCCCCC   ",
        "   CCCCCCCCC    ", "    PPPPPPP     ", "    PPP PPP     ", "   BBB   BBB    ",
        "                ", "                ", "                ", "                "
    ];
    SPECIES.DWARF.female = [
        "     HHHHH      ", "    HHHHHHH     ", "    HSSSSSH     ", "    SSSSSSS     ",
        "    SSSSSSS     ", "   SSSSSSSSS    ", "   CCCCCCCCC    ", "  CCCCCCCCCCC   ",
        "  CCCCCCCCCCC   ", "   PPPPPPPPP    ", "    PPP PPP     ", "   BBB   BBB    ",
        "                ", "                ", "                ", "                "
    ];
}

function generateTerrainSprites() {
    const treePalette = { '1': '#1b421b', '2': '#4a3b2c', '3': '#2a5c2a' };
    const mtnPalette  = { '1': '#6b6b6b', '2': '#9e9e9e', '3': '#ffffff' };

    const treeASCII = [
        "      33        ", "     3331       ", "    33331       ", "   3333311      ",
        "  33333311      ", "  11333311      ", "  11111111      ", "   111111       ",
        "      22        ", "      22        ", "      22        ", "      22        ",
        "     2222       ", "     2222       ", "    222222      ", "                "
    ];
    const mtnASCII = [
        "       33       ", "      333       ", "     33333      ", "     33311      ",
        "    333311      ", "   33333111     ", "   33331111     ", "  333331111     ",
        "  333311111     ", " 33333111111    ", " 33331111111    ", "3333311111111   ",
        "3333111111111   ", "33111111111111  ", "11111111111111  ", "                "
    ];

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

function drawBuildingOnOffscreen(building) {
    const scale = gameState.currentRenderScale;
    const cx = building.x * scale;
    const cy = building.y * scale;
    const octx = gameState.offscreenCtx;
    const size = scale * 3; 
    
    octx.fillStyle = 'rgba(0,0,0,0.5)';
    octx.fillRect(cx + 4, cy + 4, size, size);

    if (building.type === 'House') {
        octx.fillStyle = '#8b5a2b';
        octx.fillRect(cx, cy, size, size);
        octx.fillStyle = '#6b4423';
        for(let i=0; i<size; i+=scale) octx.fillRect(cx + i, cy, 2, size);
        
        octx.fillStyle = building.color;
        octx.fillRect(cx - scale/2, cy - scale/2, size + scale, scale * 1.5);
        
        octx.fillStyle = 'rgba(0,0,0,0.3)';
        octx.fillRect(cx + size/2, cy - scale/2, size/2 + scale/2, scale * 1.5);

        octx.fillStyle = '#111';
        octx.fillRect(cx + size/2 - scale/2, cy + size - scale*1.5, scale, scale*1.5);
    } 
    else if (building.type === 'Farm') {
        octx.fillStyle = '#5c4033';
        octx.fillRect(cx, cy, size, size);
        
        octx.fillStyle = '#c2b280';
        for(let i=0; i<size; i+=scale/2) octx.fillRect(cx + i, cy, 2, size);
        
        octx.strokeStyle = building.color;
        octx.lineWidth = 3;
        octx.strokeRect(cx, cy, size, size);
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

    gameState.buildings = [];

    targetCamera.x = (canvas.width / 2) - (size / 2 * targetCamera.zoom);
    targetCamera.y = (canvas.height / 2) - (size / 2 * targetCamera.zoom);
    camera.x = targetCamera.x; camera.y = targetCamera.y; camera.zoom = targetCamera.zoom;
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

    gameState.kingdoms.forEach(k => {
        let oldBuildingsCount = gameState.buildings.length;
        k.update(dt, gameState.units);
        
        if (gameState.buildings.length > oldBuildingsCount) {
            const newBuilding = gameState.buildings[gameState.buildings.length - 1];
            drawBuildingOnOffscreen(newBuilding);
        }
    });
    
    for(let i = 0; i < gameState.units.length; i++) {
        gameState.units[i].update(dt);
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
        gameState.kingdoms.forEach(k => {
            ctx.strokeStyle = k.color;
            ctx.lineWidth = 0.3;
            ctx.strokeRect(k.x - 5, k.y - 5, 10, 10);
        });
    }

    if (gameState.hoverX >= 0 && gameState.hoverX < gameState.mapWidth && 
        gameState.hoverY >= 0 && gameState.hoverY < gameState.mapHeight && 
        gameState.activeTool !== 'inspect' && gameState.activeCategory !== 'pan') {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1 / camera.zoom;
        ctx.strokeRect(gameState.hoverX, gameState.hoverY, 1, 1);
    }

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
        generateMap(size, type);
        gameState.isRunning = true;
        requestAnimationFrame(gameLoop);
    }, 100);
}