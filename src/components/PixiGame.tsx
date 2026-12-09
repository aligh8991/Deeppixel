import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';

interface PixiGameProps {
  worker: Worker | null;
}

// --- PROCEDURAL PIXEL ART GENERATOR ---
const createSprite = (ascii: string[], palette: Record<string, string>) => {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;
  
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const char = ascii[y]?.[x];
      if (char && palette[char]) {
        ctx.fillStyle = palette[char];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return canvas;
};

const TREE_ASCII = [
  "                ",
  "       G        ",
  "      GGG       ",
  "     GGGGG      ",
  "    GGGGGGG     ",
  "   GGGGGGGGG    ",
  "  GGGGGGGGGGG   ",
  " GGGGGGGGGGGGG  ",
  "GGGGGGGGGGGGGGG ",
  "  GGGGGGGGGGG   ",
  "   GGGGGGGGG    ",
  "    GGGGGGG     ",
  "       T        ",
  "       T        ",
  "       T        ",
  "                "
];
const TREE_PALETTE = { 'G': '#2a5c2a', 'T': '#4a3b2c' };

const HOUSE_ASCII = [
  "                ",
  "       R        ",
  "      RRR       ",
  "     RRRRR      ",
  "    RRRRRRR     ",
  "   RRRRRRRRR    ",
  "  RRRRRRRRRRR   ",
  " RRRRRRRRRRRRR  ",
  " WWWWWWWWWWWWW  ",
  " W W W W W W W  ",
  " W W W W W W W  ",
  " WWWWWWWWWWWWW  ",
  " WWWW D WWWWWW  ",
  " WWWW D WWWWWW  ",
  " WWWW D WWWWWW  ",
  " WWWWWWWWWWWWW  "
];
const HOUSE_PALETTE = { 'R': '#d35400', 'W': '#8b5a2b', 'D': '#111111' };

const UNIT_ASCII = [
  "                ",
  "                ",
  "       H        ",
  "      HHH       ",
  "      HHH       ",
  "       B        ",
  "      BBB       ",
  "     BBBBB      ",
  "     BBBBB      ",
  "     BBBBB      ",
  "      BBB       ",
  "      B B       ",
  "      B B       ",
  "     BB BB      ",
  "                ",
  "                "
];

const PixiGame = ({ worker }: PixiGameProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const worldContainerRef = useRef<PIXI.Container | null>(null);
  
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapTextureRef = useRef<PIXI.Texture | null>(null);
  
  const unitGraphics = useRef<Map<number, PIXI.Sprite>>(new Map());
  const buildingGraphics = useRef<Map<number, PIXI.Sprite>>(new Map());

  useEffect(() => {
    if (!containerRef.current) return;
    const app = new PIXI.Application({ resizeTo: window, backgroundColor: 0x111111, antialias: false });
    containerRef.current.appendChild(app.view as unknown as Node);
    appRef.current = app;
    return () => app.destroy(true, { children: true });
  }, []);

  useEffect(() => {
    if (!worker || !appRef.current) return;

    worker.onmessage = (event) => {
      const { type, payload } = event.data;
      if (type === 'WORLD_GENERATED') renderMap(payload.size, payload.mapData);
      if (type === 'STATE_UPDATE') updateEntities(payload.units, payload.kingdoms);
      if (type === 'TILE_UPDATED') updateMapTile(payload.x, payload.y, payload.terrain);
    };
  }, [worker]);

  const renderMap = (size: number, mapData: Uint8Array) => {
    const app = appRef.current!;
    if (worldContainerRef.current) {
      app.stage.removeChild(worldContainerRef.current);
      worldContainerRef.current.destroy({ children: true });
    }

    const worldContainer = new PIXI.Container();
    app.stage.addChild(worldContainer);
    worldContainerRef.current = worldContainer;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    mapCanvasRef.current = canvas;

    // Base Colors
    const colors = {
      0: '#1e3a5f', 1: '#2a528a', 2: '#e3d5a5', 
      3: '#4a7c36', 4: '#4a7c36', // Grass and Forest base are same
      5: '#6b6b6b', 6: '#ffffff'
    };

    // Create Tree Sprite
    const treeCanvas = createSprite(TREE_ASCII, TREE_PALETTE);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const terrain = mapData[y * size + x];
        ctx.fillStyle = colors[terrain as keyof typeof colors] || '#000';
        ctx.fillRect(x, y, 1, 1);
        
        // Draw tree over grass if it's a forest
        if (terrain === 4) {
          ctx.drawImage(treeCanvas, x - 0.5, y - 0.5, 2, 2); 
        }
      }
    }

    const texture = PIXI.Texture.from(canvas);
    mapTextureRef.current = texture;
    
    const mapSprite = new PIXI.Sprite(texture);
    mapSprite.scale.set(4);
    worldContainer.addChild(mapSprite);

    const entityLayer = new PIXI.Container();
    entityLayer.name = 'entityLayer';
    worldContainer.addChild(entityLayer);

    worldContainer.x = window.innerWidth / 2 - (size * 4) / 2;
    worldContainer.y = window.innerHeight / 2 - (size * 4) / 2;

    setupCameraControls(app.view as HTMLCanvasElement, worldContainer);
  };

  const updateMapTile = (x: number, y: number, terrain: number) => {
    const ctx = mapCanvasRef.current?.getContext('2d');
    if (!ctx) return;

    const colors = { 0: '#1e3a5f', 1: '#2a528a', 2: '#e3d5a5', 3: '#4a7c36', 4: '#4a7c36', 5: '#6b6b6b', 6: '#ffffff' };
    
    // Clear the tile area (since trees are 2x2)
    ctx.fillStyle = colors[3]; 
    ctx.fillRect(x, y, 1, 1);
    
    if (terrain === 4) {
      const treeCanvas = createSprite(TREE_ASCII, TREE_PALETTE);
      ctx.drawImage(treeCanvas, x - 0.5, y - 0.5, 2, 2);
    }
    
    if (mapTextureRef.current) mapTextureRef.current.update();
  };

  const updateEntities = (units: any[], kingdoms: any[]) => {
    const entityLayer = worldContainerRef.current?.getChildByName('entityLayer') as PIXI.Container;
    if (!entityLayer) return;

    for (let k of kingdoms) {
      if (!buildingGraphics.current.has(k.id)) {
        const houseCanvas = createSprite(HOUSE_ASCII, { ...HOUSE_PALETTE, 'R': k.color });
        const houseTexture = PIXI.Texture.from(houseCanvas);
        const houseSprite = new PIXI.Sprite(houseTexture);
        
        // Scale up the house to be 2x2 tiles
        houseSprite.scale.set(0.5 * 4); 
        houseSprite.anchor.set(0.5);
        
        houseSprite.x = (k.baseX + 0.5) * 4;
        houseSprite.y = (k.baseY + 0.5) * 4;
        
        entityLayer.addChild(houseSprite);
        buildingGraphics.current.set(k.id, houseSprite);
      }
    }

    for (let u of units) {
      if (!unitGraphics.current.has(u.id)) {
        const unitCanvas = createSprite(UNIT_ASCII, { 'H': '#f1c40f', 'B': u.color });
        const unitTexture = PIXI.Texture.from(unitCanvas);
        const unitSprite = new PIXI.Sprite(unitTexture);
        
        unitSprite.scale.set(0.25 * 4); 
        unitSprite.anchor.set(0.5);
        
        entityLayer.addChild(unitSprite);
        unitGraphics.current.set(u.id, unitSprite);
      }

      const graphic = unitGraphics.current.get(u.id)!;
      graphic.x = (u.x + 0.5) * 4; 
      graphic.y = (u.y + 0.5) * 4;
    }
  };

  const setupCameraControls = (canvas: HTMLCanvasElement, worldContainer: PIXI.Container) => {
    // ... (Same camera controls as before, kept short for brevity) ...
    let isDragging = false; let lastX = 0; let lastY = 0; let initialPinchDistance = 0; let initialScale = 1;
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault(); 
      if (e.pointerType === 'touch') { if (e.isPrimary) { isDragging = true; lastX = e.clientX; lastY = e.clientY; } } 
      else { isDragging = true; lastX = e.clientX; lastY = e.clientY; }
    });
    canvas.addEventListener('pointermove', (e) => {
      e.preventDefault();
      if (isDragging) { worldContainer.x += e.clientX - lastX; worldContainer.y += e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; }
    });
    canvas.addEventListener('pointerup', () => isDragging = false);
    canvas.addEventListener('pointercancel', () => isDragging = false);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault(); const zoomFactor = 1.1;
      if (e.deltaY < 0) worldContainer.scale.set(worldContainer.scale.x * zoomFactor);
      else worldContainer.scale.set(worldContainer.scale.x / zoomFactor);
    }, { passive: false });
    let touchCache: { x: number, y: number, id: number }[] = [];
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault(); touchCache = Array.from(e.touches).map(t => ({ x: t.clientX, y: t.clientY, id: t.identifier }));
      if (e.touches.length === 2) {
        isDragging = false; const dx = e.touches[0].clientX - e.touches[1].clientX; const dy = e.touches[0].clientY - e.touches[1].clientY;
        initialPinchDistance = Math.sqrt(dx * dx + dy * dy); initialScale = worldContainer.scale.x;
      }
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX; const dy = e.touches[0].clientY - e.touches[1].clientY;
        const currentDistance = Math.sqrt(dx * dx + dy * dy);
        if (initialPinchDistance > 0) {
          const scaleFactor = currentDistance / initialPinchDistance; const newScale = Math.max(0.5, Math.min(initialScale * scaleFactor, 8)); 
          const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2; const centerY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          const worldX = (centerX - worldContainer.x) / worldContainer.scale.x; const worldY = (centerY - worldContainer.y) / worldContainer.scale.y;
          worldContainer.scale.set(newScale); worldContainer.x = centerX - worldX * newScale; worldContainer.y = centerY - worldY * newScale;
        }
      } else if (e.touches.length === 1) {
        const touch = e.touches[0]; const prevTouch = touchCache.find(t => t.id === touch.identifier);
        if (prevTouch) { worldContainer.x += touch.clientX - prevTouch.x; worldContainer.y += touch.clientY - prevTouch.y; }
      }
      touchCache = Array.from(e.touches).map(t => ({ x: t.clientX, y: t.clientY, id: t.identifier }));
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => { e.preventDefault(); if (e.touches.length === 0) touchCache = []; }, { passive: false });
  };

  return <div ref={containerRef} style={{ width: '100%', height: '100%', touchAction: 'none' }} />;
};

export default PixiGame;