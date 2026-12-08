class Unit {
    constructor(x, y, kingdom) {
        this.x = x + (Math.random() - 0.5) * 2;
        this.y = y + (Math.random() - 0.5) * 2;
        this.kingdom = kingdom; 
        this.gender = Math.random() > 0.5 ? 'male' : 'female';
        
        this.state = 'IDLE';
        this.path = [];
        this.targetTree = null;
        this.enemyTarget = null;
        this.chopTimer = 0;
        
        this.health = this.kingdom.species.baseHealth;
        this.maxHealth = this.kingdom.species.baseHealth;
        
        this.renderX = this.x;
        this.renderY = this.y;
        this.facingRight = true;
        this.walkCycle = 0;
        this.isMoving = false;
        
        this.isDead = false;
    }

    update(dt, allUnits) {
        if (dt === 0 || this.isDead) return; 
        this.isMoving = false;

        // Combat Check
        if (this.state !== 'COMBAT' && this.state !== 'CHOPPING') {
            this.findEnemy(allUnits);
        }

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
                    this.kingdom.wood += 10;
                    this.state = 'IDLE';
                }
                break;
                
            // PHASE 3 COMBAT
            case 'TO_ENEMY':
                if (!this.enemyTarget || this.enemyTarget.isDead) {
                    this.state = 'IDLE';
                    this.enemyTarget = null;
                    break;
                }
                // If close enough, attack
                const dist = Math.hypot(this.enemyTarget.x - this.x, this.enemyTarget.y - this.y);
                if (dist < 1.5) {
                    this.state = 'COMBAT';
                } else {
                    // Move towards enemy
                    this.path = [{x: this.enemyTarget.x, y: this.enemyTarget.y}];
                    this.moveAlongPath(dt);
                }
                break;
                
            case 'COMBAT':
                if (!this.enemyTarget || this.enemyTarget.isDead) {
                    this.state = 'IDLE';
                    this.enemyTarget = null;
                    break;
                }
                // Deal damage
                this.enemyTarget.health -= this.kingdom.species.baseDamage * (dt / 60);
                if (this.enemyTarget.health <= 0) {
                    this.enemyTarget.isDead = true;
                    this.enemyTarget = null;
                    this.state = 'IDLE';
                }
                break;
        }

        this.renderX += (this.x - this.renderX) * 0.2;
        this.renderY += (this.y - this.renderY) * 0.2;

        if (this.isMoving) this.walkCycle += dt * 0.4; 
        else this.walkCycle = 0;
    }

    findEnemy(allUnits) {
        for (let other of allUnits) {
            if (other.kingdom.id !== this.kingdom.id && !other.isDead) {
                const dist = Math.hypot(other.x - this.x, other.y - this.y);
                if (dist < 8) { // Aggro range
                    this.enemyTarget = other;
                    this.state = 'TO_ENEMY';
                    return;
                }
            }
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
        
        const speed = 0.05; 
        const distanceToMove = speed * dt;

        const nextStep = this.path[0];
        const dx = nextStep.x - this.x;
        const dy = nextStep.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist <= distanceToMove) {
            this.x = nextStep.x; this.y = nextStep.y;
            if(this.state === 'TO_ENEMY') this.path = []; // Don't pop if we're chasing
            else this.path.shift();
        } else {
            this.x += (dx / dist) * distanceToMove;
            this.y += (dy / dist) * distanceToMove;
        }
        if (Math.abs(dx) > 0.01) this.facingRight = dx > 0;
        return this.path.length === 0;
    }

    draw(ctx) {
        if (this.isDead) return;
        const sprite = this.kingdom.unitSprites[this.gender];
        if (!sprite) return;
        
        let bob = Math.sin(this.walkCycle * Math.PI) * 0.1;
        
        ctx.save();
        ctx.translate(this.renderX, this.renderY + bob);
        if (!this.facingRight) ctx.scale(-1, 1);
        
        ctx.drawImage(sprite, -0.5, -1.0, 1, 1);
        
        // Health bar if damaged
        if (this.health < this.maxHealth) {
            ctx.fillStyle = '#f00';
            ctx.fillRect(-0.5, -1.2, 1, 0.15);
            ctx.fillStyle = '#0f0';
            ctx.fillRect(-0.5, -1.2, 1 * (this.health / this.maxHealth), 0.15);
        }
        
        ctx.restore();
    }
}