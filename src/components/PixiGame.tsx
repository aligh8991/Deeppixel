import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';

interface PixiGameProps {
  worker: Worker | null;
}

const PixiGame = ({ worker }: PixiGameProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const worldContainerRef = useRef<PIXI.Container | null>(null);
  
  // Containers for different entity types
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapTextureRef = useRef<PIXI.Texture | null>(null);
  
  const unitGraphics = useRef<Map<number, PIXI.Container>>(new Map());
  const buildingGraphics = useRef<Map<number, PIXI.Container>>(new Map());

  useEffect(() => {
    if (!containerRef.current) return;
    
    const app = new PIXI.Application({
      resizeTo: window,
      backgroundColor: 0x111111,
      antialias: false,
    });
    
    containerRef.current.appendChild(app.view as unknown as Node);
    appRef.current = app;

    return () => {
      app.destroy(true, { children: true });
    };
  }, []);

  useEffect(() => {
    if (!worker || !appRef.current) return;

    worker.onmessage = (event) => {
      const { type, payload } = event.data;
      
      if (type === 'WORLD_GENERATED') {
        renderMap(payload.size, payload.mapData);
      }
      if (type === 'STATE_UPDATE') {
        updateEntities(payload.units, payload.kingdoms);
      }
      if (type === 'TILE_UPDATED') {
        updateMapTile(payload.x, payload.y, payload.terrain);
      }
    };
  }, [worker]);

  // --- MAP RENDERING & UPDATING ---
  const renderMap = (size: number, mapData: Uint8Array) => {
    const app = appRef.current!;
    
    if (worldContainerRef.current) {
      app.stage.removeChild(worldContainerRef.current);
      worldContainerRef.current.destroy({ children: true });
    }

    const worldContainer = new PIXI.Container();
    app.stage.addChild(worldContainer);
    worldContainerRef.current = worldContainer;

    // Create a canvas for the map
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    mapCanvasRef.current = canvas;

    const colors = {
      0: '#1e3a5f', 1: '#2a528a', 2: '#e3d5a5', 
      3: '#4a7c36', 4: '#2a5c2a', 5: '#6b6b6b', 6: '#ffffff'
    };

    // Draw initial map
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        ctx.fillStyle = colors[mapData[y * size + x] as keyof typeof colors] || '#000';
        ctx.fillRect(x, y, 1, 1);
      }
    }

    const texture = PIXI.Texture.from(canvas);
    mapTextureRef.current = texture;
    
    const mapSprite = new PIXI.Sprite(texture);
    mapSprite.scale.set(4);
    worldContainer.addChild(mapSprite);

    // Add a layer for buildings and units above the map
    const entityLayer = new PIXI.Container();
    entityLayer.name = 'entityLayer';
    worldContainer.addChild(entityLayer);

    // Center Camera
    worldContainer.x = window.innerWidth / 2 - (size * 4) / 2;
    worldContainer.y = window.innerHeight / 2 - (size * 4) / 2;

    setupCameraControls(app.view as HTMLCanvasElement, worldContainer);
  };

  const updateMapTile = (x: number, y: number, terrain: number) => {
    const ctx = mapCanvasRef.current?.getContext('2d');
    if (!ctx) return;

    const colors = {
      0: '#1e3a5f', 1: '#2a528a', 2: '#e3d5a5', 
      3: '#4a7c36', 4: '#2a5c2a', 5: '#6b6b6b', 6: '#ffffff'
    };

    ctx.fillStyle = colors[terrain as keyof typeof colors] || '#000';
    ctx.fillRect(x, y, 1, 1);
    
    if (mapTextureRef.current) {
      mapTextureRef.current.update();
    }
  };

  // --- ENTITY RENDERING (Procedural Sprites) ---
  const updateEntities = (units: any[], kingdoms: any[]) => {
    const worldContainer = worldContainerRef.current;
    const entityLayer = worldContainer?.getChildByName('entityLayer') as PIXI.Container;
    if (!entityLayer) return;

    // 1. Render Kingdoms (Town Centers)
    for (let k of kingdoms) {
      if (!buildingGraphics.current.has(k.id)) {
        const house = new PIXI.Graphics();
        // Draw a simple house
        house.beginFill(0x8b5a2b); // Wood
        house.drawRect(0, 0, 8, 8);
        house.beginFill(k.color as any); // Roof color
        house.drawPolygon([-2, 0, 4, -6, 10, 0]);
        house.endFill();
        
        house.x = k.baseX * 4;
        house.y = k.baseY * 4;
        entityLayer.addChild(house);
        buildingGraphics.current.set(k.id, house);
      }
    }

    // 2. Render Units
    for (let u of units) {
      if (!unitGraphics.current.has(u.id)) {
        const unitContainer = new PIXI.Container();
        
        const body = new PIXI.Graphics();
        body.beginFill(u.color as any);
        body.drawCircle(0, 0, 3); // 3px radius
        body.endFill();
        
        // Add a tiny white dot for the head to give direction
        const head = new PIXI.Graphics();
        head.beginFill(0xffffff);
        head.drawCircle(0, -2, 1.5);
        head.endFill();

        unitContainer.addChild(body);
        unitContainer.addChild(head);
        
        entityLayer.addChild(unitContainer);
        unitGraphics.current.set(u.id, unitContainer);
      }

      const graphic = unitGraphics.current.get(u.id)!;
      // Multiply by 4 because the map is scaled by 4
      graphic.x = (u.x + 0.5) * 4; 
      graphic.y = (u.y + 0.5) * 4;
    }
  };

  const setupCameraControls = (canvas: HTMLCanvasElement, worldContainer: PIXI.Container) => {
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let initialPinchDistance = 0;
    let initialScale = 1;

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault(); 
      if (e.pointerType === 'touch') {
        if (e.isPrimary) { isDragging = true; lastX = e.clientX; lastY = e.clientY; }
      } else {
        isDragging = true; lastX = e.clientX; lastY = e.clientY;
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      e.preventDefault();
      if (isDragging) {
        worldContainer.x += e.clientX - lastX;
        worldContainer.y += e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
      }
    });

    canvas.addEventListener('pointerup', () => isDragging = false);
    canvas.addEventListener('pointercancel', () => isDragging = false);

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = 1.1;
      if (e.deltaY < 0) worldContainer.scale.set(worldContainer.scale.x * zoomFactor);
      else worldContainer.scale.set(worldContainer.scale.x / zoomFactor);
    }, { passive: false });

    let touchCache: { x: number, y: number, id: number }[] = [];

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      touchCache = Array.from(e.touches).map(t => ({ x: t.clientX, y: t.clientY, id: t.identifier }));
      if (e.touches.length === 2) {
        isDragging = false; 
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        initialPinchDistance = Math.sqrt(dx * dx + dy * dy);
        initialScale = worldContainer.scale.x;
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const currentDistance = Math.sqrt(dx * dx + dy * dy);
        if (initialPinchDistance > 0) {
          const scaleFactor = currentDistance / initialPinchDistance;
          const newScale = Math.max(0.5, Math.min(initialScale * scaleFactor, 8)); 
          const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          const centerY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          const worldX = (centerX - worldContainer.x) / worldContainer.scale.x;
          const worldY = (centerY - worldContainer.y) / worldContainer.scale.y;
          worldContainer.scale.set(newScale);
          worldContainer.x = centerX - worldX * newScale;
          worldContainer.y = centerY - worldY * newScale;
        }
      } 
      else if (e.touches.length === 1) {
        const touch = e.touches[0];
        const prevTouch = touchCache.find(t => t.id === touch.identifier);
        if (prevTouch) {
          worldContainer.x += touch.clientX - prevTouch.x;
          worldContainer.y += touch.clientY - prevTouch.y;
        }
      }
      touchCache = Array.from(e.touches).map(t => ({ x: t.clientX, y: t.clientY, id: t.identifier }));
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      if (e.touches.length === 0) touchCache = [];
    }, { passive: false });
  };

  return <div ref={containerRef} style={{ width: '100%', height: '100%', touchAction: 'none' }} />;
};

export default PixiGame;