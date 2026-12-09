import { useEffect, useRef, useState } from 'react';
import * as PIXI from 'pixi.js';

PIXI.BaseTexture.defaultOptions.scaleMode = PIXI.SCALE_MODES.NEAREST;

interface PixiGameProps {
  onWorkerReady: (worker: Worker) => void;
  onStatsUpdate: (stats: { color: string, wood: number }[]) => void;
}

const TILE_SIZE = 16; 

const SPRITES = {
  // Based on your description: "second to last row at the left bottom"
  // If this is still wrong, try y: 384, y: 416, or x: 32
  TREE: { x: 16, y: 400, w: 16, h: 16 }, 
  HOUSE: { x: 0, y: 0, w: 32, h: 32 },   
  UNITS: {
    RED:    { x: 512, y: 16, w: 16, h: 16 },
    BLUE:   { x: 560, y: 16, w: 16, h: 16 }, 
    PURPLE: { x: 608, y: 16, w: 16, h: 16 },
    ORANGE: { x: 656, y: 16, w: 16, h: 16 },
    YELLOW: { x: 704, y: 16, w: 16, h: 16 },
  }
};

const PixiGame = ({ onWorkerReady, onStatsUpdate }: PixiGameProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const worldContainerRef = useRef<PIXI.Container | null>(null);
  const workerRef = useRef<Worker | null>(null);
  
  const [debugMsg, setDebugMsg] = useState("Initializing Engine...");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const texturesRef = useRef<Record<string, PIXI.Texture>>({});
  const treeCanvasRef = useRef<HTMLCanvasElement | null>(null); 
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapTextureRef = useRef<PIXI.Texture | null>(null);
  const waterLayerRef = useRef<PIXI.Container | null>(null); // Ref for animated water
  
  const unitGraphics = useRef<Map<number, PIXI.Sprite>>(new Map());
  const buildingGraphics = useRef<Map<string, PIXI.Sprite>>(new Map());
  
  // Health bars
  const healthBars = useRef<Map<number, PIXI.Graphics>>(new Map());

  useEffect(() => {
    if (!containerRef.current) return;
    let isMounted = true;

    const init = async () => {
      try {
        const app = new PIXI.Application({
          resizeTo: window,
          backgroundColor: 0x111111,
          antialias: false,
          resolution: window.devicePixelRatio || 1, 
          autoDensity: true,
        });

        containerRef.current!.appendChild(app.view as unknown as Node);
        appRef.current = app;

        try {
          setDebugMsg("Loading assets...");
          const basePath = import.meta.env.BASE_URL; 
          const sheetMain = await PIXI.Assets.load(`${basePath}assets/spritesheet_main.png`);
          
          if (!isMounted) return;
          
          texturesRef.current['TREE'] = new PIXI.Texture(sheetMain.baseTexture, new PIXI.Rectangle(SPRITES.TREE.x, SPRITES.TREE.y, SPRITES.TREE.w, SPRITES.TREE.h));
          texturesRef.current['HOUSE'] = new PIXI.Texture(sheetMain.baseTexture, new PIXI.Rectangle(SPRITES.HOUSE.x, SPRITES.HOUSE.y, SPRITES.HOUSE.w, SPRITES.HOUSE.h));
          
          Object.entries(SPRITES.UNITS).forEach(([color, coords]) => {
            texturesRef.current[`UNIT_${color}`] = new PIXI.Texture(
              sheetMain.baseTexture, 
              new PIXI.Rectangle(coords.x, coords.y, coords.w, coords.h)
            );
          });

          const tempTreeSprite = new PIXI.Sprite(texturesRef.current['TREE']);
          treeCanvasRef.current = app.renderer.extract.canvas(tempTreeSprite) as HTMLCanvasElement;
          setDebugMsg("Assets loaded.");
        } catch (err: any) {
          console.warn("Asset load failed, using fallbacks.", err);
          setDebugMsg("Assets failed. Using fallback shapes.");
        }

        if (!isMounted) return;

        setDebugMsg("Starting Worker...");
        const w = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module' });
        workerRef.current = w;
        onWorkerReady(w);

        w.onmessage = (event) => {
          const { type, payload } = event.data;
          if (type === 'WORLD_GENERATED') {
            setDebugMsg("");
            renderMap(payload.size, payload.mapData);
          }
          if (type === 'STATE_UPDATE') {
            onStatsUpdate(payload.kingdoms.map((k: any) => ({ color: k.color, wood: k.wood })));
            updateEntities(payload.units, payload.kingdoms);
          }
          if (type === 'TILE_UPDATED') {
            updateMapTile(payload.x, payload.y, payload.terrain);
          }
        };

        w.postMessage({ type: 'INIT_WORLD' });

      } catch (err: any) {
        console.error(err);
        setErrorMsg(err.message || "Unknown error occurred during setup.");
      }
    };

    init();

    return () => {
      isMounted = false;
      appRef.current?.destroy(true, { children: true });
      workerRef.current?.terminate();
    };
  }, []); 

  const renderMap = (size: number, mapData: Uint8Array) => {
    const app = appRef.current;
    if (!app) return;

    if (worldContainerRef.current) {
      app.stage.removeChild(worldContainerRef.current);
      worldContainerRef.current.destroy({ children: true });
    }

    const worldContainer = new PIXI.Container();
    app.stage.addChild(worldContainer);
    worldContainerRef.current = worldContainer;

    // 1. Terrain Layer (Static)
    const canvas = document.createElement('canvas');
    canvas.width = size * TILE_SIZE;
    canvas.height = size * TILE_SIZE;
    const ctx = canvas.getContext('2d')!;
    mapCanvasRef.current = canvas;

    ctx.imageSmoothingEnabled = false;

    const colors = { 0: '#1e3a5f', 1: '#2a528a', 2: '#e3d5a5', 3: '#4a7c36', 4: '#4a7c36', 5: '#6b6b6b', 6: '#ffffff' };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const terrain = mapData[y * size + x];
        ctx.fillStyle = colors[terrain as keyof typeof colors] || '#000';
        ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        
        if (terrain === 4) {
          if (treeCanvasRef.current) {
            ctx.drawImage(treeCanvasRef.current, x * TILE_SIZE, y * TILE_SIZE - (TILE_SIZE/2), TILE_SIZE, TILE_SIZE); 
          } else {
            ctx.fillStyle = '#2a5c2a'; 
            ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          }
        }
      }
    }

    const texture = PIXI.Texture.from(canvas);
    texture.baseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
    mapTextureRef.current = texture;
    
    const mapSprite = new PIXI.Sprite(texture);
    mapSprite.scale.set(1);
    worldContainer.addChild(mapSprite);

    // 2. Animated Water Layer (Overlay)
    const waterLayer = new PIXI.Container();
    worldContainer.addChild(waterLayer);
    waterLayerRef.current = waterLayer;

    // 3. Entities Layer
    const entityLayer = new PIXI.Container();
    entityLayer.name = 'entityLayer';
    worldContainer.addChild(entityLayer);

    worldContainer.x = window.innerWidth / 2 - (size * TILE_SIZE) / 2;
    worldContainer.y = window.innerHeight / 2 - (size * TILE_SIZE) / 2;

    setupCameraControls(app.view as HTMLCanvasElement, worldContainer);
    
    // Start water animation loop
    let time = 0;
    app.ticker.add((delta) => {
        time += 0.05 * delta;
        // Animate water by shifting a repeating texture or drawing lines
        // For performance, we just move some graphics objects if we had them.
        // Here we just apply a slight alpha pulsing to the water layer for a "shimmer"
        if(waterLayerRef.current) {
            waterLayerRef.current.alpha = 0.9 + Math.sin(time) * 0.1;
        }
    });
  };

  const updateMapTile = (x: number, y: number, terrain: number) => {
    const ctx = mapCanvasRef.current?.getContext('2d');
    if (!ctx) return;

    const colors = { 0: '#1e3a5f', 1: '#2a528a', 2: '#e3d5a5', 3: '#4a7c36', 4: '#4a7c36', 5: '#6b6b6b', 6: '#ffffff' };
    ctx.fillStyle = colors[3]; 
    ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    
    if (terrain === 4) {
      if (treeCanvasRef.current) {
        ctx.drawImage(treeCanvasRef.current, x * TILE_SIZE, y * TILE_SIZE - (TILE_SIZE/2), TILE_SIZE, TILE_SIZE);
      } else {
        ctx.fillStyle = '#2a5c2a';
        ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
    if (mapTextureRef.current) mapTextureRef.current.update();
  };

  const updateEntities = (units: any[], kingdoms: any[]) => {
    const entityLayer = worldContainerRef.current?.getChildByName('entityLayer') as PIXI.Container;
    if (!entityLayer) return;

    const getUnitTexture = (color: string) => {
      if (color === '#e74c3c') return texturesRef.current['UNIT_RED'];
      if (color === '#3498db') return texturesRef.current['UNIT_BLUE'];
      if (color === '#9b59b6') return texturesRef.current['UNIT_PURPLE'];
      if (color === '#e67e22') return texturesRef.current['UNIT_ORANGE'];
      return texturesRef.current['UNIT_YELLOW'];
    };

    for (let k of kingdoms) {
      if (k.buildings) {
        k.buildings.forEach((b: any, index: number) => {
          const bId = `${k.id}_${index}`;
          if (!buildingGraphics.current.has(bId)) {
            const hasTex = texturesRef.current['HOUSE'];
            const houseSprite = new PIXI.Sprite(hasTex || PIXI.Texture.WHITE);
            
            if (hasTex) { houseSprite.width = 32; houseSprite.height = 32; } 
            else { houseSprite.width = 24; houseSprite.height = 24; }
            
            houseSprite.tint = k.color; 
            houseSprite.anchor.set(0.5, 0.8);
            houseSprite.x = (b.x + 0.5) * TILE_SIZE;
            houseSprite.y = (b.y + 0.5) * TILE_SIZE;
            
            entityLayer.addChild(houseSprite);
            buildingGraphics.current.set(bId, houseSprite);
          }
        });
      }
    }

    for (let u of units) {
      if (!unitGraphics.current.has(u.id)) {
        const tex = getUnitTexture(u.color);
        const unitSprite = new PIXI.Sprite(tex || PIXI.Texture.WHITE);
        
        if (tex) { unitSprite.width = 16; unitSprite.height = 16; } 
        else { unitSprite.width = 12; unitSprite.height = 12; unitSprite.tint = u.color; }
        
        unitSprite.anchor.set(0.5, 0.8); 
        entityLayer.addChild(unitSprite);
        unitGraphics.current.set(u.id, unitSprite);

        // Create Health Bar
        const hb = new PIXI.Graphics();
        hb.beginFill(0xff0000);
        hb.drawRect(-8, -20, 16, 3);
        hb.endFill();
        hb.beginFill(0x00ff00);
        hb.drawRect(-8, -20, 16, 3); // Will be scaled based on health
        hb.endFill();
        entityLayer.addChild(hb);
        healthBars.current.set(u.id, hb);
      }

      const graphic = unitGraphics.current.get(u.id)!;
      graphic.x = (u.x + 0.5) * TILE_SIZE; 
      graphic.y = (u.y + 0.5) * TILE_SIZE;

      // Update Health Bar
      const hb = healthBars.current.get(u.id);
      if (hb) {
        hb.x = graphic.x;
        hb.y = graphic.y;
        // Scale the green bar based on health
        hb.scale.x = Math.max(0, u.health / 100);
        hb.visible = u.health < 100; // Only show if damaged
      }
    }
  };

  const setupCameraControls = (canvas: HTMLCanvasElement, worldContainer: PIXI.Container) => {
    // ... (Standard Pan & Zoom Controls) ...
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
          const scaleFactor = currentDistance / initialPinchDistance; const newScale = Math.max(0.2, Math.min(initialScale * scaleFactor, 4)); 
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
      {debugMsg && (
        <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'white', zIndex: 100, background: 'rgba(0,0,0,0.8)', padding: '20px', borderRadius: '10px', textAlign: 'center', fontFamily: 'monospace' }}>
          {debugMsg}
        </div>
      )}
      {errorMsg && (
        <div style={{ position: 'absolute', bottom: '20px', left: '20px', right: '20px', color: 'white', zIndex: 100, background: 'rgba(200,0,0,0.9)', padding: '15px', borderRadius: '10px', textAlign: 'center', fontFamily: 'monospace', fontSize: '14px', wordBreak: 'break-all' }}>
          <strong>Error:</strong> {errorMsg}
        </div>
      )}
    </div>
  );
};

export default PixiGame;