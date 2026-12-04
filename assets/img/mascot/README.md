# Hex artwork (optional)

Hex, the Y2K edition's helper, is drawn by `assets/js/hex.js` as crisp pixel SVG. To use your own pixel
art instead, put the frames here (PNG, all the same size, drawn at 1×: they are scaled up without
smoothing) and fill in `ART` in `assets/js/hex.js`, for example:

    export const ART = { idle: 'idle.png', blink: 'blink.png', wave: 'wave.png', w: 32, h: 36, alt: '' };

Every Hex on the site (the boot screen, the helper window, the tray button, the `hex` avatar on member
cards) then uses these files.
