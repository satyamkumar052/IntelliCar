import { preview } from 'vite';
import { fixture } from '../../backend/testing/fixture.js';

export default async function setup() {
  const backend = await fixture();
  try {
    const server = await preview({ preview: {
      host: '127.0.0.1', port: 5183, strictPort: true,
      proxy: { '/api': backend.origin, '/socket.io': { target: backend.origin, ws: true } },
    } });
    return async () => {
      await server.close();
      await backend.close();
    };
  } catch (error) {
    await backend.close();
    throw error;
  }
}
