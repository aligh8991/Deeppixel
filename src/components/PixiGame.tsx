import { useEffect, useRef, useState } from 'react';
import * as PIXI from 'pixi.js';

PIXI.BaseTexture.defaultOptions.scaleMode = PIXI.SCALE_MODES.NEAREST;

interface PixiGameProps {
  worker: Worker | null;
  activeTool: string;
}

const TILE_SIZE = 8; 

const PixiGame = ({ worker, activeTool }: PixiGameProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const worldContainerRef = useRef<PIXI.Container | null>(null);
  
  const activeToolRef = useRef(activeTool);
  useEffect(() => { activeToolRef.current = activeTool; }, [activeTool]);

  const [debugMsg, setDebugMsg] = useState("Initializing Engine...");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapTextureRef = useRef<PIXI.Texture | null>(null);
  
  const unitGraphics = useRef<Map<number, PIXI.Graphics>>(new Map());
  const buildingGraphics = useRef<Map<string, PIXI.Graphics>>(new Map());

  useEffect(() => {
    if (!containerRef.current) return;

    let app: PIXI.Application | null = null;
    let isMounted = true;

    const init = async () => {
      try {
        app = new PIXI.Application({
          resizeTo: window,
          backgroundColor: 0x111111,
          antialias: false,
          resolution: window.devicePixelRatio || 1, 
          autoDensity: true,
        });

        if (!isMounted || !containerRef.current) {
            app.destroy(true, { children: true });
            return;
        }

        containerRef.current.appendChild(app.view as unknown as Node);
        appRef.current = app;

      } catch (err: any) {
        console.error(err);
        setDebugMsg("");
        setErrorMsg("Pixi init error: " + err.message);
      }
    };

    init();

    return () => {
      isMounted = false;
      app?.destroy(true, { children: true });
    };
  }, []); 

  // CRITICAL FIX: The worker listener is attached here, and ONLY THEN do we tell it to INIT_WORLD
  useEffect(() => {
    if (!worker || !appRef.current) return;

    setDebugMsg("Initializing Engine...");

    worker.onmessage = (event) => {
      const { type, payload } = event.data;
      if (type === 'WORLD_GENERATED') {
        setDebugMsg("");
        setErrorMsg(null);
        renderMap(payload.size, payload.mapData);
      }
      if (type === 'STATE_UPDATE') {
        updateEntities(payload.units, payload.kingdoms);
      }
      if (type === 'TILE_UPDATED') {
        updateMapTile(payload.x, payload.y, payload.terrain);
      }
      if (type === 'ERROR') {
        setDebugMsg("");
        setErrorMsg(payload.message);
      }
    };

    // Now it is safe to tell the worker to start
    worker.postMessage({ type: 'INIT_WORLD' });
  }, [worker]);

  const renderMap = (size: number, mapData: Uint8Array) => {
    try {
      const app = appRef.current;
      if (!app) return;

      if (worldContainerRef.current) {
        app.stage.removeChild(worldContainerRef.current);
        worldContainerRef.current.destroy({ children: true });
      }

      const worldContainer = new PIXI.Container();
      app.stage.addChild(worldContainer);
      worldContainerRef.current = worldContainer;

      const canvas = document.createElement('canvas');
      canvas.width = size * TILE_SIZE;
      canvas.height = size * TILE_SIZE;
      const ctx = canvas.getContext('2d')!;
      mapCanvasRef.current = canvas;

      ctx.imageSmoothingEnabled = false;

      const colors = { 0: '#1e3a5f', 1: '#2a528a', 2: '#e3d5a5', 3: '#4a7c36', 4: '#2a5c2a', 5: '#6b6b6b', 6: '#ffffff' };

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const terrain = mapData[y * size + x];
          ctx.fillStyle = colors[terrain as keyof typeof colors] || '#000';
          ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          
          if (terrain === 4) {
            ctx.fillStyle = '#1b421b'; 
            ctx.beginPath();
            ctx.arc(x * TILE_SIZE + (TILE_SIZE/2), y * TILE_SIZE + (TILE_SIZE/2), TILE_SIZE/2, 0, Math.PI * 2);
            ctx.fill();
          }
          else if (terrain === 5) {
            ctx.fillStyle = '#4a4a4a'; 
            ctx.beginPath();
            ctx.moveTo(x * TILE_SIZE, y * TILE_SIZE + TILE_SIZE);
            ctx.lineTo(x * TILE_SIZE + (TILE_SIZE/2), y * TILE_SIZE);
            ctx.lineTo(x * TILE_SIZE + TILE_SIZE, y * TILE_SIZE + TILE_SIZE);
            ctx.fill();
          }
        }
      }

      const texture = PIXI.Texture.from(canvas);
      texture.baseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
      mapTextureRef.current = texture;
      
      const mapSprite = new PIXI.Sprite(texture);
      mapSprite.scale.set(2);
      worldContainer.addChild(mapSprite);

      const entityLayer = new PIXI.Container();
      entityLayer.name = 'entityLayer';
      worldContainer.addChild(entityLayer);

      const worldPixelWidth = size * TILE_SIZE * 2; 
      const worldPixelHeight = size * TILE_SIZE * 2;
      worldContainer.x = window.innerWidth / 2 - worldPixelWidth / 2;
      worldContainer.y = window.innerHeight / 2 - worldPixelHeight / 2;

      setupCameraControls(app.view as HTMLCanvasElement, worldContainer);
    } catch (err: any) {
      console.error(err);
      setDebugMsg("");
      setErrorMsg("Render map error: " + err.message);
    }
  };

  const updateMapTile = (x: number, y: number, terrain: number) => {
    const ctx = mapCanvasRef.current?.getContext('2d');
    if (!ctx) return;

    const colors = { 0: '#1e3a5f', 1: '#2a528a', 2: '#e3d5a5', 3: '#4a7c36', 4: '#2a5c2a', 5: '#6b6b6b', 6: '#ffffff' };
    
    ctx.fillStyle = colors[terrain as keyof typeof colors]; 
    ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);

    if (terrain === 4) {
      ctx.fillStyle = '#1b421b'; 
      ctx.beginPath();
      ctx.arc(x * TILE_SIZE + (TILE_SIZE/2), y * TILE_SIZE + (TILE_SIZE/2), TILE_SIZE/2, 0, Math.PI * 2);
      ctx.fill();
    }
    
    if (mapTextureRef.current) mapTextureRef.current.update();
  };

  const updateEntities = (units: any[], kingdoms: any[]) => {
    const entityLayer = worldContainerRef.current?.getChildByName('entityLayer') as PIXI.Container;
    if (!entityLayer) return;

    for (let k of kingdoms) {
      if (k.buildings) {
        k.buildings.forEach((b: any, index: number) => {
          const bId = `${k.id}_${index}`;
          if (!buildingGraphics.current.has(bId)) {
            const bGraphic = new PIXI.Graphics();
            
            if (b.type === 'towncenter') {
                bGraphic.beginFill(0x8b5a2b); 
                bGraphic.drawRect(-8, -8, 16, 16);
                bGraphic.beginFill(k.color as any); 
                bGraphic.drawPolygon([-10, -8, 0, -16, 10, -8]);
                bGraphic.endFill();
            } else if (b.type === 'house') {
                bGraphic.beginFill(0x6b4423); 
                bGraphic.drawRect(-6, -6, 12, 12);
                bGraphic.beginFill(k.color as any); 
                bGraphic.drawPolygon([-8, -6, 0, -12, 8, -6]);
                bGraphic.endFill();
            } else if (b.type === 'farm') {
                bGraphic.beginFill(0x5c4033); 
                bGraphic.drawRect(-8, -8, 16, 16);
                bGraphic.lineStyle(2, 0xa4c639); 
                for(let i=-6; i<=6; i+=6) bGraphic.moveTo(i, -8).lineTo(i, 8);
            }
            
            bGraphic.x = (b.x + 0.5) * TILE_SIZE * 2;
            bGraphic.y = (b.y + 0.5) * TILE_SIZE * 2;
            entityLayer.addChild(bGraphic);
            buildingGraphics.current.set(bId, bGraphic);
          }
        });
      }
    }

    for (let u of units) {
      if (!unitGraphics.current.has(u.id)) {
        const uGraphic = new PIXI.Graphics();
        entityLayer.addChild(uGraphic);
        unitGraphics.current.set(u.id, uGraphic);
      }

      const graphic = unitGraphics.current.get(u.id)!;
      graphic.x = (u.x + 0.5) * TILE_SIZE * 2; 
      graphic.y = (u.y + 0.5) * TILE_SIZE * 2;

      graphic.clear();
      graphic.beginFill(u.color as any);
      if (u.species === 'orc') graphic.drawRect(-4, -4, 8, 8);
      else graphic.drawCircle(0, 0, 4);
      graphic.endFill();

      graphic.beginFill(0xffccbc);
      graphic.drawCircle(0, -4, 3);
      graphic.endFill();

      if (u.health < 100) {
        graphic.beginFill(0xff0000);
        graphic.drawRect(-6, -10, 12, 2);
        graphic.beginFill(0x00ff00);
        graphic.drawRect(-6, -10, 12 * (u.health/100), 2);
        graphic.endFill();
      }
    }
  };

  const setupCameraControls = (canvas: HTMLCanvasElement, worldContainer: PIXI.Container) => {
    // ... (Same pan/zoom code as before)
    let isDragging = false; let lastX = 0; let lastY = 0; let initialPinchDistance = 0; let initialScale = 1;
    let pointerDownX = 0; let pointerDownY = 0;

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault(); 
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      if (e.pointerType === 'touch') { if (e.isPrimary) { isDragging = true; lastX = e.clientX; lastY = e.clientY; } } 
      else { isDragging = true; lastX = e.clientX; lastY = e.clientY; }
    });
    canvas.addEventListener('pointermove', (e) => {
      e.preventDefault();
      if (isDragging) { worldContainer.x += e.clientX - lastX; worldContainer.y += e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; }
    });
    canvas.addEventListener('pointerup', (e) => {
      isDragging = false;
      const distMoved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (distMoved < 5) { 
        const rect = canvas.getBoundingClientRect();
        const worldX = (e.clientX - rect.left - worldContainer.x) / (worldContainer.scale.x * 2);
        const worldY = (e.clientY - rect.top - worldContainer.y) / (worldContainer.scale.y * 2);
        const tileX = Math.floor(worldX / TILE_SIZE);
        const tileY = Math.floor(worldY / TILE_SIZE);
        
        const tool = activeToolRef.current;
        if (tool === 'spawn_human') worker?.postMessage({ type: 'SPAWN_KINGDOM', payload: { species: 'human' } });
        if (tool === 'spawn_orc') worker?.postMessage({ type: 'SPAWN_KINGDOM', payload: { species: 'orc' } });
        if (tool === 'spawn_tree') worker?.postMessage({ type: 'SPAWN_TREE', payload: { x: tileX, y: tileY } });
        if (tool === 'water') worker?.postMessage({ type: 'TERRAFORM_WATER', payload: { x: tileX, y: tileY } });
      }
    });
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