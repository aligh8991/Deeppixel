import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';

const PixiGame = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pixiApp = useRef<PIXI.Application | null>(null);
  const worker = useRef<Worker | null>(null);

  useEffect(() => {
    // 1. Initialize PixiJS
    const app = new PIXI.Application({
      resizeTo: window,
      backgroundColor: 0x111111,
      antialias: false,
    });
    
    if (containerRef.current) {
      containerRef.current.appendChild(app.view as unknown as Node);
    }
    pixiApp.current = app;

    // 2. Initialize Web Worker
    worker.current = new Worker(new URL('../engine/worker.ts', import.meta.url), { type: 'module' });

    worker.current.onmessage = (event) => {
      if (event.data.type === 'WORLD_GENERATED') {
        const { size, mapData } = event.data.payload;
        renderMap(size, mapData, app);
      }
    };

    // Tell worker to start
    worker.current.postMessage({ type: 'INIT_WORLD' });

    // 3. Cleanup on unmount
    return () => {
      app.destroy(true, { children: true });
      worker.current?.terminate();
    };
  }, []);

  const renderMap = (size: number, mapData: Uint8Array, app: PIXI.Application) => {
    const worldContainer = new PIXI.Container();
    app.stage.addChild(worldContainer);

    const scale = 4; // Size of each tile in pixels
    const graphics = new PIXI.Graphics();

    // Draw the map
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const terrain = mapData[y * size + x];
        
        if (terrain === 3) graphics.beginFill(0x4a7c36); // Grass
        else graphics.beginFill(0x1e3a5f); // Water
        
        graphics.drawRect(x * scale, y * scale, scale, scale);
      }
    }
    graphics.endFill();
    worldContainer.addChild(graphics);

    // Center Camera
    worldContainer.x = window.innerWidth / 2 - (size * scale) / 2;
    worldContainer.y = window.innerHeight / 2 - (size * scale) / 2;

    // Basic Pan/Zoom
    app.stage.eventMode = 'static';
    app.stage.hitArea = app.screen;

    let isDragging = false;
    let lastPos = { x: 0, y: 0 };

    app.stage.on('pointerdown', (e) => {
      isDragging = true;
      lastPos = { x: e.global.x, y: e.global.y };
    });

    app.stage.on('pointerup', () => isDragging = false);
    app.stage.on('pointerupoutside', () => isDragging = false);

    app.stage.on('pointermove', (e) => {
      if (isDragging) {
        const dx = e.global.x - lastPos.x;
        const dy = e.global.y - lastPos.y;
        worldContainer.x += dx;
        worldContainer.y += dy;
        lastPos = { x: e.global.x, y: e.global.y };
      }
    });

    app.stage.on('wheel', (e) => {
      const zoomFactor = 1.1;
      if (e.deltaY < 0) worldContainer.scale.set(worldContainer.scale.x * zoomFactor);
      else worldContainer.scale.set(worldContainer.scale.x / zoomFactor);
    });
  };

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
};

export default PixiGame;