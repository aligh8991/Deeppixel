// ERROR HANDLER
window.onerror = function(msg, url, line, col, error) {
    console.error("Error: " + msg + "\nLine: " + line);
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

// ... [Keep UI LOGIC, INPUT HANDLING, and applyTool from previous version exactly the same] ...
// Paste them here if you are replacing the whole file. (You can copy from your current main.js)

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

// ... [Keep generateSpeciesTemplates exactly the same] ...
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

// ... [Keep generateTerrainSprites, drawTileOnOffscreen, drawBuildingDirect, generateMap exactly the same] ...

// --- NEW VORONOI ORGANIC BORDERS ---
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

            // Find which kingdom is closest to this tile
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

                ctx.fillStyle = closestKingdom.color + '33'; // Semi-transparent fill
                ctx.fillRect(x, y, 1, 1);

                if (isEdge) {
                    ctx.fillStyle = closestKingdom.color; // Solid border
                    ctx.fillRect(x, y, 1, 1);
                }
            }
        }
    }
}

// ... [Keep updateSimulation, render, gameLoop, startGame exactly the same] ...
// Make sure updateSimulation uses the tick accumulator as written in the previous message.