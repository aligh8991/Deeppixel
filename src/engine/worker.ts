import { PerlinNoise } from './noise';

self.onmessage = (event) => {
  const { type } = event.data; 

  if (type === 'INIT_WORLD') {
    const size = 512; // Increased size for a better world
    const mapData = new Uint8Array(size * size);
    const perlin = new PerlinNoise();
    
    const noiseScale = 0.015; // Controls how big continents are

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Base continent shape
        let noiseVal = (perlin.noise2D(x * noiseScale, y * noiseScale) + 1) / 2;
        // Add smaller details (hills, forests)
        let detail = (perlin.noise2D(x * noiseScale * 4, y * noiseScale * 4) + 1) / 2;
        
        // Combine them
        noiseVal = (noiseVal * 0.75) + (detail * 0.25);

        // Map the 0-1 value to terrain IDs
        // 0: Deep Water, 1: Shallow Water, 2: Sand, 3: Grass, 4: Forest, 5: Mountain, 6: Snow
        let terrain = 0;
        if (noiseVal >= 0.85) terrain = 5;      // Mountain
        else if (noiseVal >= 0.70) terrain = 4; // Forest
        else if (noiseVal >= 0.45) terrain = 3; // Grass
        else if (noiseVal >= 0.40) terrain = 2; // Sand
        else if (noiseVal >= 0.35) terrain = 1; // Shallow Water
        
        mapData[y * size + x] = terrain;
      }
    }

    self.postMessage({
      type: 'WORLD_GENERATED',
      payload: { size, mapData }
    });
  }
};