//! Drawing pieces shared by the shots: easing, the sticker text, the workshop tags, sparkles,
//! snow, confetti.
use fframes::{FFramesContext, FontQuery, Frame, Svgr, animation::AnimationRuntime, animation::Easing};
use std::sync::OnceLock;

pub const W: f32 = 1920.;
pub const H: f32 = 1080.;

// ---- colours: the game's (content/picks.json, web/styles/factory.css)
pub const RED: &str = "#e5343a";
pub const GREEN: &str = "#2fa35a";
pub const YELLOW: &str = "#ffd21e";
pub const CREAM: &str = "#fff6e0";
pub const INK: &str = "#3a2414";
pub const GOLD: &str = "#ffc93a";
pub const NIGHT: &str = "#0b1433";
/// The dark outline of the sticker text.
pub const OUTLINE: &str = "#4a1410";

/// Archivo (OFL), Black 900 and ExtraBold 800, in media/.
pub const FONT: &str = "Archivo";

// ---------------------------------------------------------------- easing

struct Eases {
    out: AnimationRuntime,
    inn: AnimationRuntime,
    in_out: AnimationRuntime,
    bouncy: AnimationRuntime,
    soft: AnimationRuntime,
}

fn eases() -> &'static Eases {
    static E: OnceLock<Eases> = OnceLock::new();
    E.get_or_init(|| Eases {
        out: AnimationRuntime::new(1.0, &Easing::EaseOut),
        inn: AnimationRuntime::new(1.0, &Easing::EaseIn),
        in_out: AnimationRuntime::new(1.0, &Easing::EaseInOut),
        bouncy: AnimationRuntime::new(f32::MAX, &Easing::Spring { mass: 1.0, stiffness: 260.0, damping: 12.0 }),
        soft: AnimationRuntime::new(f32::MAX, &Easing::Spring { mass: 1.0, stiffness: 170.0, damping: 18.0 }),
    })
}

fn tween(rt: &AnimationRuntime, t: f32, start: f32, dur: f32) -> f32 {
    let p = ((t - start) / dur).clamp(0.0, 1.0);
    rt.solve(&p).clamp(0.0, 1.0)
}
/// Ease-out progress 0..1 of a tween starting at `s`, lasting `d`.
pub fn out(t: f32, s: f32, d: f32) -> f32 { tween(&eases().out, t, s, d) }
pub fn inn(t: f32, s: f32, d: f32) -> f32 { tween(&eases().inn, t, s, d) }
pub fn in_out(t: f32, s: f32, d: f32) -> f32 { tween(&eases().in_out, t, s, d) }
fn spring(rt: &AnimationRuntime, t: f32, start: f32) -> f32 {
    if t <= start { 0.0 } else { rt.solve(&(t - start)) }
}
/// Spring progress from `s`: overshoots past 1, settles at 1.
pub fn bouncy(t: f32, s: f32) -> f32 { spring(&eases().bouncy, t, s) }
pub fn soft(t: f32, s: f32) -> f32 { spring(&eases().soft, t, s) }
pub fn lerp(a: f32, b: f32, p: f32) -> f32 { a + (b - a) * p }
/// Linear 0..1 between two times.
pub fn ramp(t: f32, s: f32, e: f32) -> f32 { ((t - s) / (e - s)).clamp(0.0, 1.0) }

/// Deterministic noise in 0..1.
pub fn hash01(i: i32) -> f32 {
    let x = (i as f32 * 12.9898 + 78.233).sin() * 43758.547;
    x - x.floor()
}

pub fn tr(x: f32, y: f32) -> String { format!("translate({x:.1} {y:.1})") }
pub fn trs(x: f32, y: f32, s: f32, r: f32) -> String { format!("translate({x:.1} {y:.1}) rotate({r:.2}) scale({:.4})", s.max(0.0001)) }

// ---------------------------------------------------------------- text

/// Width of `text` in the video font, measured (falls back to an estimate if the font is missing).
pub fn text_w<'a>(frame: &mut Frame, ctx: &FFramesContext<'a, '_>, text: &'a str, size: f32, weight: u16) -> f32 {
    let font = FontQuery { family: FONT, size: size.round() as usize, weight, ..Default::default() };
    frame.text_width(ctx, font, text).map(|w| w as f32).unwrap_or(text.chars().count() as f32 * size * 0.62)
}

/// Sticker text centred on (0, 0) baseline: a thick dark outline, a soft drop shadow, the fill.
pub fn sticker<'a>(text: String, size: f32, fill: &'a str, weight: u16) -> Svgr<'a> {
    let sw = (size * 0.16).max(6.);
    let dy = size * 0.07;
    fframes::svgr!(
        <g>
            <text x="0" y={dy} font-family={FONT} font-weight={weight} font-size={size} text-anchor="middle" fill="#000" fill-opacity="0.28" stroke="#000" stroke-opacity="0.28" stroke-width={sw} stroke-linejoin="round">{text.clone()}</text>
            <text x="0" y="0" font-family={FONT} font-weight={weight} font-size={size} text-anchor="middle" fill={OUTLINE} stroke={OUTLINE} stroke-width={sw} stroke-linejoin="round">{text.clone()}</text>
            <text x="0" y="0" font-family={FONT} font-weight={weight} font-size={size} text-anchor="middle" fill={fill}>{text}</text>
        </g>
    )
}

/// One word dropping in on a bouncy spring at `at` (local seconds `t`), centred at (x, y).
pub fn word<'a>(t: f32, at: f32, text: &str, x: f32, y: f32, size: f32, fill: &'a str) -> Svgr<'a> {
    if t < at {
        return Svgr::empty();
    }
    let s = bouncy(t, at);
    let lift = (1. - soft(t, at)) * size * 0.9;
    let rot = (1. - s) * 8.;
    fframes::svgr!(<g transform={trs(x, y - lift, s, rot)} opacity={ramp(t, at, at + 0.08)}>{sticker(text.to_string(), size, fill, 900)}</g>)
}

// ---------------------------------------------------------------- shapes

/// A four-pointed sparkle of radius 1, scaled by the caller.
const STAR: &str = "M0,-1 C0.12,-0.12 0.12,-0.12 1,0 C0.12,0.12 0.12,0.12 0,1 C-0.12,0.12 -0.12,0.12 -1,0 C-0.12,-0.12 -0.12,-0.12 0,-1Z";

/// A burst of sparkles around (cx, cy) from `at`: they fly out, twinkle and vanish in ~0.9 s.
pub fn sparkles<'a>(t: f32, at: f32, cx: f32, cy: f32, rx: f32, ry: f32, n: i32, seed: i32) -> Svgr<'a> {
    let k = t - at;
    if !(0.0..1.0).contains(&k) {
        return Svgr::empty();
    }
    let stars: Vec<Svgr> = (0..n)
        .map(|i| {
            let a = (i as f32 / n as f32) * std::f32::consts::TAU + hash01(seed * 31 + i) * 0.6;
            let d = 0.75 + 0.5 * hash01(seed * 17 + i);
            let delay = hash01(seed * 7 + i) * 0.15;
            let p = out(k, delay, 0.7);
            let x = cx + a.cos() * rx * d * (0.55 + 0.45 * p);
            let y = cy + a.sin() * ry * d * (0.55 + 0.45 * p);
            let life = ramp(k, delay, delay + 0.08) * (1. - ramp(k, delay + 0.45, delay + 0.85));
            let r = (10. + 14. * hash01(seed * 3 + i)) * life;
            let fill = [GOLD, CREAM, YELLOW][(i % 3) as usize];
            fframes::svgr!(<path d={STAR} fill={fill} transform={trs(x, y, r, 0.)} opacity={life} />)
        })
        .collect();
    fframes::svgr!(<g>{stars}</g>)
}

/// Falling snow over the whole frame at global time `g`; `amount` 0..1 fades it in and out.
/// The flakes follow the global clock, so the snow goes on across cuts.
pub fn snow<'a>(g: f32, amount: f32) -> Svgr<'a> {
    if amount <= 0.01 {
        return Svgr::empty();
    }
    let flakes: Vec<Svgr> = (0..70)
        .map(|i| {
            let big = i % 9 == 0;
            let speed = if big { 150. } else { 55. + 70. * hash01(i * 3) };
            let r = if big { 9. + 6. * hash01(i * 5) } else { 2.2 + 3.2 * hash01(i * 5) };
            let span = H + 80.;
            let y = (hash01(i * 7) * span + g * speed).rem_euclid(span) - 40.;
            let x = hash01(i * 11) * W + (g * (0.6 + hash01(i)) + i as f32).sin() * 30.;
            let o = amount * if big { 0.35 } else { 0.55 + 0.35 * hash01(i * 13) };
            if big {
                fframes::svgr!(<circle cx={x} cy={y} r={r} fill="#ffffff" opacity={o} filter="url(#soft)" />)
            } else {
                fframes::svgr!(<circle cx={x} cy={y} r={r} fill="#ffffff" opacity={o} />)
            }
        })
        .collect();
    fframes::svgr!(<g>{flakes}</g>)
}

/// Confetti raining from the top from `at` (local seconds `t`).
pub fn confetti<'a>(t: f32, at: f32, n: i32) -> Svgr<'a> {
    let k = t - at;
    if k < 0. {
        return Svgr::empty();
    }
    let colours = [RED, GREEN, YELLOW, CREAM, GOLD];
    let bits: Vec<Svgr> = (0..n)
        .map(|i| {
            let x0 = hash01(i * 5 + 1) * W;
            let delay = hash01(i * 9 + 2) * 0.9;
            let kk = k - delay;
            if kk < 0. {
                return Svgr::empty();
            }
            let fall = 260. + 240. * hash01(i * 13 + 3);
            let y = -30. + kk * fall + 40. * kk * kk;
            let x = x0 + (kk * (2. + 3. * hash01(i)) + i as f32).sin() * 40.;
            let spin = kk * (200. + 300. * hash01(i * 3)) + 90. * hash01(i * 17);
            let flip = (kk * (6. + 4. * hash01(i * 19))).cos();
            let w = 12. + 8. * hash01(i * 23);
            let fill = colours[(i % 5) as usize];
            fframes::svgr!(
                <g transform={format!("translate({x:.1} {y:.1}) rotate({spin:.1}) scale(1 {:.3})", flip.abs().max(0.15))}>
                    <rect x={-w / 2.} y="-5" width={w} height="10" rx="2" fill={fill} />
                </g>
            )
        })
        .collect();
    fframes::svgr!(<g>{bits}</g>)
}

// ---------------------------------------------------------------- the workshop tag

/// What to do in a workshop, on a gift tag centred on (cx, cy) (most often the bottom of the
/// frame): it springs up from below, tilted, with a sparkle burst, sways a little, and drops
/// away at `until`.
#[allow(clippy::too_many_arguments)]
pub fn tag<'a>(frame: &mut Frame, ctx: &FFramesContext<'a, '_>, t: f32, at: f32, until: f32, text: &'a str, fill: &'a str, ink: &'a str, cx: f32, cy: f32) -> Svgr<'a> {
    if t < at || t > until + 0.3 {
        return Svgr::empty();
    }
    let size = 92.;
    let tw = text_w(frame, ctx, text, size, 900);
    let w = tw + 120.;
    let h = 150.;
    let s = bouncy(t, at);
    let rise = (1. - soft(t, at)) * 260.;
    let leave = inn(t, until, 0.25);
    let sway = ((t - at) * 2.4).sin() * 1.2 * ramp(t, at + 0.4, at + 0.8);
    let rot = -6. * (1. - s) + sway - 3.;
    let y = cy + rise + leave * 300.;
    fframes::svgr!(
        <g>
            <g transform={trs(cx, y, lerp(0.6, 1.0, s.min(1.2)), rot)} opacity={1. - leave}>
                // the tag: a shadow, the card with a punched hole and a string
                <rect x={-w / 2. + 6.} y={-h / 2. + 12.} width={w} height={h} rx="34" fill="#000" fill-opacity="0.25" />
                <rect x={-w / 2.} y={-h / 2.} width={w} height={h} rx="34" fill={fill} stroke={CREAM} stroke-width="8" />
                <rect x={-w / 2. + 16.} y={-h / 2. + 16.} width={w - 32.} height={h - 32.} rx="22" fill="none" stroke={CREAM} stroke-opacity="0.55" stroke-width="3" stroke-dasharray="10 10" />
                <circle cx={-w / 2. + 4.} cy="0" r="20" fill={CREAM} />
                <circle cx={-w / 2. + 4.} cy="0" r="10" fill={OUTLINE} fill-opacity="0.6" />
                <text x="0" y={size * 0.36} font-family={FONT} font-weight="900" font-size={size} text-anchor="middle" fill={ink}>{text}</text>
            </g>
            {sparkles(t, at + 0.05, cx, cy, w * 0.62, 120., 12, (at * 10.) as i32)}
        </g>
    )
}

/// A line of words centred on `cx`, laid out from their measured widths, each dropping in on
/// its own spring, `stagger` seconds apart from `at`.
#[allow(clippy::too_many_arguments)]
pub fn line<'a>(frame: &mut Frame, ctx: &FFramesContext<'a, '_>, t: f32, at: f32, stagger: f32, words: &[&'a str], cx: f32, y: f32, size: f32, fill: &'a str) -> Svgr<'a> {
    let space = size * 0.28;
    let widths: Vec<f32> = words.iter().map(|w| text_w(frame, ctx, w, size, 900)).collect();
    let total = widths.iter().sum::<f32>() + space * (words.len() as f32 - 1.);
    let mut x = cx - total / 2.;
    let parts: Vec<Svgr> = words
        .iter()
        .zip(&widths)
        .enumerate()
        .map(|(i, (w, ww))| {
            let s = word(t, at + i as f32 * stagger, w, x + ww / 2., y, size, fill);
            x += ww + space;
            s
        })
        .collect();
    fframes::svgr!(<g>{parts}</g>)
}
