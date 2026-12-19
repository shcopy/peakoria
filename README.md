# Peakoria 峰境物語
Three.js 3D browser mountain hiking adventure. Vite bundles Three.js locally; no API key is required.
- npm install
- npm run dev
- npm run build (deploy dist/)
- Desktop: WASD / arrows, Shift, Space, E, B, P, R. Mobile: touch joystick and action buttons.
- Browser-local progress is saved automatically. WebGL recommended; a simplified projected 3D Canvas renderer is used when unavailable.
- One continuous original mountain trail with six checkpoints, basic stamina/water, collectible badges, weather, camp refill, summit and photo export.

## Audio
Original procedural score and ambient wind/rain/birds, footsteps and milestone cues are synthesized locally through Web Audio. Use the music button to mute; preferences are saved in your browser. Music starts after a user gesture.

## Cloudflare Pages
Connect this repository, select Vite or no framework, set build command to `npm run build`, output directory to `dist`, and Node.js version to 22 or later. No environment variables are required.
