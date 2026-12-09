// This is the Web Worker. It runs in the background.

self.onmessage = (event) => {
  // FIXED: Removed 'payload' because we aren't using it yet in Phase 1.
  const { type } = event.data; 

  if (type === 'INIT_WORLD') {
    const size = 256;
    const mapData = new Uint8Array(size * size);

    // Simple noise generation for Phase 1
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Basic checkerboard pattern for testing
        const val = (x + y) % 2 === 0 ? 3 : 0; // 3 = grass, 0 = water
        mapData[y * size + x] = val;
      }
    }

    // Send the generated map back to the main thread
    self.postMessage({
      type: 'WORLD_GENERATED',
      payload: { size, mapData }
    });
  }
};