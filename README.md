# For My Pookie ❤️ — Valentine Website

A lightweight, highly-romantic, responsive Valentine single-page website built with **Tailwind CSS**, **GSAP**, **Web Audio API**, and **canvas-based particle effects**.

## 🚀 Quick Start

### Option 1: Open directly
Simply open `index.html` in a modern browser. No build step needed — Tailwind CSS and GSAP are loaded via CDN.

### Option 2: Local server (recommended for audio autoplay)
```bash
npx serve .
# Then open http://localhost:3000
```

### Option 3: Deploy to Vercel
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel
```
Vercel will serve the static files automatically. No build configuration needed.

---

## 📁 Project Structure

```
├── index.html          # Main single-page layout
├── main.js             # All JS logic (particles, audio, animations, flow)
├── tailwind.config.js  # Tailwind theme (romantic palette + keyframes)
├── src/
│   └── styles.css      # Custom CSS (glassmorphism, gradients, accessibility)
├── audio/
│   └── bg-music.mp3    # Background music track
├── assets/             # Images / Lottie JSONs (if needed)
└── README.md           # This file
```

## 🎵 Audio Autoplay Behavior

Modern browsers block autoplay with sound. Here's how this site handles it:

1. **Attempt autoplay** on page load via Web Audio API
2. **If blocked** (most browsers): a beautiful "Tap to Play" overlay appears with a heart-shaped play button
3. **On first tap**: audio starts, overlay animates out, and music plays through the entire experience
4. **Persistent controls**: play/pause button and volume slider stay visible (bottom-right corner)

## ♿ Accessibility

- Semantic HTML with proper heading hierarchy
- `aria-labels` on all interactive elements
- Keyboard-operable play/pause controls
- `prefers-reduced-motion` support: particles + parallax disabled, simple fades used instead
- WCAG AA color contrast on important text
- Screen reader live region announces audio state changes

## 📱 Performance

- **Canvas-based particles** — no DOM bloat for hearts/confetti
- **Device capability detection** — reduces particle count on low-memory devices (`navigator.deviceMemory < 2`)
- **GPU-accelerated animations** — uses `transform` + `opacity` only
- **Passive event listeners** for touch/scroll
- **Lazy audio loading** with strategic preload hints
- Targets **60 FPS** on modern phones, graceful degradation to 30 FPS

## 🎨 Customization

### Change the song
Replace `audio/bg-music.mp3` with your own MP3 file (128-192 kbps recommended).

### Change the text
Edit the screen sections in `index.html` — each `<section id="screen-...">` is one step in the flow.

### Change colors
Edit the `tailwind.config` inline in `index.html` or modify `src/styles.css` custom properties.

## 🌐 Browser Support

- Chrome 80+, Firefox 78+, Safari 14+, Edge 80+
- Mobile: iOS Safari, Chrome for Android
- Graceful degradation on older browsers

---

Made with ❤️ for Valentine's Day 2026
