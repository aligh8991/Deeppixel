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

// --- UI LOGIC (Using FontAwesome) ---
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

// ... [Keep Time Controls, Borders Toggle, Input Handling, and applyTool from v18 exactly the same] ...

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
    // EXTREME SILHOUETTES
    
    // --- HUMAN --- (Tall, straight, balanced)
    SPECIES.HUMAN.palette = { 'H': '#3e2723', 'S': '#ffccbc', 'C': '#ffffff', 'P': '#3e2723', 'B': '#000' };
    SPECIES.HUMAN.male = [
        "      HH        ", "     HHHH       ", "     SSSS       ", "     SSSS       ",
        "      SS        ", "     CCCC       ", "    CCCCCC      ", "    CCCCCC      ",
        "    CCCCCC      ", "     PPPP       ", "     P  P       ", "     P  P       ",
        "     B  B       ", "                ", "                ", "                "
    ];
    SPECIES.HUMAN.female = [
        "      HH        ", "     HHHH       ", "     SSSS       ", "     SSSS       ",
        "      SS        ", "     CCCC       ", "    CCCCCC      ", "    CCCCCC      ",
        "   CCCCCCCC     ", "   CCCCCCCC     ", "    PPPPPP      ", "     B  B       ",
        "                ", "                ", "                ", "                "
    ];

    // --- ORC --- (Hunched, massive shoulders, tusks)
    SPECIES.ORC.palette = { 'H': '#1a1a1a', 'S': '#4CAF50', 'W': '#fff', 'C': '#ffffff', 'P': '#3d2616', 'B': '#111' };
    SPECIES.ORC.male = [
        "                ", "     HHHH       ", "    HSSSSH      ", "    SSSSSS      ",
        "    SW  WS      ", "   CCCCCCCC     ", "  CCCCCCCCCC    ", "  CCCCCCCCCC    ",
        "  CCCCCCCCCC    ", "   PPPPPPPP     ", "   P      P     ", "   B      B     ",
        "                ", "                ", "                ", "                "
    ];
    SPECIES.ORC.female = [
        "                ", "     HHHH       ", "    HSSSSH      ", "    SSSSSS      ",
        "    SW  WS      ", "   CCCCCCCC     ", "  CCCCCCCCCC    ", "  CCCCCCCCCC    ",
        " CCCCCCCCCCCC   ", " CCCCCCCCCCCC   ", "   PPPPPPPP     ", "   B      B     ",
        "                ", "                ", "                ", "                "
    ];

    // --- ELF --- (Slender, tall, pointy hat)
    SPECIES.ELF.palette = { 'H': '#f1c40f', 'S': '#fce4c4', 'C': '#ffffff', 'P': '#27ae60', 'B': '#27ae60' };
    SPECIES.ELF.male = [
        "       H        ", "      HHH       ", "     HHHHH      ", "     SSSSS      ",
        "      SSS       ", "     CCCC       ", "     CCCC       ", "    CCCCCC      ",
        "    CCCCCC      ", "     PPPP       ", "     P  P       ", "     B  B       ",
        "                ", "                ", "                ", "                "
    ];
    SPECIES.ELF.female = [
        "      HHH       ", "     HHHHH      ", "    HHHHHHH     ", "    HSSSSSH     ",
        "     HSSSH      ", "     CCCC       ", "     CCCC       ", "    CCCCCC      ",
        "   CCCCCCCC     ", "   CCCCCCCC     ", "    PPPPPP      ", "     B  B       ",
        "                ", "                ", "                ", "                "
    ];

    // --- DWARF --- (Short, wide, massive beard, helmet)
    SPECIES.DWARF.palette = { 'H': '#bdc3c7', 'S': '#f4c542', 'B': '#e67e22', 'C': '#ffffff', 'P': '#2c3e50' };
    SPECIES.DWARF.male = [
        "                ", "     HHHH       ", "    HHHHHH      ", "    HSSSSH      ",
        "    BBBBBB      ", "   BBBBBBBB     ", "   CCCCCCCC     ", "  CCCCCCCCCC    ",
        "   CCCCCCCC     ", "    PPPPPP      ", "    B    B      ", "                ",
        "                ", "                ", "                ", "                "
    ];
    SPECIES.DWARF.female = [
        "                ", "     HHHH       ", "    HHHHHH      ", "    HSSSSH      ",
        "    SSSSSS      ", "   SSSSSSSS     ", "   CCCCCCCC     ", "  CCCCCCCCCC    ",
        "  CCCCCCCCCC    ", "   PPPPPPPP     ", "    B    B      ", "                ",
        "                ", "                ", "                ", "                "
    ];
}

// ... [Keep generateTerrainSprites and drawTileOnOffscreen exactly the same] ...

// --- NEW PERFECTED BUILDINGS ---
function drawBuildingDirect(ctx, b) {
    const s = 2; // 2x2 footprint
    
    // Drop Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(b.x + 0.2, b.y + 0.2, s, s);

    if (b.type === 'House') {
        // Base
        ctx.fillStyle = '#bdc3c7'; // Stone foundation
        ctx.fillRect(b.x, b.y + 1, s, 1);
        ctx.fillStyle = '#8b5a2b'; // Wood walls
        ctx.fillRect(b.x, b.y + 0.5, s, 0.5);
        
        // Roof (Detailed pixel art)
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x - 0.2, b.y, s + 0.4, 0.5); // Roof base
        ctx.fillRect(b.x + 0.2, b.y - 0.4, s - 0.4, 0.4); // Roof peak
        
        // Door
        ctx.fillStyle = '#111';
        ctx.fillRect(b.x + 0.7, b.y + 1.2, 0.6, 0.8);
        
        // Window
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(b.x + 0.2, b.y + 0.6, 0.4, 0.3);
        ctx.fillRect(b.x + 1.4, b.y + 0.6, 0.4, 0.3);
    } 
    else if (b.type === 'Farm') {
        // Tilled soil
        ctx.fillStyle = '#5c4033';
        ctx.fillRect(b.x, b.y, s, s);
        
        // Crops
        ctx.fillStyle = '#a4c639';
        ctx.fillRect(b.x + 0.2, b.y + 0.2, 0.4, 1.6);
        ctx.fillRect(b.x + 1.0, b.y + 0.2, 0.4, 1.6);
        
        // Fence
        ctx.strokeStyle = '#8b5a2b';
        ctx.lineWidth = 0.1;
        ctx.strokeRect(b.x, b.y, s, s);
    }
    else if (b.type === 'Tower') {
        // Stone Base
        ctx.fillStyle = '#7f8c8d';
        ctx.fillRect(b.x + 0.2, b.y + 0.2, s - 0.4, s - 0.4);
        
        // Battlements
        ctx.fillStyle = '#95a5a6';
        ctx.fillRect(b.x + 0.2, b.y + 0.2, 0.4, 0.4);
        ctx.fillRect(b.x + 1.4, b.y + 0.2, 0.4, 0.4);
        
        // Roof
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y + 0.5);
        ctx.lineTo(b.x + s/2, b.y - 0.5);
        ctx.lineTo(b.x + s, b.y + 0.5);
        ctx.fill();
    }
}

// ... [Keep generateMap exactly the same] ...

// --- ORGANIC BORDERS ---
function drawOrganicBorders() {
    gameState.kingdoms.forEach(k => {
        const r = k.territoryRadius;
        const cx = Math.floor(k.x);
        const cy = Math.floor(k.y);
        
        ctx.fillStyle = k.color + '44'; // Semi-transparent fill
        ctx.strokeStyle = k.color;
        ctx.lineWidth = 0.4;

        // Loop through a bounding box around the kingdom
        for (let y = cy - r; y <= cy + r; y++) {
            for (let x = cx - r; x <= cx + r; x++) {
                // Check if within radius
                if (Math.hypot(x - cx, y - cy) <= r) {
                    // Check if it's an edge tile (neighbor is outside radius)
                    let isEdge = false;
                    if (Math.hypot(x+1 - cx, y - cy) > r) isEdge = true;
                    if (Math.hypot(x-1 - cx, y - cy) > r) isEdge = true;
                    if (Math.hypot(x - cx, y+1 - cy) > r) isEdge = true;
                    if (Math.hypot(x - cx, y-1 - cy) > r) isEdge = true;

                    if (isEdge) {
                        // Draw a thick border tile
                        ctx.fillRect(x, y, 1, 1);
                        ctx.strokeRect(x, y, 1, 1);
                    } else {
                        // Draw a soft fill tile
                        ctx.fillRect(x, y, 1, 1);
                    }
                }
            }
        }
    });
}

// ... [Keep updateSimulation and gameLoop exactly the same] ...

function render() {
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(camera.x, camera.y);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.imageSmoothingEnabled = false;

    // Draw Terrain
    ctx.drawImage(gameState.offscreenCanvas, 0, 0, gameState.mapWidth, gameState.mapHeight);

    // Draw Organic Borders (Underneath buildings)
    if (gameState.showBorders) {
        drawOrganicBorders();
    }

    // Draw Buildings
    for (let b of gameState.buildings) {
        drawBuildingDirect(ctx, b);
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