/** The truck's load: a tank of water, a ladder, and somebody who used it. */
const LOAD = `
    <rect x="8" y="58" width="140" height="64" rx="12" fill="#4f9fd0"/><path fill="#fff" stroke="none" d="M12 78h132v12H12z"/><path stroke-width="4" fill="none" d="M44 60v58M112 60v58"/>
    <g transform="rotate(-5 78 46)"><path fill="none" stroke-width="19" d="M-6 40h166M-6 58h166"/><path fill="none" stroke="#ffbe3d" stroke-width="6" d="M-4 40h162M-4 58h162"/><path fill="none" stroke="#ffbe3d" stroke-width="6" d="M12 40v18M38 40v18M64 40v18M90 40v18M116 40v18M142 40v18"/></g>
    <g transform="translate(16 9) scale(.84)"><path fill="none" stroke-width="17" stroke-linecap="round" d="M50 30q-24 0-22-20t-14-12"/><path fill="none" stroke="#ee8a2c" stroke-width="7" stroke-linecap="round" d="M50 30q-24 0-22-20t-14-12"/>
    <path fill="#ee8a2c" d="M46 38q-4-40 34-40 26 2 24 40z"/><path fill="#ee8a2c" d="M68-22l4-16 14 9h14l14-9 4 16q4 8 0 18-10 14-25 14T68-4q-4-10 0-18z"/><path fill="none" stroke-width="4" d="M60 12v14M72 8v14"/>
    <g fill="#1d1e23" stroke="none"><circle cx="84" cy="-13" r="3.500"/><circle cx="102" cy="-13" r="3.500"/><path d="M89-6h8l-4 5z"/></g></g>`
const FONT = 'font-family="Barlow, sans-serif" font-weight="900" font-style="italic"'
/** The truck seen from the side, about 250 × 175, wheels on y = 175. */
const truck = (load: string) => `
  <g stroke="#1d1e23" stroke-width="7" stroke-linejoin="round">
    ${load}
    <path fill="#df3b30" d="M4 118h148V52q0-12 12-12h38q12 0 18 10l22 40q4 7 4 16v38H4z"/>
    <path fill="#9fd0d8" d="M174 58h24q7 0 10 6l14 26h-48z"/>
    <path fill="#fff" stroke-width="5" d="M234 108h12v16h-12z"/><path fill="none" stroke-width="5" d="M8 131h142"/>
    <circle cx="48" cy="148" r="24" fill="#2f3138"/><circle cx="196" cy="148" r="24" fill="#2f3138"/><circle cx="48" cy="148" r="8" fill="#f3ead6"/><circle cx="196" cy="148" r="8" fill="#f3ead6"/>
  </g>`
/** The app icons: the loaded truck, about 256 × 196, from y = -20: the truck is where Tiny Tarmac's icon has it. */
export const ICON = truck(LOAD)
/** The tagline, and again with a narrower outline: the wide one alone leaves see-through specks inside letters like o. */
const outlined = (text: string) => text + text.replace('stroke-width="14"', 'stroke-width="7"')
/** The title lockup: road-sign slabs, the truck, and a plate for the game's name, in the yellow of TINY. All but the truck's load and the words is the same on every Odd Job. */
export const LOGO = `<svg class="logo-art" viewBox="0 -20 1000 620" role="img" aria-label="Tiny Tarmac: Where’s the Fire?">
  <g transform="rotate(-3 500 300)">
    <g fill="#fff" stroke="#fff" stroke-width="34" stroke-linejoin="round"><path d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/><g transform="translate(560 27)"><path d="M2 40 30-12h70l54 50 50-2 46 66v60H4z"/></g><path d="M104 414h800l-14 102H90z"/></g>
    <path fill="#26272d" d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/>
    <path fill="#34353d" d="M66 372h880l-8 52H18l4-24z"/>
    <g fill="#f3ead6"><path d="M66 387h70l-2 12H64zM186 387h70l-2 12h-70zM306 387h70l-2 12h-70zM426 387h70l-2 12h-70zM546 387h70l-2 12h-70zM666 387h70l-2 12h-70zM786 387h70l-2 12h-70z"/></g>
    <g ${FONT}>
      <text x="92" y="190" font-size="156" fill="#ffbe3d" textLength="372" lengthAdjust="spacingAndGlyphs">TINY</text>
      <text x="58" y="364" font-size="216" fill="#fff" textLength="872" lengthAdjust="spacingAndGlyphs">TARMAC</text>
    </g>
    <g transform="translate(562 26)">${truck(LOAD)}</g>
    <path fill="#ffbe3d" stroke="#26272d" stroke-width="10" stroke-linejoin="round" d="M104 416h800l-14 100H90z"/>
    <text x="494" y="497" text-anchor="middle" ${FONT} font-size="88" fill="#26272d" textLength="640" lengthAdjust="spacingAndGlyphs">WHERE’S THE FIRE?</text>
    ${outlined(`<text x="494" y="578" text-anchor="middle" ${FONT} font-size="44" fill="#fff6e4" stroke="#26272d" stroke-width="14" stroke-linejoin="round" paint-order="stroke">Who burnt the toast?</text>`)}
  </g></svg>`
