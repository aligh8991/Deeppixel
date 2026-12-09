import { useEffect, useRef, useState } from 'react';
import * as PIXI from 'pixi.js';

interface PixiGameProps {
  worker: Worker | null;
}

// --- SPRITE SHEET COORDINATES ---
// If an asset looks wrong, tweak these numbers!
const SPRITES = {
  // Main sheet
  TREE: { x: 16, y: 208, w: 16, h: 16 }, // Estimated location of a tree
  HOUSE: { x: 0, y: 0, w: 32, h: 32 },   // Estimated location of a house
  
  // Units (Estimating a row of colored units)
  // We will map Kingdom colors to these X coordinates
  UNITS: {
    RED:    { x: 512, y: 16, w: 16, h: 16 },
    BLUE:   { x: 560, y: 16, w: 16, h: 16 }, // Guessing spacing
    PURPLE: { x: 608, y: 16, w: 16, h: 16 },
    ORANGE: { x: 656, y: 16, w: 16, h: 16 },
    YELLOW: { x: 704, y: 16, w: 16, h: 16 },
  }
};

const PixiGame = ({ worker }: PixiGameProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const worldContainerRef = useRef<PIXI.Container | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Texture Refs
  const texturesRef = useRef<Record<string, PIXI.Texture>>({});
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapTextureRef = useRef<PIXI.Texture | null>(null);
  
  const unitGraphics = useRef<Map<number, PIXI.Sprite>>(new Map());
  const buildingGraphics = useRef<Map<number, PIXI.Sprite>>(new Map());

  // 1. Initialize PixiJS and Load Assets
  useEffect(() => {
    if (!containerRef.current) return;
    
    const initPixi = async () => {
      const app = new PIXI.Application({
        resizeTo: window,
        backgroundColor: 0x111111,
        antialias: false,
      });
      
      containerRef.current!.appendChild(app.view as unknown as Node);
      appRef.current = app;

      try {
        // Load the sprite sheets from the public folder
        const sheetMain = await PIXI.Assets.load('./assets/spritesheet_main.png');
        // const sheetBuildings = await PIXI.Assets.load('./assets/spritesheet_buildings.png');

        // Slice the textures
        texturesRef.current['TREE'] = new PIXI.Texture(sheetMain.baseTexture, new PIXI.Rectangle(SPRITES.TREE.x, SPRITES.TREE.y, SPRITES.TREE.w, SPRITES.TREE.h));
        texturesRef.current['HOUSE'] = new PIXI.Texture(sheetMain.baseTexture, new PIXI.Rectangle(SPRITES.HOUSE.x, SPRITES.HOUSE.y, SPRITES.HOUSE.w, SPRITES.HOUSE.h));
        
        // Slice Units
        Object.entries(SPRITES.UNITS).forEach(([color, coords]) => {
          texturesRef.current[`UNIT_${color}`] = new PIXI.Texture(
            sheetMain.baseTexture, 
            new PIXI.Rectangle(coords.x, coords.y, coords.w, coords.h)
          );
        });

        setIsLoading(false);
      } catch (err) {
        console.error("Failed to load assets:", err);
      }
    };

    initPixi();

    return () => {
      appRef.current?.destroy(true, { children: true });
    };
  }, []);

  // 2. Listen to Worker Messages
  useEffect(() => {
    if (!worker || !appRef.current || isLoading) return;

    worker.onmessage = (event) => {
      const { type, payload } = event.data;
      if (type === 'WORLD_GENERATED') renderMap(payload.size, payload.mapData);
      if (type === 'STATE_UPDATE') updateEntities(payload.units, payload.kingdoms);
      if (type === 'TILE_UPDATED') updateMapTile(payload.x, payload.y, payload.terrain);
    };
  }, [worker, isLoading]);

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

    const colors = {
      0: '#1e3a5f', 1: '#2a528a', 2: '#e3d5a5', 
      3: '#4a7c36', 4: '#4a7c36', 
      5: '#6b6b6b', 6: '#ffffff'
    };

    // Extract the tree image to draw onto the map canvas
    const treeTex = texturesRef.current['TREE'];
    const treeCanvas = app.renderer.extract.canvas(treeTex) as HTMLCanvasElement;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const terrain = mapData[y * size + x];
        ctx.fillStyle = colors[terrain as keyof typeof colors] || '#000';
        ctx.fillRect(x, y, 1, 1);
        
        // Draw tree over grass if it's a forest
        if (terrain === 4) {
          // Draw the tree, scaling it slightly to fit the tile visually
          ctx.drawImage(treeCanvas, x - 0.5, y - 0.5, 1.5, 1.5); 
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
    
    // Clear tile
    ctx.fillStyle = colors[3]; 
    ctx.fillRect(x, y, 1, 1);
    
    if (terrain === 4) {
      const treeTex = texturesRef.current['TREE'];
      const treeCanvas = appRef.current!.renderer.extract.canvas(treeTex) as HTMLCanvasElement;
      ctx.drawImage(treeCanvas, x - 0.5, y - 0.5, 1.5, 1.5);
    }
    
    if (mapTextureRef.current) mapTextureRef.current.update();
  };

  const updateEntities = (units: any[], kingdoms: any[]) => {
    const entityLayer = worldContainerRef.current?.getChildByName('entityLayer') as PIXI.Container;
    if (!entityLayer) return;

    // Map kingdom colors to our sliced unit textures
    const getUnitTexture = (color: string) => {
      if (color === '#e74c3c') return texturesRef.current['UNIT_RED'];
      if (color === '#3498db') return texturesRef.current['UNIT_BLUE'];
      if (color === '#9b59b6') return texturesRef.current['UNIT_PURPLE'];
      if (color === '#e67e22') return texturesRef.current['UNIT_ORANGE'];
      return texturesRef.current['UNIT_YELLOW'];
    };

    // 1. Render Kingdoms (Town Centers)
    for (let k of kingdoms) {
      if (!buildingGraphics.current.has(k.id)) {
        // Create a generic house for the base
        const houseSprite = new PIXI.Sprite(texturesRef.current['HOUSE']);
        
        // Scale based on how big the house tile is vs map tile
        houseSprite.scale.set(0.25 * 4); 
        houseSprite.anchor.set(0.5, 0.8);
        
        houseSprite.x = (k.baseX + 0.5) * 4;
        houseSprite.y = (k.baseY + 0.5) * 4;
        
        // Tint the house roof with kingdom color
        houseSprite.tint = k.color; 
        
        entityLayer.addChild(houseSprite);
        buildingGraphics.current.set(k.id, houseSprite);
      }
    }

    // 2. Render Units
    for (let u of units) {
      if (!unitGraphics.current.has(u.id)) {
        const tex = getUnitTexture(u.color);
        const unitSprite = new PIXI.Sprite(tex || PIXI.Texture.WHITE);
        
        // Make units visible but not huge
        unitSprite.scale.set(0.35 * 4); 
        unitSprite.anchor.set(0.5, 0.8); // Anchor at feet
        
        entityLayer.addChild(unitSprite);
        unitGraphics.current.set(u.id, unitSprite);
      }

      const graphic = unitGraphics.current.get(u.id)!;
      graphic.x = (u.x + 0.5) * 4; 
      graphic.y = (u.y + 0.5) * 4;
    }
  };

  const setupCameraControls = (canvas: HTMLCanvasElement, worldContainer: PIXI.Container) => {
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

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', touchAction: 'none' }}>
      {isLoading && (
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'white', zIndex: 100 }}>
          Loading Assets...
        </div>
      )}
    </div>
  );
};

export default PixiGame;