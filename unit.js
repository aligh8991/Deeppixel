class Unit {
    constructor(data) {
        this.data = data;
        this.path = [];
        this.state = 'IDLE';
        this.targetNode = null;
        this.enemyTarget = null;
        
        this.isMoving = false;
        this.walkCycle = 0;
        this.renderX = data.x;
        this.renderY = data.y;
        this.facingRight = true;
        this.chopTimer = undefined;
        
        const maxHealth = getModifiedStat(100, 'maxHealth', data.speciesId, []);
        this.data.maxHealth = maxHealth;
        this.data.health = maxHealth;
    }

    update(dt, manager) {
        if (dt === 0 || this.data.isDead) return;
        
        this.data.hunger += 0.05 * dt; 
        this.data.thinkCooldown -= dt;

        // --- 1. NEURON SCORER (Utility AI) ---
        if (this.state === 'IDLE' && this.data.thinkCooldown <= 0) {
            this.decideAction(manager);
        }

        // --- 2. STATE MACHINE ---
        switch (this.state) {
            case 'SEEK_FOOD':
                if (this.data.hunger > 80) {
                    const k = manager.getKingdom(this.data.kingdomId);
                    if (k) {
                        this.path = [{x: k.capitalX, y: k.capitalY}];
                        if (this.moveAlongPath(dt)) {
                            this.data.hunger = 0;
                            this.state = 'IDLE';
                        }
                    }
                } else {
                    this.state = 'IDLE'; 
                }
                break;

            case 'GATHER_WOOD':
                if (!this.targetNode) {
                    this.targetNode = manager.findNearestTree(this);
                    if (this.targetNode) {
                        this.path = Pathfinder.findPath(Math.floor(this.data.x), Math.floor(this.data.y), this.targetNode.x, this.targetNode.y) || [];
                    } else {
                        this.state = 'IDLE'; 
                        this.data.thinkCooldown = 60; // Wait 1 second before trying to find another tree
                        break;
                    }
                }
                
                if (this.moveAlongPath(dt)) {
                    if (this.chopTimer === undefined) this.chopTimer = 2.0;
                    this.chopTimer -= dt / 60;
                    
                    if (this.chopTimer <= 0) {
                        const idx = this.targetNode.y * gameState.mapWidth + this.targetNode.x;
                        gameState.mapData[idx] = TERRAIN.GRASS;
                        drawTileOnOffscreen(this.targetNode.x, this.targetNode.y, TERRAIN.GRASS);
                        
                        const woodGained = getModifiedStat(10, 'woodGather', this.data.speciesId, []);
                        const k = manager.getKingdom(this.data.kingdomId);
                        if (k) k.wood += woodGained;
                        
                        this.targetNode = null;
                        this.chopTimer = undefined;
                        this.state = 'IDLE';
                    }
                }
                break;

            case 'TO_ENEMY':
                if (!this.enemyTarget || this.enemyTarget.data.isDead) {
                    this.enemyTarget = null;
                    this.state = 'IDLE';
                    break;
                }
                
                const dist = Math.hypot(this.enemyTarget.data.x - this.data.x, this.enemyTarget.data.y - this.data.y);
                if (dist < 1.5) {
                    this.state = 'COMBAT';
                } else {
                    const dx = this.enemyTarget.data.x - this.data.x;
                    const dy = this.enemyTarget.data.y - this.data.y;
                    const len = Math.hypot(dx, dy);
                    const speed = getModifiedStat(0.05, 'speed', this.data.speciesId, []);
                    
                    this.data.x += (dx / len) * speed * dt;
                    this.data.y += (dy / len) * speed * dt;
                    this.isMoving = true;
                }
                break;

            case 'COMBAT':
                if (!this.enemyTarget || this.enemyTarget.data.isDead) {
                    this.enemyTarget = null;
                    this.state = 'IDLE';
                    break;
                }
                
                const dmg = getModifiedStat(10, 'damage', this.data.speciesId, []);
                this.enemyTarget.data.health -= dmg * (dt / 60);
                
                if (this.enemyTarget.data.health <= 0) {
                    this.enemyTarget.data.isDead = true;
                    this.enemyTarget = null;
                    this.state = 'IDLE';
                }
                break;
        }

        this.renderX += (this.data.x - this.renderX) * 0.2;
        this.renderY += (this.data.y - this.renderY) * 0.2;

        if (this.isMoving) this.walkCycle += dt * 0.4;
        else this.walkCycle = 0;
    }

    decideAction(manager) {
        this.isMoving = false;
        
        let scores = {
            'GATHER_WOOD': 10,
            'SEEK_FOOD': 0,
            'FIGHT': 0
        };

        if (this.data.hunger > 50) scores['SEEK_FOOD'] = this.data.hunger * 2;

        const enemy = manager.findNearestEnemy(this);
        if (enemy) {
            scores['FIGHT'] = 500; 
            this.enemyTarget = enemy;
        }

        let bestAction = 'IDLE';
        let bestScore = 0;
        for (let action in scores) {
            if (scores[action] > bestScore) {
                bestScore = scores[action];
                bestAction = action;
            }
        }

        if (bestAction === 'FIGHT') this.state = 'TO_ENEMY';
        else if (bestAction === 'SEEK_FOOD') this.state = 'SEEK_FOOD';
        else if (bestAction === 'GATHER_WOOD') this.state = 'GATHER_WOOD';
    }

    moveAlongPath(dt) {
        if (this.path.length === 0) return true;
        this.isMoving = true;
        
        const speed = getModifiedStat(0.05, 'speed', this.data.speciesId, []);
        const distToMove = speed * dt;
        const next = this.path[0];
        const dx = next.x - this.data.x;
        const dy = next.y - this.data.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= distToMove) {
            this.data.x = next.x;
            this.data.y = next.y;
            this.path.shift();
        } else {
            this.data.x += (dx / dist) * distToMove;
            this.data.y += (dy / dist) * distToMove;
            if (Math.abs(dx) > 0.01) this.facingRight = dx > 0;
        }
        return this.path.length === 0;
    }

    draw(ctx) {
        if (this.data.isDead) return;
        
        const k = simManager.getKingdom(this.data.kingdomId);
        if (!k) return;
        
        const sprite = gameState.speciesSprites[this.data.speciesId][this.data.gender];
        if (!sprite) return;
        
        let bob = Math.sin(this.walkCycle * Math.PI) * 0.1;
        
        ctx.save();
        ctx.translate(this.renderX, this.renderY + bob);
        if (!this.facingRight) ctx.scale(-1, 1);
        
        ctx.drawImage(sprite, -0.5, -1.0, 1, 1);
        
        if (this.data.health < this.data.maxHealth) {
            ctx.fillStyle = '#f00';
            ctx.fillRect(-0.5, -1.2, 1, 0.15);
            ctx.fillStyle = '#0f0';
            ctx.fillRect(-0.5, -1.2, 1 * (this.data.health / this.data.maxHealth), 0.15);
        }
        
        ctx.fillStyle = k.color;
        ctx.fillRect(-0.3, 0.8, 0.6, 0.1);
        
        ctx.restore();
    }
}