# 35socks.cv

Personal portfolio for **35SOCKS**: musician, audio engineer and developer.

It's plain HTML, CSS and vanilla JavaScript, so there's no build step, no Node and no dependencies. Open `index.html` in a browser and it works. Push the folder to GitHub and it works on GitHub Pages.

```
/
├── index.html            ← all page content
├── 404.html              ← "Lost a sock" page (GitHub Pages serves it automatically)
├── CNAME                 ← custom domain: 35socks.cv
├── .nojekyll             ← tells GitHub Pages to serve files as-is
├── robots.txt / sitemap.xml
├── css/
│   ├── style.css         ← layout, type, colour, components
│   └── animations.css    ← reveals, keyframes, reduced-motion rules
├── js/
│   ├── animations.js     ← motion engine: strings, canvases, text splitting, parallax
│   └── main.js           ← loader, menu, navigation, cursor, sound toggle, copy button
└── assets/
    ├── favicon.svg
    ├── fonts/            ← Anton, DM Sans, Anonymous Pro (SIL Open Font Licence, files included)
    └── images/           ← og-image.png, favicon PNGs, and your photos and screenshots
```

---

## 1. Upload the files to GitHub

**In the browser (no Git needed):**

1. Sign in at github.com and click **New repository**.
2. Name it, for example `35socks.cv`. Make it **Public**, which free GitHub Pages requires. Don't add a README, because this project already has one.
3. On the empty repo page, click **uploading an existing file**.
4. Drag in **everything inside** this folder, not the folder itself. `index.html` must end up at the top level of the repo.
   - `.nojekyll` is a hidden file. If your computer hides it, that's fine: the site still works without it.
5. Click **Commit changes**.

**With Git:**

```bash
cd path/to/this/folder
git init
git add .
git commit -m "35socks.cv"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/35socks.cv.git
git push -u origin main
```

## 2. Enable GitHub Pages

1. In the repo, go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Set **Branch** to `main` and the folder to `/ (root)`, then click **Save**.
4. After a minute or two, the site appears at `https://YOUR-USERNAME.github.io/35socks.cv/`.

All asset paths are relative, so the site works at that sub-folder address as well as on the custom domain.

## 3. Connect 35socks.cv as a custom domain

1. In **Settings → Pages → Custom domain**, enter `35socks.cv` and click **Save**. The included `CNAME` file already contains this, so GitHub may fill it in for you.
2. Add the DNS records below at your domain registrar.
3. Once the DNS check passes, tick **Enforce HTTPS**. The certificate can take up to an hour to issue.

Optional but recommended: in your GitHub account go to **Settings → Pages → Add a domain** and verify `35socks.cv` there. This stops anyone else from claiming the domain on GitHub.

## 4. DNS configuration

Make these changes in your registrar's DNS panel for `35socks.cv`. Remove any existing `A`, `AAAA` or `ALIAS` records on the apex (`@`) that point elsewhere.

| Type  | Host / Name | Value                      |
|-------|-------------|----------------------------|
| A     | @           | 185.199.108.153            |
| A     | @           | 185.199.109.153            |
| A     | @           | 185.199.110.153            |
| A     | @           | 185.199.111.153            |
| AAAA  | @           | 2606:50c0:8000::153        |
| AAAA  | @           | 2606:50c0:8001::153        |
| AAAA  | @           | 2606:50c0:8002::153        |
| AAAA  | @           | 2606:50c0:8003::153        |
| CNAME | www         | YOUR-USERNAME.github.io    |

**Keep your existing `livecontrol` record.** `livecontrol.35socks.cv` is a separate subdomain, so none of the records above touch it.

DNS changes can take anywhere from a few minutes to 24 hours to spread. Check GitHub's own docs ("Managing a custom domain for your GitHub Pages site") in case their IP addresses have changed.

> Nothing has been deployed or configured for you. These steps are yours to run.

## 5. Updating the content

All text lives in `index.html`. Search for the words you want to change.

**Add band photos (Central Stores):**
1. Put the images in `assets/images/`, for example `central-stores-01.jpg`. Keep them around 1600px on the long edge and compressed, ideally under 300 KB each.
2. In `index.html`, find `<div class="photo-slot ...">` and swap each one for:
   ```html
   <figure class="photo tilt" data-cursor="Photo">
     <img src="assets/images/central-stores-01.jpg" alt="Central Stores playing live" loading="lazy" width="1200" height="1500">
   </figure>
   ```
   Photos are shown in black and white and switch to full colour on hover.

**Add LiveControl screenshots:** find `<div class="shot__screen" aria-hidden="true">`. Remove `aria-hidden="true"` and the placeholder `<span class="shot__label ...">`, then add an image inside it:
```html
<img src="assets/images/livecontrol-01.png" alt="LiveControl interface" loading="lazy" width="1600" height="1000">
```

**Change your email:** search for `cameron.bell@voidrecs.com` and replace every occurrence. It appears in the menu, contact section, copy button, footer and JSON-LD.

**Add a project or link:** copy an `<article class="proj ...">` block and adapt it. The three existing styles are `proj--cs` (poster), `proj--lc` (technical) and `proj--gee` (audio console).

**Colours:** edit the variables at the top of `css/style.css` (`--paper`, `--ink`, `--signal`…).

**Social preview image:** `assets/images/og-image.png` is 1200×630. You can replace it with your own image at the same size.

### Notes

- **Sound** is off by default. The *Sound* toggle in the header turns the hero strings into a pentatonic guitar (Karplus–Strong synthesis, all generated in the browser).
- The **GEE** waveform, analyser and meters are generated animations. They don't show real audio or data.
- **Reduced motion:** if a visitor's system asks for reduced motion, the loader, physics, canvases, marquees and parallax are switched off and everything is shown statically.
- `404.html` uses root paths (`/assets/...`), so it looks right on `35socks.cv`. At a `github.io/repo/` address it falls back to system fonts.
