class Unit {
    constructor(x, y, kingdom) {
        this.x = x + (Math.random() - 0.5) * 2;
        this.y = y + (Math.random() - 0.5) * 2;
        this.kingdom = kingdom; // Reference to the Kingdom object
        
        this.state = 'IDLE';
        this.path = [];
        this.targetTree = null;
        this.chopTimer = 0;
        
        this.renderX = this.x;
        this.renderY = this.y;
        this.facingRight = true;
        this.animTimer = 0;
    }

    update(dt) {
        if (dt === 0) return; 

        switch (this.state) {
            case 'IDLE':
                this.findTree();
                break;
            case 'TO_TREE':
                if (this.moveAlongPath(dt)) {
                    this.state = 'CHOPPING';
                    this.chopTimer = 1.0; 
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
                    // Resource bonus based on biome
                    let woodGained = 10;
                    const terrain = gameState.mapData[Math.floor(this.y) * gameState.mapWidth + Math.floor(this.x)];
                    
                    if (this.kingdom.species.boostType === 'wood' && terrain === this.kingdom.species.boostBiome) {
                        woodGained = 20; // Elf boost
                    }
                    
                    this.kingdom.wood += woodGained;
                    
                    if (gameState.selectedKingdomId === this.kingdom.id) {
                        updateKingdomUI(this.kingdom);
                    }
                    
                    this.state = 'IDLE';
                }
                break;
        }

        this.animTimer += dt;
        this.renderX += (this.x - this.renderX) * 0.2;
        this.renderY += (this.y - this.renderY) * 0.2;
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
        
        const speed = 0.03; // Slightly faster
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
        if (!gameState.spriteUnit) return;
        
        let bob = 0;
        if (this.state === 'TO_TREE' || this.state === 'TO_BASE') {
            bob = Math.sin(this.animTimer * 0.5) * 0.1;
        }
        
        ctx.save();
        ctx.translate(this.renderX, this.renderY + bob);
        if (!this.facingRight) ctx.scale(-1, 1);
        
        // Draw base sprite (white/grey)
        ctx.drawImage(gameState.spriteUnit, -0.5, -0.8, 1, 1);
        
        // Draw Kingdom Color tint (multiply blend mode handles this beautifully)
        // Note: To do this in canvas, we can draw a colored rect over the shirt area, 
        // but a simpler way for pixel art is to tint the whole sprite slightly or just draw an outline.
        // For this prototype, we'll draw a colored dot below them to represent their kingdom.
        ctx.fillStyle = this.kingdom.color;
        ctx.fillRect(-0.2, 0.2, 0.4, 0.2);
        
        ctx.restore();
    }
}