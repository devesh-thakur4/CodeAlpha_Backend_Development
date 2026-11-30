# DESIGN.md — TalentPulse Design System

**Product:** TalentPulse (Job Board & Resume Tracking Platform)  
**Kind:** Software (`design-taste-frontend` / tasteskill 2.5.1)  
**Palette:** `cool-white-slate`  
**Typography:** `Host Grotesk` (display 500, body 400–500) + `JetBrains Mono`  
**Radius:** `soft` (`8px` sm / `12px` md / `20px` lg)  
**Buttons:** `pill`  

---

## 1. Visual World

| Token | Value | Use |
|-------|-------|-----|
| `--p-bg` | `#f7f9fa` | Primary page background |
| `--p-surface` | `#ecf0f2` | Secondary surface / bands |
| `--p-ink` | `#1f3038` | Primary foreground ink |
| `--p-muted` | `#5d6b72` | Secondary metadata & labels |
| `--p-accent` | `#0d7480` | Slate-teal primary action & active indicator |
| `--p-inv-bg` | `#1f3038` | Dark band surface (`#pipeline`) |
| `--p-inv-ink` | `#f7f9fa` | Text on dark band |
| `--ground-bg` | `#c6d3df` | Lit `sky` ground behind UI panels |

---

## 2. Architecture

- **Landing page (`index.html`)**: Uses the unmodified `design-taste-frontend` kit in `frontend/assets/` (`system.css`, `ui/cards.css`, `motion/motion.css`, `backgrounds/backgrounds.css`, `layout/layout.css`, `icons/icon.css`, `diagrams/diagram.css`) with dealt `collage` hero, `nav-cards`, `app-frame`, `features-2x2` (`fluted-glass` card grounds), `liquid-type` statement moment, `dark-band` `tabs-tour`, `split-text-left` `fanin` architecture diagram, `faq`, and `close-type` + `footer-columns`.
- **Workspaces (`candidate-dashboard.html`, `employer-dashboard.html`, `admin-dashboard.html`, `login.html`)**: Built on `system.css` + `css/workspace.css` + `js/app.js`, sharing the exact palette, typography, header navigation, pill buttons, and real PDF/DOCX file icons (`assets/icons/`).
