import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';

interface PixiGameProps {
  worker: Worker | null;
}

const PixiGame = ({ worker }: PixiGameProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const worldContainerRef = useRef<PIXI.Container | null>(null);
  const unitGraphics = useRef<Map<number, PIXI.Graphics>>(new Map());

  // 1. Initialize PixiJS Canvas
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

  // 2. Listen to Worker Messages
  useEffect(() => {
    if (!worker || !appRef.current) return;
    const app = appRef.current;

    worker.onmessage = (event) => {
      const { type, payload } = event.data;
      
      if (type === 'WORLD_GENERATED') {
        renderMap(payload.size, payload.mapData, app);
      }
      
      if (type === 'STATE_UPDATE') {
        updateUnits(payload.units);
      }
    };
  }, [worker]);

  const renderMap = (size: number, mapData: Uint8Array, app: PIXI.Application) => {
    // Clear existing map if this is a reload
    if (worldContainerRef.current) {
      app.stage.removeChild(worldContainerRef.current);
      worldContainerRef.current.destroy({ children: true });
    }

    const worldContainer = new PIXI.Container();
    app.stage.addChild(worldContainer);
    worldContainerRef.current = worldContainer;

    const scale = 4; 
    const graphics = new PIXI.Graphics();
    const colors = {
      0: 0x1e3a5f, 1: 0x2a528a, 2: 0xe3d5a5, 3: 0x4a7c36, 
      4: 0x2a5c2a, 5: 0x6b6b6b, 6: 0xffffff
    };

    // Draw map tiles
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const terrain = mapData[y * size + x];
        graphics.beginFill(colors[terrain as keyof typeof colors] || 0x000000);
        graphics.drawRect(x * scale, y * scale, scale, scale);
      }
    }
    graphics.endFill();
    worldContainer.addChild(graphics);

    // Center Camera
    worldContainer.x = window.innerWidth / 2 - (size * scale) / 2;
    worldContainer.y = window.innerHeight / 2 - (size * scale) / 2;

    setupCameraControls(app.view as HTMLCanvasElement, worldContainer);
  };

  const updateUnits = (units: any[]) => {
    const wc = worldContainerRef.current;
    if (!wc) return;

    for (let u of units) {
      let graphic = unitGraphics.current.get(u.id);
      
      if (!graphic) {
        graphic = new PIXI.Graphics();
        graphic.beginFill(0xff0000);
        graphic.drawCircle(0, 0, 4); // Red dots
        graphic.endFill();
        wc.addChild(graphic);
        unitGraphics.current.set(u.id, graphic);
      }
      
      // Move unit to its new position
      graphic.x = u.x * 4;
      graphic.y = u.y * 4;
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
          const newScale = Math.max(0.2, Math.min(initialScale * scaleFactor, 5)); 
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