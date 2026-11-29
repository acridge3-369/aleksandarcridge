# Aleksandar Cridge - Portfolio

Professional portfolio website for Aleksandar Cridge, Electrical Engineering student at UBC.

## Features

- A 3D brushless-motor model in the introduction. Drag to turn it.
- Projects sit below the resume and scroll sideways, one at a time. TRECC is first.
- TRECC loads `trecc.glb` from the site folder when that file is present, and shows the configurator photo until then.
- Resume and contact information

## Sections

1. **Home** — Bio and the brushless-motor model
2. **Resume** — Education, experience, projects, and skills
3. **Projects** — TRECC, then the motor, pulse circuit, goggles, car, and tank
4. **Contact** — Email, phone, and LinkedIn in the header

Open `index.html` in a browser. No build step. The motor is drawn with Three.js from a CDN.

To show the TRECC model, add `trecc.glb` next to `index.html`.

## Contact Information

- **Email:** acridge3@gmail.com
- **Phone:** (604) 831-9533
- **GitHub:** @acridge3-369
- **LinkedIn:** /in/aleksandar-cridge

## Customization

1. **Personal info:** Edit the hero copy in `index.html`
2. **Projects:** Edit the slides in `index.html`
3. **TRECC model:** Add `trecc.glb` beside `index.html`
4. **Colors:** Adjust the CSS variables at the top of `styles.css`
5. **Resume:** Edit the resume section in `index.html`

## Deployment

This portfolio is a static site. Connect the repository to Vercel, Netlify, or GitHub Pages and publish the files as they are.
