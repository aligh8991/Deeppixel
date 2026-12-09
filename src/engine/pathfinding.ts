// src/engine/pathfinding.ts
interface Node {
  x: number;
  y: number;
  g: number; // Cost from start
  h: number; // Heuristic cost to end
  f: number; // Total cost
  parent: Node | null;
}

export function findPath(
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  mapData: Uint8Array,
  mapSize: number
): { x: number, y: number }[] | null {
  
  const openList: Node[] = [];
  const closedList = new Set<string>();

  const startNode: Node = { x: Math.floor(startX), y: Math.floor(startY), g: 0, h: 0, f: 0, parent: null };
  const targetNode: Node = { x: Math.floor(targetX), y: Math.floor(targetY), g: 0, h: 0, f: 0, parent: null };

  startNode.h = Math.abs(startNode.x - targetNode.x) + Math.abs(startNode.y - targetNode.y);
  startNode.f = startNode.h;
  openList.push(startNode);

  const getNeighbors = (node: Node) => {
    const neighbors: { x: number, y: number }[] = [];
    const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // 4-way movement

    for (let [dx, dy] of dirs) {
      const nx = node.x + dx;
      const ny = node.y + dy;

      if (nx >= 0 && nx < mapSize && ny >= 0 && ny < mapSize) {
        const terrain = mapData[ny * mapSize + nx];
        // Can only walk on Sand(2), Grass(3), Forest(4)
        if (terrain >= 2 && terrain <= 4) {
          neighbors.push({ x: nx, y: ny });
        }
      }
    }
    return neighbors;
  };

  while (openList.length > 0) {
    // Find lowest f cost
    let currentNodeIndex = 0;
    for (let i = 1; i < openList.length; i++) {
      if (openList[i].f < openList[currentNodeIndex].f) {
        currentNodeIndex = i;
      }
    }

    const currentNode = openList[currentNodeIndex];

    // Found target
    if (currentNode.x === targetNode.x && currentNode.y === targetNode.y) {
      let curr: Node | null = currentNode;
      const path: { x: number, y: number }[] = [];
      while (curr) {
        path.push({ x: curr.x, y: curr.y });
        curr = curr.parent;
      }
      return path.reverse();
    }

    openList.splice(currentNodeIndex, 1);
    closedList.add(`${currentNode.x},${currentNode.y}`);

    const neighbors = getNeighbors(currentNode);
    for (let neighbor of neighbors) {
      if (closedList.has(`${neighbor.x},${neighbor.y}`)) continue;

      const gScore = currentNode.g + 1;
      let gScoreIsBest = false;
      let existingNode = openList.find(n => n.x === neighbor.x && n.y === neighbor.y);

      if (!existingNode) {
        existingNode = { x: neighbor.x, y: neighbor.y, g: 0, h: 0, f: 0, parent: null };
        openList.push(existingNode);
        gScoreIsBest = true;
      } else if (gScore < existingNode.g) {
        gScoreIsBest = true;
      }

      if (gScoreIsBest) {
        existingNode.parent = currentNode;
        existingNode.g = gScore;
        existingNode.h = Math.abs(existingNode.x - targetNode.x) + Math.abs(existingNode.y - targetNode.y);
        existingNode.f = existingNode.g + existingNode.h;
      }
    }
  }

  return null; // No path found
}