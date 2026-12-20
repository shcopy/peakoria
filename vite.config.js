// In development the rooms run beside Vite: npm run rooms
export default {
  server: { proxy: { "/api": { target: "http://localhost:8787", ws: true } } },
};
