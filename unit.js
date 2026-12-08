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

    update(dt) {
        // dt is delta time (multiplier based on 60fps and timeScale)
        if (dt === 0) return; // Paused

        switch (this.state) {
            case 'IDLE':
                this.findTree();
                break;
            case 'TO_TREE':
                if (this.moveAlongPath(dt)) {
                    this.state = 'CHOPPING';
                    this.chopTimer = 1.0; // 1 second
                }
                break;
            case 'CHOPPING':
                this.chopTimer -= (dt / 60); // subtract delta time
                if (this.chopTimer <= 0) {
                    this.chopTree();
                    this.state = 'TO_BASE';
                    this.path = Pathfinder.findPath(Math.floor(this.x), Math.floor(this.y), gameState.baseX, gameState.baseY) || [];
                }
                break;
            case 'TO_BASE':
                if (this.moveAlongPath(dt) || this.path.length === 0) {
                    gameState.wood++;
                    document.getElementById('wood-count').innerText = `Wood: ${gameState.wood}`;
                    this.state = 'IDLE';
                }
                break;
        }

        // Smooth visual interpolation is independent of simulation speed
        this.renderX += (this.x - this.renderX) * 0.2;
        this.renderY += (this.y - this.renderY) * 0.2;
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
            drawTileOnOffscreen(this.targetTree.x, this.targetTree.y, TERRAIN.GRASS);
            this.targetTree = null;
        }
    }

    moveAlongPath(dt) {
        if (this.path.length === 0) return true;
        
        // Move 1.5 tiles per second (normalized to 60fps)
        const speed = 0.025; 
        const distanceToMove = speed * dt;

        const nextStep = this.path[0];
        const dx = nextStep.x - this.x;
        const dy = nextStep.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist <= distanceToMove) {
            this.x = nextStep.x; 
            this.y = nextStep.y;
            this.path.shift();
        } else {
            this.x += (dx / dist) * distanceToMove;
            this.y += (dy / dist) * distanceToMove;
        }
        
        return this.path.length === 0;
    }

    draw(ctx) {
        if (gameState.spriteUnit) {
            ctx.drawImage(gameState.spriteUnit, this.renderX - 0.5, this.renderY - 0.5, 1, 1);
        }
    }
}