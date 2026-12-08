class Pathfinder {
    static findPath(startX, startY, targetX, targetY) {
        const w = gameState.mapWidth;
        const h = gameState.mapHeight;
        const data = gameState.mapData;

        // If target is water or mountain, no path
        const targetTerrain = data[targetY * w + targetX];
        if (targetTerrain === TERRAIN.DEEP_WATER || targetTerrain === TERRAIN.SHALLOW_WATER || targetTerrain === TERRAIN.MOUNTAIN) {
            return null;
        }

        // Nodes
        const openList = [];
        const closedList = new Set();
        const cameFrom = new Map();

        const startNode = { x: startX, y: startY, g: 0, f: 0, h: 0 };
        openList.push(startNode);
        const startKey = `${startX},${startY}`;
        
        const gScore = new Map();
        gScore.set(startKey, 0);
        
        const fScore = new Map();
        fScore.set(startKey, this.heuristic(startX, startY, targetX, targetY));

        while (openList.length > 0) {
            // Get lowest fScore
            let currentIdx = 0;
            for (let i = 1; i < openList.length; i++) {
                if (openList[i].f < openList[currentIdx].f) currentIdx = i;
            }
            
            const current = openList[currentIdx];
            const currentKey = `${current.x},${current.y}`;

            if (current.x === targetX && current.y === targetY) {
                // Path found, reconstruct
                let path = [];
                let temp = currentKey;
                while (cameFrom.has(temp)) {
                    const [px, py] = temp.split(',').map(Number);
                    path.push({ x: px, y: py });
                    temp = cameFrom.get(temp);
                }
                return path.reverse();
            }

            openList.splice(currentIdx, 1);
            closedList.add(currentKey);

            const neighbors = this.getNeighbors(current.x, current.y);
            for (let neighbor of neighbors) {
                const neighborKey = `${neighbor.x},${neighbor.y}`;
                if (closedList.has(neighborKey)) continue;

                const tentativeG = gScore.get(currentKey) + 1; // Assume cost is 1

                if (!gScore.has(neighborKey) || tentativeG < gScore.get(neighborKey)) {
                    cameFrom.set(neighborKey, currentKey);
                    gScore.set(neighborKey, tentativeG);
                    fScore.set(neighborKey, tentativeG + this.heuristic(neighbor.x, neighbor.y, targetX, targetY));
                    
                    if (!openList.some(n => n.x === neighbor.x && n.y === neighbor.y)) {
                        openList.push({ x: neighbor.x, y: neighbor.y, f: fScore.get(neighborKey) });
                    }
                }
            }
            // Fail-safe to prevent freezing
            if (closedList.size > 2000) return null; 
        }
        return null; // No path
    }

    static heuristic(x1, y1, x2, y2) {
        // Manhattan distance
        return Math.abs(x1 - x2) + Math.abs(y1 - y2);
    }

    static getNeighbors(x, y) {
        const w = gameState.mapWidth;
        const h = gameState.mapHeight;
        const data = gameState.mapData;
        const neighbors = [];
        
        const dirs = [
            { dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 }
        ];

        for (let d of dirs) {
            const nx = x + d.dx;
            const ny = y + d.dy;
            if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                const terrain = data[ny * w + nx];
                // Can walk on land
                if (terrain !== TERRAIN.DEEP_WATER && terrain !== TERRAIN.SHALLOW_WATER && terrain !== TERRAIN.MOUNTAIN) {
                    neighbors.push({ x: nx, y: ny });
                }
            }
        }
        return neighbors;
    }
}