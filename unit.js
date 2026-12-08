class Unit {
    constructor(x, y, kingdom) {
        this.x = x + (Math.random() - 0.5) * 2;
        this.y = y + (Math.random() - 0.5) * 2;
        this.kingdom = kingdom; 
        this.gender = Math.random() > 0.5 ? 'male' : 'female';
        
        this.state = 'IDLE';
        this.path = [];
        this.targetTree = null;
        this.chopTimer = 0;
        
        this.renderX = this.x;
        this.renderY = this.y;
        this.facingRight = true;
        this.walkCycle = 0;
        this.isMoving = false;
    }

    update(dt) {
        if (dt === 0) return; 

        this.isMoving = false;

        switch (this.state) {
            case 'IDLE':
                this.findTree();
                break;
            case 'TO_TREE':
                if (this.moveAlongPath(dt)) {
                    this.state = 'CHOPPING';
                    this.chopTimer = 2.0; 
                }
                break;
            case 'CHOPPING':
                this.chopTimer -= (dt / 60); 
                if (this.chopTimer <= 0) {
                    this.chopTree();
                    this.state = 'TO_BASE';
                    this.path = Pathfinder.findPath(Math.floor(this.x), Math.floor(this.y), this.kingdom.x, this.kingdom.y) || [];
                }
                break;
            case 'TO_BASE':
                if (this.moveAlongPath(dt) || this.path.length === 0) {
                    let woodGained = 10;
                    const terrain = gameState.mapData[Math.floor(this.y) * gameState.mapWidth + Math.floor(this.x)];
                    if (this.kingdom.species.boostType === 'wood' && terrain === this.kingdom.species.boostBiome) woodGained = 20;
                    
                    this.kingdom.wood += woodGained;
                    if (gameState.selectedKingdomId === this.kingdom.id) updateKingdomUI(this.kingdom);
                    this.state = 'IDLE';
                }
                break;
        }

        // Smooth camera-following visual position
        this.renderX += (this.x - this.renderX) * 0.2;
        this.renderY += (this.y - this.renderY) * 0.2;

        if (this.isMoving) {
            this.walkCycle += dt * 0.4; 
        } else {
            this.walkCycle = 0;
        }
    }

    findTree() {
        for (let radius = 1; radius < 20; radius++) {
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
        this.isMoving = true;
        
        // Increased speed so they don't look frozen
        const speed = 0.05; 
        const distanceToMove = speed * dt;

        const nextStep = this.path[0];
        const dx = nextStep.x - this.x;
        const dy = nextStep.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist <= distanceToMove) {
            this.x = nextStep.x; this.y = nextStep.y;
            this.path.shift();
        } else {
            this.x += (dx / dist) * distanceToMove;
            this.y += (dy / dist) * distanceToMove;
        }
        if (Math.abs(dx) > 0.01) this.facingRight = dx > 0;
        return this.path.length === 0;
    }

    draw(ctx) {
        const sprite = this.kingdom.unitSprites[this.gender];
        if (!sprite) return;
        
        // The walking animation (bobbing up and down)
        let bob = Math.sin(this.walkCycle * Math.PI) * 0.15;
        
        ctx.save();
        ctx.translate(this.renderX, this.renderY + bob);
        if (!this.facingRight) ctx.scale(-1, 1);
        
        // DRAW SPRITE LARGER: Scale it up to 1.8x1.8 tiles so details are visible
        ctx.drawImage(sprite, -0.9, -1.5, 1.8, 1.8);
        
        ctx.restore();
    }
}