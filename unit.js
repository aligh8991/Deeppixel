class Unit {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.state = 'IDLE';
        this.path = [];
        this.targetTree = null;
        this.chopTimer = 0;
        
        // Rendering position interpolation
        this.renderX = x;
        this.renderY = y;
    }

    update() {
        switch (this.state) {
            case 'IDLE':
                this.findTree();
                break;
                
            case 'TO_TREE':
                if (this.moveAlongPath()) {
                    this.state = 'CHOPPING';
                    this.chopTimer = 60; // 60 frames (approx 1 sec)
                }
                break;
                
            case 'CHOPPING':
                this.chopTimer--;
                if (this.chopTimer <= 0) {
                    this.chopTree();
                    this.state = 'TO_BASE';
                    // Find path back to base
                    this.path = Pathfinder.findPath(this.x, this.y, gameState.baseX, gameState.baseY) || [];
                }
                break;

            case 'TO_BASE':
                if (this.moveAlongPath() || this.path.length === 0) {
                    // Reached base (or couldn't find path, drop off anyway)
                    gameState.wood++;
                    document.getElementById('wood-count').innerText = `Wood: ${gameState.wood}`;
                    this.state = 'IDLE';
                }
                break;
        }

        // Smooth rendering lerp
        this.renderX += (this.x - this.renderX) * 0.2;
        this.renderY += (this.y - this.renderY) * 0.2;
    }

    findTree() {
        // Simple search: Look for nearest forest within 50 tiles
        for (let radius = 1; radius < 50; radius++) {
            for (let dy = -radius; dy <= radius; dy++) {
                for (let dx = -radius; dx <= radius; dx++) {
                    const nx = this.x + dx;
                    const ny = this.y + dy;
                    if (nx >= 0 && nx < gameState.mapWidth && ny >= 0 && ny < gameState.mapHeight) {
                        if (gameState.mapData[ny * gameState.mapWidth + nx] === TERRAIN.FOREST) {
                            const path = Pathfinder.findPath(this.x, this.y, nx, ny);
                            if (path && path.length > 0) {
                                this.path = path;
                                this.targetTree = { x: nx, y: ny };
                                this.state = 'TO_TREE';
                                return;
                            }
                        }
                    }
                }
            }
        }
    }

    chopTree() {
        if (this.targetTree) {
            const idx = this.targetTree.y * gameState.mapWidth + this.targetTree.x;
            // Change forest to grass
            gameState.mapData[idx] = TERRAIN.GRASS;
            
            // Update offscreen canvas immediately for that tile
            gameState.offscreenCtx.fillStyle = COLORS[TERRAIN.GRASS];
            gameState.offscreenCtx.fillRect(this.targetTree.x, this.targetTree.y, 1, 1);
            
            this.targetTree = null;
        }
    }

    moveAlongPath() {
        if (this.path.length === 0) return true;

        const nextStep = this.path[0];
        // Move slowly (e.g., 1 tile every 10 frames)
        if (Math.random() < 0.1) { 
            this.x = nextStep.x;
            this.y = nextStep.y;
            this.path.shift();
        }

        return this.path.length === 0;
    }

    draw(ctx) {
        ctx.fillStyle = COLORS['UNIT'];
        // Draw unit as a 1x1 pixel (will scale with zoom)
        // Offset by 0.5 to center it in the tile
        ctx.fillRect(this.renderX + 0.25, this.renderY + 0.25, 0.5, 0.5);
    }
}