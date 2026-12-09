LiveControl website. Plain HTML, CSS and JS with no build step; upload this folder to any static host.

Files
  index.html   page content (one section per feature)
  style.css    styling: the 35socks look (paper, ink, anton / dm sans / anonymous pro)
               with the app's Stage green; the rig, notation and gallery sit on ink
  site.js      fitted name, reveal on scroll, cookie settings button, view chips and
               caption, copy buttons, gallery lightbox, loading veil
  scene.js     the three.js hero: a side-of-stage playback rig whose screens show real
               captures of LiveControl and Ableton Live. Drag to orbit (within limits);
               the chips or a click on a screen fly the camera to a view.
  rack.js      the playback rack (A/B computers, switcher, interfaces, MIDI, network,
               in-ear transmitters, splits, UPS). Generic gear, no real product names.
  vendor/three three.js r187 (MIT, see vendor/three/LICENSE), minified, plus the addons used.
               Loaded through the import map in index.html; nothing comes from a CDN.
  media/       rig-*.jpg / *.jpg   screen textures (real captures, 4X4 playing)
               render-*.jpg        stills rendered from the scene: no-WebGL fallback + share image
  assets/      icon, favicon and fonts (anton, dm sans, anonymous pro: OFL files included)

Cookies
  The same cookie-script.com banner as 35socks.cv loads in <head>. The footer links to
  ../privacy.html and shows a "cookies" button once the banner script is ready.

Rendering stills
  Open index.html?shot=<name>&center=1 (add &state=0..3 for the rig monitor:
  cued, playing, looping, queued). The page sets window.__shotReady when it has
  rendered. Shot names: hero (= rig), rack, shoulder, over, wide, singer, drums, outro, and
  the device views monitor, performance, mixer, canvas, lyrics, comms.

Accessibility
  All text is real HTML; the canvas is decorative (aria-hidden). Reduced motion
  stops the lights and camera flights. The scene only renders while the hero is on screen. Without WebGL the page shows the renders.
