/*
 * The artwork templates (t24 to t150): a Canva background with the couple's
 * text and photos laid into the plain area the art leaves free.
 *
 * SHARED FILE. The same bytes live in wedding-couple-app
 * (src/components/invite-card/recipe-art.tsx) and wedding-public-web
 * (src/components/invite/recipe-art.tsx); a test in each repo fails when the
 * two differ. It imports nothing but React so both builds take it as is
 * (public-web calls RecipeArt as a plain function and flattens the result), and it keeps to the card image renderer's rules (satori): flex layout
 * only, display:flex on every box with more than one child, no grid, no
 * color-mix, letter-spacing in px.
 */
import { Fragment, type CSSProperties, type ReactNode } from 'react';

export const RECIPE_W = 1080;
export const RECIPE_H = 1350;

/** The parts of a catalogue entry (shared-types InviteRecipe) this file reads. */
export interface RecipeShape {
  id: string;
  comp: string;
  art: string;
  font: string;
  mode: 'light' | 'dark';
  zone: { x: number; y: number; w: number; h: number };
  scrim: boolean;
  pass: { style: string; left: number; right: number; bottom: number };
}

export interface RecipeBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type RecipePhotoShape = 'arch' | 'circle' | 'rect';

export interface RecipeInput {
  r: RecipeShape;
  /** The artwork, already resolved by the host (a URL, or a data URI in the PNG renderer). */
  artSrc: string | null;
  names: { a: string; b: string };
  words: { host: string; invite: string; verse: string; verseRef: string };
  date: { weekday: string; long: string; day: string; month: string; year: string };
  /** The ceremony time, shown only when no venue is named. */
  loneTime: string;
  /** How many venue lines the host draws (0 to 2); the layout leaves room for them. */
  venueCount: number;
  /** The host's own venue band, drawn in recipeVenueBox (clipped, tested there). */
  venueBand: ReactNode;
  colors: { bg: string; ink: string; accent: string; panel: string; accBg: string };
  fonts: { display: string; body: string; label: string };
  /** Name weight and capitals, from the template or the couple's own type settings. */
  nw: number;
  upper: boolean;
  /** Top of the gate pass on this card (it rises with a dress-code row); 1350 for a cover. */
  passTop: number;
  mix: (a: string, pct: number, b: string) => string;
  alpha: (c: string, pct: number) => string;
  /** Draws one photo slot in the box (the host's own crop and placeholder). */
  photo: (key: 'cover' | 'second', box: RecipeBox, shape: RecipePhotoShape) => ReactNode;
}

/** The display faces: family stacks for the browser and the PNG renderer. */
export const RECIPE_FONTS: Record<string, string> = {
  manrope: "'Manrope', system-ui, sans-serif",
  cormorant: "'Cormorant Garamond', Georgia, serif",
  playfair: "'Playfair Display', Georgia, serif",
  vibes: "'Great Vibes', cursive",
};

/** Average glyph width as a share of the font size (lower case), per face. */
const GLYPH: Record<string, number> = { manrope: 0.56, cormorant: 0.46, playfair: 0.6, vibes: 0.42 };

/** Biggest size (up to `max`) at which `text` fits `width` on one line. */
export function recipeFit(text: string, width: number, max: number, font: string, upper = false, min = 30): number {
  const g = (GLYPH[font] ?? 0.56) * (upper ? 1.32 : 1);
  const len = Math.max(1, (text || '').length);
  return Math.max(min, Math.min(max, Math.floor((width * 0.94) / (len * g))));
}

/** Pass heights by style, as the hosts draw them (card and glass: 260). */
const PASS_H = 260;
const VENUE_H = 132;
/** The least height the names and the date are given. */
const MIN_TEXT_H = 230;
/** A photo layout needs room for the photo too (about 260 px of it) above the names. */
const MIN_PHOTO_H = 470;

/** The text area: the plain zone, inset, above the pass (and the venue lines). */
export function recipeContent(r: RecipeShape, passTop: number, venues: number): RecipeBox & { venueTop: number; lifted: boolean } {
  const z = r.zone;
  const inset = r.art === 'full' ? 48 : 40;
  // Never closer than 90 to the card edge, as on the classics, and never narrower than 720
  // (two venue columns need that much).
  let left = Math.max(90, z.x + inset);
  const right = Math.min(RECIPE_W - 90, z.x + z.w - inset);
  let width = right - left;
  if (width < 720) {
    left = Math.max(60, left - (720 - width) / 2);
    width = 720;
  }
  let top = z.y + (r.art === 'top' ? 20 : inset);
  const floor = passTop - 28;
  const venueTop = venues > 0 ? floor - VENUE_H : floor;
  const bottom = venues > 0 ? venueTop - 12 : floor;
  // Too little plain room (a short zone with venues and a dress row): the text
  // rises over the art on a soft panel rather than being squeezed.
  const min = r.comp.startsWith('photo') ? MIN_PHOTO_H : MIN_TEXT_H;
  const lifted = bottom - top < min;
  if (lifted) top = bottom - min;
  return { left: Math.min(left, RECIPE_W - width - 60), top, width, height: bottom - top, venueTop, lifted };
}

/** The venue lines' box (wcz VENUE_BOXES), before any dress-code lift. */
export function recipeVenueBox(r: RecipeShape): RecipeBox & { align: 'center'; stack: false; fs: [number, number, number] } {
  const c = recipeContent(r, recipePassTop(r), 1);
  return { left: c.left, top: c.venueTop, width: c.width, height: VENUE_H, align: 'center', stack: false, fs: [19, 24, 19] };
}

/** Where a pass sits on an artwork card, before any dress-code lift. */
export function recipePassTop(r: RecipeShape): number {
  return RECIPE_H - r.pass.bottom - PASS_H;
}

/** The photo slots a comp uses and their natural size (the crop dialog's aspect). */
export function recipeSlots(r: RecipeShape): { key: 'cover' | 'second'; w: number; h: number; shape: RecipePhotoShape }[] {
  const c = recipeContent(r, recipePassTop(r), 0);
  const ph = photoBoxes(r.comp, c);
  return ph.map((p) => ({ key: p.key, w: Math.round(p.box.width), h: Math.round(p.box.height), shape: p.shape }));
}

function photoBoxes(comp: string, c: RecipeBox): { key: 'cover' | 'second'; box: RecipeBox; shape: RecipePhotoShape }[] {
  const cx = c.left + c.width / 2;
  /** Leave the names and the date about 210 px under the photo. */
  const room = Math.max(140, c.height - 210);
  /** A w x h box shrunk (same shape) until it fits the room. */
  const fitIn = (w: number, h: number) => (h > room ? { w: (w * room) / h, h: room } : { w, h });
  if (comp === 'photo-arch') {
    const { w, h } = fitIn(Math.min(c.width * 0.6, 500), Math.min(c.width * 0.6, 500) * 1.2);
    return [{ key: 'cover', shape: 'arch', box: { left: cx - w / 2, top: c.top, width: w, height: h } }];
  }
  if (comp === 'photo-circle') {
    const { w } = fitIn(Math.min(c.width * 0.56, 460), Math.min(c.width * 0.56, 460));
    return [{ key: 'cover', shape: 'circle', box: { left: cx - w / 2, top: c.top, width: w, height: w } }];
  }
  if (comp === 'photo-rect') {
    const { w, h } = fitIn(c.width, c.width * 0.66);
    return [{ key: 'cover', shape: 'rect', box: { left: cx - w / 2, top: c.top, width: w, height: h } }];
  }
  if (comp === 'photo-duo') {
    const gap = 24;
    const { w, h } = fitIn((c.width - gap) / 2, ((c.width - gap) / 2) * 1.25);
    const left = cx - w - gap / 2;
    return [
      { key: 'cover', shape: 'rect', box: { left, top: c.top, width: w, height: h } },
      { key: 'second', shape: 'rect', box: { left: left + w + gap, top: c.top, width: w, height: h } },
    ];
  }
  return [];
}

type Style = CSSProperties;

/** Height of each layout at scale 1, full and compact (measured from the drawings below, with a margin). */
const NEED: Record<string, number> = { classic: 750, verse: 520, datebig: 530, monogram: 690, editorial: 730 };
const NEED_COMPACT: Record<string, number> = { classic: 300, verse: 300, datebig: 380, monogram: 330, editorial: 320 };

export function RecipeArt(p: RecipeInput): ReactNode {
  const { r, colors: col, fonts: f, names, words: w, date: dt } = p;
  const font = r.font;
  const script = font === 'vibes';
  const upper = script ? false : p.upper;
  const c = recipeContent(r, p.passTop, p.venueCount);
  // Each layout's height at scale 1 (names at their largest). The scale is
  // what fits the room left; below 0.72 the compact layout (names on one
  // line, the date) takes over so nothing has to be squeezed.
  const photoComp = r.comp.startsWith('photo');
  const full = NEED[r.comp] ?? 740;
  const compact = !photoComp && c.height / full < 0.72;
  const k = Math.max(0.42, Math.min(1.08, c.height / (compact ? (NEED_COMPACT[r.comp] ?? 300) : full)));
  const mu = (pct: number) => p.mix(col.ink, pct, col.bg);
  const S = (n: number) => Math.round(n * k);
  const a = names.a;
  const b = names.b;
  const ini = { a: (a[0] ?? '').toUpperCase(), b: (b[0] ?? '').toUpperCase() };

  const box = (extra: Style): Style => ({ display: 'flex', ...extra });
  const colm = (extra: Style): Style => ({ display: 'flex', flexDirection: 'column', ...extra });
  const label = (size: number, color: string, extra: Style = {}): Style => ({
    fontFamily: f.label,
    fontSize: size,
    letterSpacing: Math.round(size * 0.28),
    textTransform: 'uppercase',
    color,
    flexShrink: 0,
    ...extra,
  });
  const nameStyle = (size: number, extra: Style = {}): Style => ({
    fontFamily: f.display,
    fontSize: size,
    fontWeight: script ? 400 : font === 'manrope' ? p.nw : Math.max(400, Math.min(600, p.nw + 200)),
    textTransform: upper ? 'uppercase' : 'none',
    letterSpacing: upper ? Math.round(size * 0.06) : script ? 0 : Math.round(size * -0.01),
    lineHeight: script ? 1.2 : 1.05,
    color: col.ink,
    flexShrink: 0,
    ...extra,
  });
  const body = (size: number, color: string, extra: Style = {}): Style => ({ fontFamily: f.body, fontSize: size, color, flexShrink: 0, ...extra });
  const amp = (size: number) => (
    <span style={{ fontFamily: RECIPE_FONTS.vibes, fontWeight: 400, color: col.accent, fontSize: Math.round(size * (script ? 0.9 : 0.8)), margin: `0 ${Math.round(size * 0.22)}px` }}>&amp;</span>
  );
  const align = r.comp === 'editorial' ? 'flex-start' : 'center';
  const ta = r.comp === 'editorial' ? 'left' : 'center';

  /** "Andrew & Franciana" on one line, fitted to the content width. */
  const oneLine = (max: number) => {
    const size = recipeFit(`${a} & ${b}`, c.width, S(max) * (script ? 1.25 : 1), font, upper, 34);
    return (
      <div key="one" style={box({ justifyContent: align, alignItems: 'baseline', whiteSpace: 'nowrap', ...nameStyle(size) })}>
        <span>{a}</span>
        {amp(size)}
        <span>{b}</span>
      </div>
    );
  };
  /** The two names one under the other, the ampersand between. */
  const stacked = (max: number) => {
    const longer = a.length >= b.length ? a : b;
    const size = recipeFit(longer, c.width, S(max) * (script ? 1.25 : 1), font, upper, 40);
    return [
      <div key="a" style={nameStyle(size, { textAlign: ta })}>{a}</div>,
      <div key="amp" style={box({ justifyContent: align, margin: `${S(2)}px 0` })}>{amp(size * 0.9)}</div>,
      <div key="b" style={nameStyle(size, { textAlign: ta })}>{b}</div>,
    ];
  };
  const rule = (width: number, m: number) => <div key={`rule${m}`} style={{ width, height: 2, flexShrink: 0, background: col.accent, margin: `${S(m)}px 0` }} />;
  const dateBlock = (big: number) => [
    <div key="wd" style={label(S(22), mu(70))}>{dt.weekday}</div>,
    <div key="dl" style={body(S(big), col.ink, { fontWeight: 500, marginTop: S(8), letterSpacing: -1 })}>{dt.long}</div>,
    p.loneTime ? <div key="tm" style={body(S(28), mu(72), { marginTop: S(10) })}>{p.loneTime}</div> : null,
  ];
  const hostLine = (mb: number) => <div key={`host${mb}`} style={label(S(21), mu(72), { marginBottom: S(mb), textAlign: ta, maxWidth: c.width })}>{w.host}</div>;
  const invite = (mt: number) => <div key={`inv${mt}`} style={body(S(30), mu(74), { marginTop: S(mt), textAlign: ta, maxWidth: c.width, lineHeight: 1.3 })}>{w.invite}</div>;

  // Photos first (they take the top of the content area), then the words under them.
  const photos = photoBoxes(r.comp, c);
  const below = photos.length > 0 ? Math.max(...photos.map((x) => x.box.top + x.box.height)) + S(30) : c.top;
  const textBox = { left: c.left, top: below, width: c.width, height: c.top + c.height - below };

  let inner: ReactNode[] = [];
  const compactDate = [
    <div key="cd" style={body(S(46), col.ink, { fontWeight: 500, marginTop: S(4), letterSpacing: -1 })}>{dt.long}</div>,
    <div key="cw" style={label(S(20), mu(70), { marginTop: S(8) })}>{p.loneTime ? `${dt.weekday} · ${p.loneTime}` : dt.weekday}</div>,
  ];
  switch (compact ? `${r.comp}:compact` : r.comp) {
    case 'datebig:compact':
      inner = [
        oneLine(84),
        <div key="day" style={{ fontFamily: f.display, fontSize: S(170), lineHeight: 1, color: col.accent, marginTop: S(10), fontWeight: script ? 400 : 500, flexShrink: 0 }}>{dt.day}</div>,
        <div key="my" style={label(S(24), col.ink, { marginTop: S(4) })}>{`${dt.month} ${dt.year}`}</div>,
        <div key="wd" style={label(S(18), mu(70), { marginTop: S(10) })}>{p.loneTime ? `${dt.weekday} · ${p.loneTime}` : dt.weekday}</div>,
      ];
      break;
    case 'monogram:compact': {
      const ring = S(150);
      inner = [
        <div key="m" style={box({ width: ring, height: ring, flexShrink: 0, borderRadius: ring / 2, border: `2px solid ${col.accent}`, alignItems: 'center', justifyContent: 'center', marginBottom: S(18) })}>
          <div style={box({ alignItems: 'baseline', fontFamily: f.display, fontSize: S(62), color: col.ink, lineHeight: 1 })}>
            <span>{ini.a}</span>
            <span style={{ fontFamily: RECIPE_FONTS.vibes, color: col.accent, fontSize: S(42), margin: `0 ${S(5)}px` }}>&amp;</span>
            <span>{ini.b}</span>
          </div>
        </div>,
        oneLine(76),
        rule(64, 16),
        ...compactDate,
      ];
      break;
    }
    case 'classic:compact':
    case 'verse:compact':
    case 'editorial:compact':
      inner = [hostLine(16), oneLine(88), rule(72, 18), ...compactDate];
      break;
    case 'verse':
      inner = [
        <div key="v" style={{ fontFamily: f.display, fontStyle: 'italic', fontSize: S(w.verse.length > 110 ? 34 : w.verse.length > 70 ? 40 : 46), lineHeight: 1.3, color: col.ink, textAlign: 'center', maxWidth: c.width }}>{w.verse}</div>,
        w.verseRef ? <div key="vr" style={label(S(20), mu(70), { marginTop: S(14) })}>{w.verseRef}</div> : null,
        rule(80, 26),
        oneLine(92),
        <div key="d" style={body(S(40), col.ink, { marginTop: S(18), fontWeight: 500 })}>{dt.long}</div>,
        <div key="w" style={label(S(20), mu(70), { marginTop: S(10) })}>{dt.weekday}</div>,
        p.loneTime ? <div key="t" style={body(S(26), mu(72), { marginTop: S(8) })}>{p.loneTime}</div> : null,
      ];
      break;
    case 'datebig':
      inner = [
        hostLine(22),
        oneLine(88),
        <div key="day" style={{ fontFamily: f.display, fontSize: S(250), lineHeight: 1, color: col.accent, marginTop: S(18), fontWeight: script ? 400 : 500 }}>{dt.day}</div>,
        <div key="my" style={label(S(28), col.ink, { marginTop: S(6) })}>{`${dt.month} ${dt.year}`}</div>,
        <div key="wd" style={label(S(20), mu(70), { marginTop: S(14) })}>{p.loneTime ? `${dt.weekday} · ${p.loneTime}` : dt.weekday}</div>,
      ];
      break;
    case 'monogram': {
      const ring = S(250);
      inner = [
        <div key="m" style={box({ width: ring, height: ring, borderRadius: ring / 2, border: `2px solid ${col.accent}`, alignItems: 'center', justifyContent: 'center', marginBottom: S(28) })}>
          <div style={box({ alignItems: 'baseline', fontFamily: f.display, fontSize: S(104), color: col.ink, lineHeight: 1 })}>
            <span>{ini.a}</span>
            <span style={{ fontFamily: RECIPE_FONTS.vibes, color: col.accent, fontSize: S(70), margin: `0 ${S(8)}px` }}>&amp;</span>
            <span>{ini.b}</span>
          </div>
        </div>,
        hostLine(16),
        oneLine(80),
        invite(18),
        rule(72, 24),
        ...dateBlock(46),
      ];
      break;
    }
    case 'editorial':
      inner = [
        hostLine(26),
        ...stacked(150),
        <div key="r" style={{ width: c.width, height: 1, background: mu(30), margin: `${S(30)}px 0 ${S(22)}px` }} />,
        <div key="d" style={box({ width: c.width, justifyContent: 'space-between', alignItems: 'baseline' })}>
          <div style={body(S(44), col.ink, { fontWeight: 500 })}>{dt.long}</div>
          <div style={label(S(20), mu(70))}>{p.loneTime ? `${dt.weekday} · ${p.loneTime}` : dt.weekday}</div>
        </div>,
        invite(18),
      ];
      break;
    case 'photo-arch':
    case 'photo-circle':
    case 'photo-rect':
    case 'photo-duo': {
      const kk = Math.max(0.5, Math.min(1, textBox.height / 260));
      const T = (n: number) => Math.round(n * kk);
      const size = recipeFit(`${a} & ${b}`, c.width, T(80) * (script ? 1.25 : 1), font, upper, 32);
      inner = [
        <div key="h" style={label(T(19), mu(72), { marginBottom: T(12) })}>{w.host}</div>,
        <div key="n" style={box({ justifyContent: 'center', alignItems: 'baseline', whiteSpace: 'nowrap', ...nameStyle(size) })}>
          <span>{a}</span>
          {amp(size)}
          <span>{b}</span>
        </div>,
        <div key="d" style={body(T(36), col.ink, { marginTop: T(16), fontWeight: 500 })}>{dt.long}</div>,
        <div key="w" style={label(T(19), mu(70), { marginTop: T(8) })}>{p.loneTime ? `${dt.weekday} · ${p.loneTime}` : dt.weekday}</div>,
      ];
      break;
    }
    default:
      inner = [hostLine(26), ...stacked(132), invite(24), rule(84, 26), ...dateBlock(52)];
  }

  const tb = photos.length > 0 ? textBox : c;
  const scrimPad = 34;

  return (
    <>
      {p.artSrc ? (
        // The artwork is decoration (alt=""). One file serves both repos, so the
        // disable names no rule: public-web's Next rules do not exist in the couple app.
        // eslint-disable-next-line
        <img src={p.artSrc} alt="" width={RECIPE_W} height={RECIPE_H} style={{ position: 'absolute', left: 0, top: 0, width: RECIPE_W, height: RECIPE_H }} />
      ) : null}
      {r.scrim || c.lifted ? (
        <div
          style={{
            position: 'absolute',
            left: c.left - scrimPad,
            top: c.top - scrimPad,
            width: c.width + scrimPad * 2,
            height: (p.venueCount > 0 ? c.venueTop + VENUE_H : c.top + c.height) - c.top + scrimPad * 2,
            borderRadius: 28,
            background: p.alpha(col.bg, r.mode === 'dark' ? 82 : 86),
          }}
        />
      ) : null}
      {photos.map((x) => (
        <Fragment key={x.key}>{p.photo(x.key, x.box, x.shape)}</Fragment>
      ))}
      <div
        style={colm({
          position: 'absolute',
          left: tb.left,
          top: tb.top,
          width: tb.width,
          height: Math.max(120, tb.height),
          justifyContent: 'center',
          alignItems: align,
          textAlign: ta,
          overflow: 'hidden',
        })}
      >
        {inner.filter((x) => x !== null)}
      </div>
      {p.venueBand}
    </>
  );
}
