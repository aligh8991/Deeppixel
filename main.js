const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// ... [Keep Camera, Input, UI, and Game Loop code exactly the same as v10] ...
// For brevity, I am only showing the parts that changed below.
// PLEASE KEEP YOUR EXISTING main.js AND ONLY REPLACE THE FOLLOWING FUNCTIONS:

// --- GRAPHICS & MAP GENERATION ---

// We no longer need generateSprites() for units, but we still need terrain sprites
function generateTerrainSprites() {
    const treePalette = { '1': '#1b421b', '2': '#4a3b2c', '3': '#2a5c2a' };
    const mtnPalette  = { '1': '#6b6b6b', '2': '#9e9e9e', '3': '#ffffff' };

    // Improved 16x16 Trees and Mountains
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

// Helper to parse the 16x16 ASCII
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

// Define the distinct species ASCII art
// H = Hair/Helmet, S = Skin, C = Cloth (Kingdom color), P = Pants, B = Boots/Beard
function generateSpeciesTemplates() {
    SPECIES.HUMAN.ascii = [
        "     HHHHH      ", "    HHHHHHH     ", "    HSSSSSH     ", "    SSSSSSS     ",
        "     SSSSS      ", "    CCCCCCC     ", "   CCCCCCCCC    ", "   CCCCCCCCC    ",
        "   CCCCCCCCC    ", "    PPPPPPP     ", "    PPP PPP     ", "    PPP PPP     ",
        "    PPP PPP     ", "    BBB BBB     ", "                ", "                "
    ];
    SPECIES.HUMAN.palette = { 'H': '#4a3b2c', 'S': '#f4c542', 'C': '#ffffff', 'P': '#2c3e50', 'B': '#111' };

    SPECIES.ORC.ascii = [
        "    HHHHHH      ", "   HHHHHHHH     ", "   HSSSSSSH     ", "   SSSSSSSSS    ",
        "   SS T  T SS   ", "    SSSSSSS     ", "   CCCCCCCCC    ", "  CCCCCCCCCCC   ",
        "  CCCCCCCCCCC   ", "   PPPPPPPPP    ", "   PPP   PPP    ", "  PPP     PPP   ",
        "  BBB     BBB   ", "                ", "                ", "                "
    ];
    SPECIES.ORC.palette = { 'H': '#111', 'S': '#4CAF50', 'T': '#fff', 'C': '#ffffff', 'P': '#3d2616', 'B': '#111' };

    SPECIES.ELF.ascii = [
        "       HHH      ", "      HHHHH     ", "     HSSSSSH    ", "    SSSSSSSSS   ",
        "    SSSSSSSSS   ", "     SSSSSSS    ", "    CCCCCCC     ", "   CCCCCCCCC    ",
        "   CCCCCCCCC    ", "    PPPPPPP     ", "    PPP PPP     ", "    PPP PPP     ",
        "    BBB BBB     ", "                ", "                ", "                "
    ];
    SPECIES.ELF.palette = { 'H': '#f1c40f', 'S': '#fce4c4', 'C': '#ffffff', 'P': '#27ae60', 'B': '#27ae60' };

    SPECIES.DWARF.ascii = [
        "     HHHHH      ", "    HHHHHHH     ", "    HSSSSSH     ", "    SSSSSSS     ",
        "    BBBBBBB     ", "   BBBBBBBBB    ", "   CCCCCCCCC    ", "  CCCCCCCCCCC   ",
        "   CCCCCCCCC    ", "    PPPPPPP     ", "    PPP PPP     ", "   BBB   BBB    ",
        "                ", "                ", "                ", "                "
    ];
    SPECIES.DWARF.palette = { 'H': '#bdc3c7', 'S': '#f4c542', 'B': '#e67e22', 'C': '#ffffff', 'P': '#2c3e50' };
}

function drawTileOnOffscreen(x, y, terrain) {
    const scale = gameState.currentRenderScale;
    const cx = x * scale;
    const cy = y * scale;
    const octx = gameState.offscreenCtx;

    octx.fillStyle = COLORS[terrain];
    octx.fillRect(cx, cy, scale, scale);

    if (terrain === TERRAIN.FOREST) {
        // Draw 2x2 tiles for larger trees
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

// NEW: WorldBox-style Building Generator
function drawBuildingOnOffscreen(x, y, kingdomColor) {
    const scale = gameState.currentRenderScale;
    const cx = x * scale;
    const cy = y * scale;
    const octx = gameState.offscreenCtx;
    
    // We draw a 3x3 tile footprint
    const size = scale * 3;

    // 1. Drop Shadow
    octx.fillStyle = 'rgba(0,0,0,0.4)';
    octx.fillRect(cx + 2, cy + 2, size, size);

    // 2. Base / Walls (Stone/Wood)
    octx.fillStyle = '#8b5a2b'; // Wood brown
    octx.fillRect(cx, cy, size, size);
    
    // Wall details (vertical planks)
    octx.fillStyle = '#6b4423';
    for(let i=0; i<size; i+=scale) {
        octx.fillRect(cx + i, cy, 1, size);
    }

    // 3. Roof (Triangle using Kingdom Color)
    octx.fillStyle = kingdomColor;
    octx.beginPath();
    octx.moveTo(cx - 4, cy); // Top left overhang
    octx.lineTo(cx + size/2, cy - size/2); // Peak
    octx.lineTo(cx + size + 4, cy); // Top right overhang
    octx.closePath();
    octx.fill();

    // Roof shading (darker side)
    octx.fillStyle = 'rgba(0,0,0,0.2)';
    octx.beginPath();
    octx.moveTo(cx + size/2, cy - size/2);
    octx.lineTo(cx + size + 4, cy);
    octx.lineTo(cx + size/2, cy + size/2); // inner point
    octx.closePath();
    octx.fill();

    // 4. Door
    octx.fillStyle = '#111';
    octx.fillRect(cx + size/2 - scale/4, cy + size - scale, scale/2, scale);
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
    generateSpeciesTemplates(); // <-- CRITICAL: Loads the new unit templates

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            drawTileOnOffscreen(x, y, gameState.mapData[y * size + x]);
        }
    }

    targetCamera.x = (canvas.width / 2) - (size / 2 * targetCamera.zoom);
    targetCamera.y = (canvas.height / 2) - (size / 2 * targetCamera.zoom);
    camera.x = targetCamera.x; camera.y = targetCamera.y; camera.zoom = targetCamera.zoom;
}