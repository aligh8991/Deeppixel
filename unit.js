class Unit {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.state = 'IDLE';
        this.path = [];
        this.targetTree = null;
        this.chopTimer = 0;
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
                    this.chopTimer = 60; 
                }
                break;
            case 'CHOPPING':
                this.chopTimer--;
                if (this.chopTimer <= 0) {
                    this.chopTree();
                    this.state = 'TO_BASE';
                    this.path = Pathfinder.findPath(this.x, this.y, gameState.baseX, gameState.baseY) || [];
                }
                break;
            case 'TO_BASE':
                if (this.moveAlongPath() || this.path.length === 0) {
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
            gameState.mapData[idx] = TERRAIN.GRASS;
            
            gameState.offscreenCtx.fillStyle = COLORS[TERRAIN.GRASS];
            gameState.offscreenCtx.fillRect(this.targetTree.x, this.targetTree.y, 1, 1);
            
            this.targetTree = null;
        }
    }

    moveAlongPath() {
        if (this.path.length === 0) return true;
        const nextStep = this.path[0];
        if (Math.random() < 0.15) { // Slightly faster movement
            this.x = nextStep.x;
            this.y = nextStep.y;
            this.path.shift();
        }
        return this.path.length === 0;
    }

    draw(ctx) {
        ctx.fillStyle = COLORS['UNIT'];
        // Draw as a 1x1 block so it's visible when zoomed out
        ctx.fillRect(this.renderX, this.renderY, 1, 1);
    }
}