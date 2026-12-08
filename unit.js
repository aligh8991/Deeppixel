class Unit {
    constructor(x, y) {
        this.x = x + (Math.random() - 0.5) * 1.5;
        this.y = y + (Math.random() - 0.5) * 1.5;
        this.state = 'IDLE';
        this.path = [];
        this.targetTree = null;
        this.chopTimer = 0;
        
        this.renderX = this.x;
        this.renderY = this.y;
        this.moveCooldown = 0;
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
                    this.path = Pathfinder.findPath(Math.floor(this.x), Math.floor(this.y), gameState.baseX, gameState.baseY) || [];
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

        this.renderX += (this.x - this.renderX) * 0.15;
        this.renderY += (this.y - this.renderY) * 0.15;
    }

    findTree() {
        for (let radius = 1; radius < 30; radius++) {
            for (let dy = -radius; dy <= radius; dy++) {
                for (let dx = -radius; dx <= radius; dx++) {
                    const nx = Math.floor(this.x) + dx;
                    const ny = Math.floor(this.y) + dy;
                    if (nx >= 0 && nx < gameState.mapWidth && ny >= 0 && ny < gameState.mapHeight) {
                        if (gameState.mapData[ny * gameState.mapWidth + nx] === TERRAIN.FOREST) {
                            const path = Pathfinder.findPath(Math.floor(this.x), Math.floor(this.y), nx, ny);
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
            
            // Redraw the tile on the offscreen canvas
            gameState.offscreenCtx.fillStyle = COLORS[TERRAIN.GRASS];
            gameState.offscreenCtx.fillRect(this.targetTree.x, this.targetTree.y, 1, 1);
            
            this.targetTree = null;
        }
    }

    moveAlongPath() {
        if (this.path.length === 0) return true;
        if (this.moveCooldown > 0) {
            this.moveCooldown--;
        } else {
            const nextStep = this.path[0];
            const dx = nextStep.x - this.x;
            const dy = nextStep.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 0.1) {
                this.x = nextStep.x; this.y = nextStep.y;
                this.path.shift();
            } else {
                this.x += (dx / dist) * 0.1;
                this.y += (dy / dist) * 0.1;
            }
        }
        return this.path.length === 0;
    }

    draw(ctx) {
        if (gameState.spriteUnit) {
            // Draw the character sprite, centered on its tile
            ctx.drawImage(gameState.spriteUnit, this.renderX - 0.5, this.renderY - 0.5, 1, 1);
        } else {
            // Fallback to pixel if sprite fails to load
            ctx.fillStyle = COLORS['UNIT_OUTLINE'];
            ctx.fillRect(this.renderX - 0.1, this.renderY - 0.1, 1.2, 1.2);
            ctx.fillStyle = COLORS['UNIT'];
            ctx.fillRect(this.renderX, this.renderY, 1, 1);
        }
    }
}