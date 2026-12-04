# Helper artwork (optional)

Hex, the Y2K edition's helper, is an original character drawn by `assets/js/hex.js` as crisp pixel SVG.
To use other pixel art instead, put its frames here (PNG or GIF, all the same size, drawn at 1×: they are
scaled up without smoothing) and fill in `ART` in `assets/js/hex.js`:

```js
export const ART = {
  idle: 'idle.png', blink: 'blink.png', wave: 'wave.png', // blink and wave are optional
  w: 32, h: 36,                                          // the frame size in pixels
  alt: '',                                               // leave empty: the art is decorative
  name: 'Hex',                                           // what the helper calls itself
  credit: { en: 'Fan art by …', zh: '同人創作：…' },        // shown under the art
};
```

Every place the helper appears then uses these files: the boot screen of the easter egg, the helper
window in the Y2K edition and its tray button, and the `hex` avatar on member cards.

* `name` replaces "Hex" in the greeting, the window title (`NAME.EXE`) and the button labels.
* `credit` is a short line shown under the art on the boot screen and in the helper window, and after
  the credit line of a member card that uses the `hex` avatar. Leave it out for the team's own art.

## Fan art

If the art is **fan art of a character from a game or show**, say so in `credit`: name it as fan art,
name the original work and its owner, and credit the artist, for example
`{ en: 'Fan art of <character> (<game>, © <owner>), by <artist>. Not affiliated.', zh: '同人創作：<角色>（<遊戲>，© <權利人>），繪：<作者>。非官方。' }`.

Before publishing it, check the work's own fan-creation guidelines (most games publish them): what they
allow (fan art, non-commercial use), what they forbid (official artwork or sprites copied or traced,
use on merch for sale) and how they want the credit written. Use art that the team drew, or that the
artist agreed to share, never art taken from the official site. Keep fan art out of the shop and the merch
files: they are sold.
