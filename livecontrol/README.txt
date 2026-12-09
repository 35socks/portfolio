livecontrol website. plain html, css and js: no build step, no libraries, nothing from a cdn
except the cookie-script banner. upload this folder as it is (it lives at 35socks.cv/livecontrol).

files
  index.html   all the page content
  style.css    the 35socks look: paper, ink, one orange accent; anton / dm sans / anonymous pro.
               the app screens in the tour are drawn in html/css inside .device, in the app's
               stage colours, and scale with the device's width (container query units).
  site.js      one 92 bpm clock drives the hero transport, the arrangement playhead, the hollow
               letter walking along the name and the live bits in the device (section progress,
               metronome, lyrics, comms messages). scroll drives the orange song-position bar, the
               marquee speed, the read-along paragraph and which tour screen is showing.
               also: the notation playground (types examples until you type), count-ups,
               copy buttons, and the cookie settings button.
  assets/      favicon, icon and fonts (sil open font licence files included)

cookies
  the same cookie-script.com banner as 35socks.cv loads in <head>. the footer links to
  ../privacy.html and shows a "cookies" button once the banner script is ready.
  the banner only appears on the real domain, not on localhost.

motion
  with "reduce motion" switched on, the clock freezes on one moment and the marquee,
  read-along and typing demo stay still.
