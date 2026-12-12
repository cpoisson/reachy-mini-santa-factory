//! Drawing pieces shared by the scenes: easing, the sticker text of the title.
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
