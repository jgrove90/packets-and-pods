# Omarchy

A tiling-window, terminal-style Hugo theme inspired by [Omarchy](https://omarchy.org). Needs Hugo 0.156 or newer.

## Use

```toml
theme = "omarchy"

[params.omarchy]
  theme = "tokyo-night" # catppuccin, solitude, gruvbox, nord, everforest, kanagawa, matte-black, rose-pine
```

### Holiday snow

```toml
[params.omarchy.snow]
  enable = true    # false turns it off completely
  from = "12-01"   # MM-DD, checked against the visitor's own date, every year
  until = "12-26"  # inclusive; a range like "12-20" to "01-02" wraps the new year
  seconds = 10     # how long new flakes keep appearing
```

Snow shows once per browser session and is skipped for visitors who prefer reduced motion.

For search, the home outputs need `JSON`: `home = ["HTML", "RSS", "JSON"]`.

## Settings it reads

- `title`, `params.header.title.name` (drawn as the pixel logo; A–Z, 0–9, `&`)
- `params.home.profile.subtitle`, `params.description`, `params.author.name`
- `params.social.GitHub`, `params.social.Linkedin`
- `params.footer.since`, `.license`, `.custom`
- `params.dateFormat`, `params.home.posts.paginate`
- `menu.main` (each item becomes a numbered workspace)

## Front matter

`summary`, `tags`, `categories`, `featuredImage`, `toc: false`, `hiddenFromHomePage`, `hiddenFromSearch`.

The outline follows `markup.tableOfContents` heading levels.

## Shortcodes

`{{< image src="/images/x.webp" alt="" caption="" >}}`

## Keys

`j`/`k` move, `enter` open, `h` back, `gg`/`G` top/bottom, `1`–`9` workspaces, `/` or `ctrl+k` search, `t` themes, `?` help.

## Fonts

JetBrains Mono is bundled under the SIL Open Font License (`static/fonts/OFL.txt`).
