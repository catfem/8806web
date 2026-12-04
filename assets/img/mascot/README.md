# Mascot artwork (optional)

The easter egg's mascot is a black cat in the team's cobalt collar with a hex-nut tag, original pixel
art drawn in code by `assets/js/cat.js`. To use other pixel art instead, put its frames here (PNG or GIF,
all the same size, drawn at 1×: they are scaled up without smoothing) and fill in `ART` in
`assets/js/cat.js`:

```js
export const ART = {
  idle: 'idle.png', blink: 'blink.png', wave: 'wave.png', // blink and wave are optional
  w: 32, h: 36,                                          // the frame size in pixels
  alt: '',                                               // leave empty: the art is decorative
  name: 'Mochi',                                         // optional: what the helper calls itself
  credit: { en: 'Art by …', zh: '繪：…' },                 // optional: shown under the art
};
```

Every place the mascot appears then uses these files: the boot screen of the easter egg, the helper
window in the Y2K edition and its tray button, and the `cat` avatar on member cards. (The Y2K tee in
`merch/` is drawn from the built-in cat; regenerate it by hand if the art changes.)

* `name` replaces "the cat" in the greeting, the window title (`NAME.EXE`) and the button labels.
* `credit` is a short line shown under the art on the boot screen and in the helper window, and after
  the credit line of a member card that uses the `cat` avatar. Leave it out for the team's own art.

## Fan art

If the art is **fan art of a character from a game or show**, say so in `credit`: name it as fan art,
name the original work and its owner, and credit the artist, for example
`{ en: 'Fan art of <character> (<game>, © <owner>), by <artist>. Not affiliated.', zh: '同人創作：<角色>（<遊戲>，© <權利人>），繪：<作者>。非官方。' }`.

Before publishing it, check the work's own fan-creation guidelines (most games publish them): what they
allow (fan art, non-commercial use), what they forbid (official artwork or sprites copied or traced,
use on merch for sale) and how they want the credit written. Use art that the team drew, or that the
artist agreed to share, never art taken from the official site. Keep fan art out of the shop and the merch
files: they are sold.
