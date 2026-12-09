import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';

const PixiGame = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pixiApp = useRef<PIXI.Application | null>(null);
  const worker = useRef<Worker | null>(null);

  useEffect(() => {
    const app = new PIXI.Application({
      resizeTo: window,
      backgroundColor: 0x111111,
      antialias: false,
    });
    
    if (containerRef.current) {
      containerRef.current.appendChild(app.view as unknown as Node);
    }
    pixiApp.current = app;

    worker.current = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module' });

    worker.current.onmessage = (event) => {
      if (event.data.type === 'WORLD_GENERATED') {
        const { size, mapData } = event.data.payload;
        renderMap(size, mapData, app);
      }
    };

    worker.current.postMessage({ type: 'INIT_WORLD' });

    return () => {
      app.destroy(true, { children: true });
      worker.current?.terminate();
    };
  }, []);

  const renderMap = (size: number, mapData: Uint8Array, app: PIXI.Application) => {
    const worldContainer = new PIXI.Container();
    app.stage.addChild(worldContainer);

    const scale = 4; 
    const graphics = new PIXI.Graphics();

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const terrain = mapData[y * size + x];
        if (terrain === 3) graphics.beginFill(0x4a7c36);
        else graphics.beginFill(0x1e3a5f);
        graphics.drawRect(x * scale, y * scale, scale, scale);
      }
    }
    graphics.endFill();
    worldContainer.addChild(graphics);

    // Center Camera initially
    worldContainer.x = window.innerWidth / 2 - (size * scale) / 2;
    worldContainer.y = window.innerHeight / 2 - (size * scale) / 2;

    // --- CAMERA CONTROLS (Pan & Pinch Zoom) ---
    const canvas = app.view as HTMLCanvasElement;
    
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;
    let initialPinchDistance = 0;
    let initialScale = 1;

    // Touch / Pointer Events
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault(); 
      if (e.pointerType === 'touch') {
        if (e.isPrimary) {
          isDragging = true;
          lastX = e.clientX;
          lastY = e.clientY;
        }
      } else {
        isDragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      e.preventDefault();
      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        worldContainer.x += dx;
        worldContainer.y += dy;
        lastX = e.clientX;
        lastY = e.clientY;
      }
    });

    // FIXED: Removed 'e' from the parameter list since it's not used
    canvas.addEventListener('pointerup', () => {
      isDragging = false;
    });

    canvas.addEventListener('pointercancel', () => {
      isDragging = false;
    });

    // Desktop Mouse Wheel Zoom
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = 1.1;
      if (e.deltaY < 0) worldContainer.scale.set(worldContainer.scale.x * zoomFactor);
      else worldContainer.scale.set(worldContainer.scale.x / zoomFactor);
    }, { passive: false });

    // Native Touch Events for Mobile Pinch to Zoom
    let touchCache: { x: number, y: number, id: number }[] = [];

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      touchCache = Array.from(e.touches).map(t => ({ x: t.clientX, y: t.clientY, id: t.identifier }));
      
      if (e.touches.length === 2) {
        isDragging = false; // Stop panning while pinching
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        initialPinchDistance = Math.sqrt(dx * dx + dy * dy);
        initialScale = worldContainer.scale.x;
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      
      // Handle Pinch Zoom
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const currentDistance = Math.sqrt(dx * dx + dy * dy);
        
        if (initialPinchDistance > 0) {
          const scaleFactor = currentDistance / initialPinchDistance;
          const newScale = Math.max(0.2, Math.min(initialScale * scaleFactor, 5)); 
          
          // FIXED: Properly use the pinch center to zoom inwards/outwards
          const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          const centerY = (e.touches[0].clientY + e.touches[1].clientY) / 2;

          // Calculate the world position of the pinch center BEFORE scaling
          const worldX = (centerX - worldContainer.x) / worldContainer.scale.x;
          const worldY = (centerY - worldContainer.y) / worldContainer.scale.y;

          // Apply the new scale
          worldContainer.scale.set(newScale);

          // Adjust the worldContainer position so the pinch center stays under the fingers
          worldContainer.x = centerX - worldX * newScale;
          worldContainer.y = centerY - worldY * newScale;
        }
      } 
      // Handle Single Finger Panning
      else if (e.touches.length === 1) {
        const touch = e.touches[0];
        const prevTouch = touchCache.find(t => t.id === touch.identifier);
        
        if (prevTouch) {
          const dx = touch.clientX - prevTouch.x;
          const dy = touch.clientY - prevTouch.y;
          worldContainer.x += dx;
          worldContainer.y += dy;
        }
      }
      
      // Update cache
      touchCache = Array.from(e.touches).map(t => ({ x: t.clientX, y: t.clientY, id: t.identifier }));
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      if (e.touches.length === 0) {
        touchCache = [];
      }
    }, { passive: false });
  };

  return <div ref={containerRef} style={{ width: '100%', height: '100%', touchAction: 'none' }} />;
};

export default PixiGame;