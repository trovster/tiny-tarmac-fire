![Tiny Tarmac: Where’s the Fire?: a red truck with a water tank and a ladder, putting out a barbecue with a jet of water](public/assets/img/og-image.jpg)

# Tiny Tarmac: Where’s the Fire?

> **Who burnt the toast?**

[![Play Tiny Tarmac: Where’s the Fire?](play-the-game.svg)](https://tiny-tarmac-fire.games.trovster.com)
<br>
[Find out more](https://games.trovster.com/tiny-tarmac/fire/)

Bins, barbecues and campfires are alight, and there is a cat up a tree. Spray while you drive, and fill up at a hydrant before you run dry.

One of the Odd Jobs in [Tiny Tarmac](https://games.trovster.com/tiny-tarmac/). You drive for the fire brigade, seen from above, in a big wobbly red fire engine.

## How to play

A small town, with a forest and a river to the east. Calls come in, and the next lot rings when this lot are done.

- **Fires.** Bins, barbecues, campfires, bonfires, and at Christmas a pudding, a tree and a brazier. Hold Spray and the hose finds the nearest fire in reach by itself, on the move or not. The bigger the flames, the more water it wants.
- **Leave one alone** and it grows, takes the hedge or the tree beside it, and in the end burns right down. Lose two and the shift is over. Once a fire has had half its water it stays beaten.
- **Cats.** Stop in the ring and hold still while the ladder goes up.
- **Water.** Stop in a blue ring by a hydrant. Drive off early and you keep what you have.

**The water is on the back, and you can see it.** A full tank sloshes to the outside of a bend and forward under braking, so the engine runs wide and takes longer to stop. An empty one is nimble and no use to anybody. Fill up now, or go with what is left?

**The siren** makes traffic nearby pull over and stop. Usually out of the way: whoever hears it in a junction stops where they are. Cats can't abide it, and move to another tree.

## Shifts

| Shift | When | What's up | Par |
| --- | --- | --- | --- |
| Bin Day | A golden morning | Bins and barbecues | 2:20 |
| Campfires | A bright afternoon | The forest | 3:30 |
| Up a Tree | A rainy dusk | Cats, and fires | 3:20 |
| Bonfires | Night | Bonfires | 5:20 |
| Christmas | A snowy night | Puddings, trees and chestnuts | 4:25 |

Three stars a shift: put everything out, beat par, and spoil nothing, which means no hedge or tree alight and nothing on the bill. Cones, gnomes and lampposts go on the bill. Finishing a shift opens the next. Progress is kept in your browser.

## Controls

| | Keyboard | Touch |
| --- | --- | --- |
| Drive, brake and reverse | Up and down, or W and S | Drive and Brake |
| Steer | Left and right, or A and D | Arrows, or a thumbstick (set in the pause menu) |
| Spray | E or Enter | Spray button |
| Siren on and off | F | Siren button |
| Handbrake | Space | Hand button |
| Map | N or Tab | Map button |
| Horn | H | Tap the road |
| Headlamps | L | |
| Back on the road | R | Reset button |
| Pause, sound | P or Escape, M | Buttons at the top |

`?shift=1` to `?shift=5` starts a shift straight away, `?unlock` opens them all, and `?touch=1` shows the touch controls on a desktop.

## How it is built

Vite, TypeScript and three.js, with every model, picture and sound made in code. It works offline once loaded.

```sh
npm install
npm run dev
npm test
npm run build
```

- `src/world/` is the county: the map (`County.ts`), routing, scenery, traffic and light.
- `src/game/` is the rules (`Shift.ts`), the water on the back (`Tank.ts` for how it drives, `Pool.ts` for how it looks), the truck, a bot that can finish every shift, and everything that joins them to the screen. `Shift` draws nothing, so the tests play whole shifts in Node.
- `src/Blazes.ts`, `src/models.ts` and `src/cargo.ts` are the fires, the cats, the people and the fire engine.
- `tests/play.mjs` prints how the bot gets on: `node tests/play.mjs [shift]`.

See [docs/artwork.md](docs/artwork.md) for the icons, logo and social card.
