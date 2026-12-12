//! Santa's Toy Factory: the hero promo, about a minute, 1920x1080 at 30 fps, in English.
//!
//! Reachy Mini, the foreman, at his desk on Christmas Eve: the room lights up and he wakes; the
//! camera dives into his TV, where the game plays: Micro Duck's slide on the rink, the five
//! workshops (cutting back to Reachy reacting), the launch (the doors open, the elastic, the
//! sleigh flies on the release), the ten ducks, the hug and the photo, the duck choir (the solo,
//! then everyone); the end card is Reachy beside his TV.
//!
//! The timeline is cut.mjs (src/cut.rs is written from it): the desk scenes are rendered by
//! desk/film.mjs, the game's by capture/shoot.mjs, all in footage/en/. The sound is one file,
//! media/soundtrack.wav (music/render.mjs, then music/mix.mjs: the game's music, the choir's
//! voices, Reachy's lines in his conversation voice). The only words drawn here are the title, the
//! end card's line and the model's credit.
use fframes::{AudioMap, AudioTimestamp::*, AudioTrack, Clip, Color, Duration, FFramesContext, Frame, Overlap, Scene, Scenes, Svgr, Video, include_media_dir};

#[allow(dead_code)]
mod draw;
use draw::*;
mod cut;

include_media_dir!(pub struct PromoMedia, "media", stereo);

pub const WIDTH: usize = 1920;
pub const HEIGHT: usize = 1080;

/// The render's language: the footage folder (footage/<code>/). The promo is English.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Lang {
    En,
}

impl Lang {
    pub fn parse(code: &str) -> Option<Self> {
        match code {
            "en" => Some(Lang::En),
            _ => None,
        }
    }
    pub fn code(self) -> &'static str { "en" }
}

/// A shot that starts on the TV at the end of a push (desk/film.mjs: the screen fills 97 % of the
/// frame's width, and shows 88 % of the game's width): it starts that much zoomed, on the same
/// point of the game, and opens to the full frame; a short dissolve hides the TV's own light.
const TV_ZOOM: f32 = 1. / (0.88 * 0.97);
const ZOOM_OPEN: f32 = 0.8;
const DISSOLVE: f32 = 0.2;

#[derive(Debug)]
pub struct Part {
    name: &'static str,
    clip: Clip<'static>,
    at: f32,
    len: f32,
    ov: f32,
    zoom_in: bool,
}

pub struct PromoVideo {
    parts: Vec<Part>,
}

impl PromoVideo {
    pub fn new(_lang: Lang) -> Self {
        let parts = cut::SCENES
            .iter()
            .map(|&(name, file, at, end, src, zoom_in)| {
                let ov = if zoom_in { DISSOLVE } else { 0. };
                // a frame more than the scene, so that rounding never shows a missing frame
                let clip = Clip::new(file, (src - ov) as f64..(src + (end - at) + 1. / 30.) as f64);
                Part { name, clip, at, len: end - at, ov, zoom_in }
            })
            .collect();
        Self { parts }
    }
}

impl Scene for Part {
    fn name(&self) -> &'static str { self.name }
    // a hair over the whole frames, so the cuts stay on the music's grid
    fn duration(&self) -> Duration<'_> { Duration::Seconds(self.len + 0.001) }
    fn overlap(&self) -> Overlap { if self.ov > 0. { Overlap::Previous(self.ov + 0.001) } else { Overlap::None } }

    fn render_frame<'a>(&'a self, mut frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        // u: seconds from the scene's start (negative during its dissolve in); g: global seconds
        let u = frame.seconds() - self.ov;
        let g = self.at + u;
        let picture = self.clip.image(&frame, ctx).map(|img| fframes::svgr!(<image href={img.href()} x="0" y="0" width="1920" height="1080" />));
        // the way in from the TV: zoomed on the game point at the middle of the screen (44 % of
        // its width, half its height), opening to the whole frame
        let (scale, alpha) = if self.zoom_in {
            let k = in_out(u, 0., ZOOM_OPEN);
            (lerp(TV_ZOOM, 1., k), ramp(u, -self.ov, 0.))
        } else {
            (1., 1.)
        };
        let (fx, fy) = (0.44 * W, 0.5 * H);
        let k = if self.zoom_in { in_out(u, 0., ZOOM_OPEN) } else { 1. };
        let (cx, cy) = (lerp(fx, W / 2., k), lerp(fy, H / 2., k));
        let transform = format!("translate({:.2} {:.2}) scale({:.5}) translate({:.2} {:.2})", W / 2., H / 2., scale, -cx, -cy);
        let words = self.words(&mut frame, ctx, u, g);
        fframes::svgr!(
            <g opacity={alpha}>
                <rect x="0" y="0" width="1920" height="1080" fill="#000" />
                <g transform={transform}>{picture}</g>
                {words}
            </g>
        )
    }
}

impl Part {
    /// The only words of the film: the title over the waking room, the end card's line and the
    /// model's credit.
    fn words<'a>(&'a self, frame: &mut Frame, ctx: &FFramesContext<'a, '_>, u: f32, g: f32) -> Svgr<'a> {
        match self.name {
            "wake" => {
                let (t0, t1) = cut::TITLE;
                if g < t0 - 0.1 || g > t1 + 0.6 {
                    return Svgr::empty();
                }
                let t = g - t0;
                let gone = inn(g, t1, 0.4);
                let l1 = line(frame, ctx, t, 0.0, 0.14, &["Santa's"], W / 2., 200., 104., CREAM);
                let l2 = line(frame, ctx, t, 0.45, 0.14, &["Toy", "Factory"], W / 2., 350., 140., GOLD);
                fframes::svgr!(
                    <g opacity={1. - gone} transform={tr(0., gone * -40.)}>
                        <rect x="0" y="0" width="1920" height="520" fill="url(#top)" opacity={ramp(t, 0., 0.4)} />
                        {l1}
                        {l2}
                    </g>
                )
            }
            "card" => {
                let size = 92.;
                let at = 0.5;
                let line1 = line(frame, ctx, u, at, 0.1, &["A", "game", "for", "Reachy", "Mini"], W / 2., 975., size, CREAM);
                let credit = "Reachy Mini 3D model: Pollen Robotics, CC BY-NC-SA 4.0";
                let fade = ramp(u, self.len - 0.6, self.len);
                fframes::svgr!(
                    <g>
                        <rect x="0" y="640" width="1920" height="440" fill="url(#bottom)" opacity={ramp(u, 0.2, 0.7)} />
                        {line1}
                        <text x="1890" y="1058" font-family={FONT} font-weight="800" font-size="22" text-anchor="end" fill={CREAM} fill-opacity={0.75 * ramp(u, at + 0.8, at + 1.2)}>{credit}</text>
                        <rect x="0" y="0" width="1920" height="1080" fill="#000" opacity={fade} />
                    </g>
                )
            }
            _ => Svgr::empty(),
        }
    }
}

impl Video for PromoVideo {
    const FPS: usize = 30;
    const WIDTH: usize = WIDTH;
    const HEIGHT: usize = HEIGHT;
    const BACKGROUND_COLOR: Color = Color::BLACK;

    fn duration(&self) -> Duration<'_> { Duration::Seconds(cut::END) }

    fn audio(&self) -> AudioMap<'_> {
        // the whole soundtrack is one file, mixed to this timeline (music/mix.mjs)
        AudioMap::from([AudioTrack::new("soundtrack.wav", Second(0.)..Eof)])
    }

    fn define_scenes(&self) -> Scenes<'_> { Scenes::from(self.parts.iter().map(|s| s as &dyn Scene).collect::<Vec<_>>()) }

    fn render_frame<'a>(&'a self, frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        fframes::svgr!(
            <svg xmlns="http://www.w3.org/2000/svg" width={WIDTH} height={HEIGHT} viewBox="0 0 1920 1080">
                <defs>
                    // a soft night shade behind the title, and under the end card's line
                    <linearGradient id="top" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="#0b1433" stop-opacity="0.75" />
                        <stop offset="1" stop-color="#0b1433" stop-opacity="0" />
                    </linearGradient>
                    <linearGradient id="bottom" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="#0b1433" stop-opacity="0" />
                        <stop offset="1" stop-color="#0b1433" stop-opacity="0.8" />
                    </linearGradient>
                </defs>
                {ctx.render_scenes(&frame)}
            </svg>
        )
    }
}
