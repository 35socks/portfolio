# 35socks.cv

personal site for 35socks: musician, audio engineer and developer.

it's plain html, css and a few lines of javascript. there's no build step and nothing to install. open `index.html` in a browser, or push the folder to github pages.

```
/
├── index.html          all the page content
├── 404.html            "lost a sock" page (github pages uses it automatically)
├── CNAME               custom domain: 35socks.cv
├── .nojekyll           tells github pages to serve files as they are
├── robots.txt, sitemap.xml
├── css/style.css       every style
├── js/main.js          sizes the big name to the screen, footer year, fade-in on scroll
└── assets/
    ├── favicon.svg
    ├── fonts/          anton, dm sans, anonymous pro (sil open font licence files included)
    └── images/         og-image.png, favicon pngs
```

## 1. upload to github

**in the browser:** create a new **public** repository, click **uploading an existing file**, drag in everything *inside* this folder (so `index.html` sits at the top level) and commit.

**with git:**

```bash
cd path/to/this/folder
git init
git add .
git commit -m "35socks.cv"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/35socks.cv.git
git push -u origin main
```

## 2. turn on github pages

go to **settings → pages**, set **source** to **deploy from a branch**, then choose **main** and **/ (root)** and save. after a minute or two the site is live at `https://YOUR-USERNAME.github.io/35socks.cv/`. all paths are relative, so it works there as well as on the custom domain.

## 3. connect 35socks.cv

1. in **settings → pages → custom domain**, enter `35socks.cv` and save. the included `CNAME` file already holds it.
2. add the dns records below at your registrar.
3. when the dns check passes, tick **enforce https**. the certificate can take up to an hour.

optional: verify the domain under your account's **settings → pages** so nobody else can claim it on github.

## 4. dns records

| type  | host | value                   |
|-------|------|-------------------------|
| A     | @    | 185.199.108.153         |
| A     | @    | 185.199.109.153         |
| A     | @    | 185.199.110.153         |
| A     | @    | 185.199.111.153         |
| AAAA  | @    | 2606:50c0:8000::153     |
| AAAA  | @    | 2606:50c0:8001::153     |
| AAAA  | @    | 2606:50c0:8002::153     |
| AAAA  | @    | 2606:50c0:8003::153     |
| CNAME | www  | YOUR-USERNAME.github.io |

first remove any other `A`, `AAAA` or `ALIAS` records on `@`. **leave your `livecontrol` record alone**: it's a separate subdomain and none of the records above touch it. dns can take up to 24 hours to update. github's "managing a custom domain" docs have the current addresses if they ever change.

> nothing has been deployed or configured for you. these steps are yours to run.

## 5. editing

everything you see is in `index.html`. the site is written in lowercase with no em dashes, so keep that up when you edit.

- **skills:** one `<li class="reveal">` per skill inside `<ul class="skills">`.
- **projects:** copy an `<li class="reveal">` block inside `<ul class="projects">`. use `<a class="project" href="...">` for one with a link, or `<div class="project">` for one without (like gee). change `project__name` and `project__roles`.
- **email:** search for `cameron.bell@voidrecs.com` and replace every copy.
- **colours:** the variables at the top of `css/style.css`. `--accent` is the orange used for hover details only.
