//! Santa's Toy Factory (La Fabrique à jouets du Père Noël): a 45 s promo, 1920x1080 at 30 fps.
//!
//! The cut sits on the music (music/render.mjs, the game's own tunes):
//! - 0 to `SN` (5.45 s), "Silent Night" on the music box: the giant toy box in the snow at
//!   night, the title, Micro Duck slides in, with no elf hat yet.
//! - `SN` to `JB_END` (41.8 s), "Jingle Bells", one bar = `BAR` (1.82 s): the door opens on the
//!   first note and the same take rides into the mail room; then the workshops, two bars each
//!   (machine, wrapping, sleigh); Micro Duck's letter; midnight and the take-off; the round
//!   over the village; Santa gives him his hat; "Joyeux Noël".
//! - `JB_END` to `END`: the last chord rings over the end card.
//!
//! Every picture of the game is real footage (footage/*.mp4, filmed from the running game by
//! capture/shoot.mjs); the type, tags, sparkles, snow and confetti are drawn here.
use fframes::{
    AudioMap, AudioTimestamp::*, AudioTrack, Clip, Color, Duration, FFramesContext, Frame, Overlap, Scene, Scenes, Svgr,
    Video, include_media_dir,
};

mod draw;
use draw::*;

include_media_dir!(pub struct PromoMedia, "media", stereo);

pub const WIDTH: usize = 1920;
pub const HEIGHT: usize = 1080;

// ---------------------------------------------------------------- the music's grid (seconds)

/// Two bars of Silent Night at 66 BPM (3 beats a bar).
const SN: f32 = 6. * 60. / 66.;
/// One bar of Jingle Bells at 132 BPM (4 beats): one Silent Night beat is two of these beats.
const BAR: f32 = 4. * 60. / 132.;
const BEAT: f32 = BAR / 4.;
/// Bar `n` of Jingle Bells (0-based) starts at `jb(n)`.
const fn jb(n: f32) -> f32 { SN + n * BAR }
const JB_END: f32 = SN + 20. * BAR;
const END: f32 = 45.0;

// ---------------------------------------------------------------- the cut (global seconds)

const MACHINE_AT: f32 = jb(4.); // the chorus starts
const WRAP_AT: f32 = jb(6.);
const SLEIGH_AT: f32 = jb(8.);
const LETTER_AT: f32 = jb(10.);
/// The clock strikes midnight: two bars into the letter shot.
const MIDNIGHT_AT: f32 = jb(12.);
const ROUND_AT: f32 = jb(14.);
const HAT_AT: f32 = jb(16.);
const NOEL_AT: f32 = jb(18.);
const CARD_AT: f32 = JB_END;

/// How a shot comes in over the one before.
#[derive(Clone, Copy, PartialEq, Debug)]
enum Enter {
    Cut,
    /// Slides in from the right, like the next workshop down the conveyor.
    FromRight,
    /// Comes down from the top: the camera follows the sleigh up into the sky.
    FromTop,
    Dissolve,
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum Kind {
    Intro,
    Workshop,
    Midnight,
    Round,
    Hat,
    Noel,
    Card,
}

#[derive(Debug)]
/// One shot of footage: `cue` is the global second it is fully on screen, `src` the second of
/// its file shown at `cue`, `ov` the transition before the cue.
pub struct Shot {
    name: &'static str,
    kind: Kind,
    clip: Clip<'static>,
    cue: f32,
    len: f32,
    ov: f32,
    enter: Enter,
    /// The tag of the workshop, its text and colours.
    tag: Option<(&'static str, &'static str, &'static str)>,
    /// How the next shot comes in, and how long before its cue (filled in by `PromoVideo::new`).
    next: (Enter, f32),
}

impl Shot {
    #[allow(clippy::too_many_arguments)]
    fn new(name: &'static str, kind: Kind, file: &'static str, cue: f32, end: f32, src: f32, enter: Enter, ov: f32) -> Self {
        // on whole frames, so the scenes add up to the music's grid without drifting
        let snap = |s: f32| (s * 30.).round() / 30.;
        let (cue, len, ov) = (snap(cue), snap(end) - snap(cue), snap(ov));
        let clip = Clip::new(file, (src - ov) as f64..(src + len) as f64);
        Self { name, kind, clip, cue, len, ov, enter, tag: None, next: (Enter::Cut, 0.) }
    }
    fn tag(mut self, text: &'static str, fill: &'static str, ink: &'static str) -> Self {
        self.tag = Some((text, fill, ink));
        self
    }
}

pub struct PromoVideo {
    shots: Vec<Shot>,
}

impl PromoVideo {
    pub fn new() -> Self {
        use Enter::*;
        use Kind::*;
        let mut shots = vec![
            // the take from the snow to the mail room, from its first frame
            Shot::new("Intro", Intro, "intro.mp4", 0., MACHINE_AT, 0., Cut, 0.).tag("Le courrier", RED, CREAM),
            // the toy pops out at about 3.6 s of the file: 3.0 s into the shot
            Shot::new("Machine", Workshop, "machine.mp4", MACHINE_AT, WRAP_AT, 0.6, FromRight, 0.35).tag("La machine à cadeaux", GREEN, CREAM),
            Shot::new("Wrap", Workshop, "wrap.mp4", WRAP_AT, SLEIGH_AT, 0.45, FromRight, 0.35).tag("L'emballage", YELLOW, INK),
            Shot::new("Sleigh", Workshop, "sleigh.mp4", SLEIGH_AT, LETTER_AT, 0.4, FromRight, 0.35).tag("Le traîneau", RED, CREAM),
            // the letter shows from 0.15 s of the file; midnight is two bars in, as in the file
            Shot::new("Midnight", Midnight, "midnight.mp4", LETTER_AT, ROUND_AT, 0.35, FromRight, 0.35).tag("La lettre de Micro Duck", YELLOW, INK),
            Shot::new("Round", Round, "round.mp4", ROUND_AT, HAT_AT, 0.4, FromTop, 0.4).tag("La grande tournée", GREEN, CREAM),
            Shot::new("Hat", Hat, "hat.mp4", HAT_AT, NOEL_AT, 0.4, Dissolve, 0.4),
            Shot::new("Noel", Noel, "noel.mp4", NOEL_AT, CARD_AT, 0.3, Cut, 0.),
            Shot::new("Card", Card, "reachy.mp4", CARD_AT, END, 0.6, Dissolve, 0.5),
        ];
        for i in 0..shots.len() - 1 {
            shots[i].next = (shots[i + 1].enter, shots[i + 1].ov);
        }
        Self { shots }
    }
}

impl Default for PromoVideo {
    fn default() -> Self { Self::new() }
}

impl Scene for Shot {
    fn name(&self) -> &'static str { self.name }
    fn duration(&self) -> Duration<'_> { Duration::Seconds(self.len) }
    fn overlap(&self) -> Overlap { if self.ov > 0. { Overlap::Previous(self.ov) } else { Overlap::None } }

    fn render_frame<'a>(&'a self, mut frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        // u: seconds from the cue (negative during the transition in); g: global seconds
        let u = frame.seconds() - self.ov;
        let g = self.cue + u;
        let picture = self.clip.image(&frame, ctx).map(|img| fframes::svgr!(<image href={img.href()} x="0" y="0" width="1920" height="1080" />));

        // the way in: this shot over the one before
        let p = if self.ov > 0. { out(u, -self.ov, self.ov) } else { 1. };
        let (mut dx, mut dy, alpha) = match self.enter {
            Enter::FromRight => ((1. - p) * W, 0., 1.),
            Enter::FromTop => (0., -(1. - p) * H, 1.),
            Enter::Dissolve => (0., 0., in_out(u, -self.ov, self.ov)),
            Enter::Cut => (0., 0., 1.),
        };
        // the way out: under the next one, pushed a third of the way, a little darker
        let (next, nov) = self.next;
        let q = if nov > 0. { out(u, self.len - nov, nov) } else { 0. };
        let mut shade = 0.;
        match next {
            Enter::FromRight => {
                dx -= q * W * 0.3;
                shade = q * 0.35;
            }
            Enter::FromTop => {
                dy += q * H * 0.3;
                shade = q * 0.35;
            }
            _ => {}
        }

        let overlay = self.overlay(&mut frame, ctx, u, g);
        let tag = self.tag.map(|(text, fill, ink)| {
            let (at, until) = match self.kind {
                // the mail room comes into view at the end of the ride in
                Kind::Intro => (jb(2.) + 0.15, MACHINE_AT - 0.45),
                // under the letter card, gone before midnight
                Kind::Midnight => (0.35, MIDNIGHT_AT - LETTER_AT - 0.4),
                _ => (0.1, self.len - 0.45),
            };
            tag(&mut frame, ctx, u, at, until, text, fill, ink)
        });

        fframes::svgr!(
            <g opacity={alpha} transform={tr(dx, dy)}>
                <rect x="0" y="0" width="1920" height="1080" fill={NIGHT} />
                {picture}
                {overlay}
                {tag}
                <rect x="0" y="0" width="1920" height="1080" fill="#000" opacity={shade} />
            </g>
        )
    }
}

impl Shot {
    /// What is drawn over the footage, for each kind of shot (`u`: seconds from the cue).
    fn overlay<'a>(&'a self, frame: &mut Frame, ctx: &FFramesContext<'a, '_>, u: f32, g: f32) -> Svgr<'a> {
        match self.kind {
            Kind::Intro => {
                // the title over the night sky while the camera comes down to the box; the
                // snow thins out as the take goes indoors
                let gone = inn(u, SN - 1.5, 0.45);
                let lift = gone * -60.;
                let l1 = line(frame, ctx, u, 0.55, 0.22, &["La", "Fabrique", "à", "jouets"], W / 2., 135., 100., CREAM);
                let l2 = line(frame, ctx, u, 1.45, 0.2, &["du", "Père", "Noël"], W / 2., 300., 136., GOLD);
                let title = fframes::svgr!(
                    <g opacity={1. - gone} transform={tr(0., lift)}>
                        <rect x="0" y="0" width="1920" height="420" fill="url(#sky)" />
                        {l1}
                        {l2}
                        {sparkles(u, 1.9, W / 2., 240., 560., 120., 16, 3)}
                    </g>
                );
                fframes::svgr!(<g>{snow(g, 1. - ramp(u, SN + 0.6, SN + 1.6))}{title}</g>)
            }
            Kind::Midnight => {
                // "Minuit !" on the clock's bells, high in the frame over the sleigh
                let at = MIDNIGHT_AT - self.cue;
                if u < at {
                    return Svgr::empty();
                }
                let s = bouncy(u, at);
                let ring = out(u, at, 0.8);
                let leave = inn(u, self.len - 0.55, 0.3);
                fframes::svgr!(
                    <g opacity={1. - leave}>
                        <circle cx={W / 2.} cy="230" r={60. + 420. * ring} fill="none" stroke={GOLD} stroke-width={(14. * (1. - ring)).max(0.5)} opacity={1. - ring} />
                        <g transform={trs(W / 2., 290., s, (1. - s) * -10.)}>{sticker("Minuit !".to_string(), 190., GOLD, 900)}</g>
                        {sparkles(u, at + 0.05, W / 2., 230., 520., 170., 18, 11)}
                    </g>
                )
            }
            Kind::Round => snow(g, 0.7),
            Kind::Hat => {
                // the hat lands on his head about 2.25 s into the file (src 0.4): 1.85 s here
                let at = 1.85;
                fframes::svgr!(
                    <g>
                        {snow(g, 0.6)}
                        // low in the frame, under his feet: the hat stays in sight
                        {line(frame, ctx, u, at, BEAT / 2., &["Un", "vrai"], W / 2. - 250., 985., 140., CREAM)}
                        {word(u, at + BEAT, "lutin !", W / 2. + 258., 985., 140., GOLD)}
                        {sparkles(u, at + BEAT, W / 2., 940., 600., 110., 16, 21)}
                    </g>
                )
            }
            Kind::Noel => {
                // "Joyeux" on the first beat of the bar, "Noël" on the third, confetti on the
                // last note (the next bar)
                let pulse = 1. + 0.06 * (1. - out(u, BAR, 0.5)) * ramp(u, BAR - 0.01, BAR);
                fframes::svgr!(
                    <g>
                        {snow(g, 0.8)}
                        <g transform={format!("translate({:.1} 300) scale({pulse:.4}) translate({:.1} -300)", W / 2., -W / 2.)}>
                            {word(u, 0.02, "Joyeux", W / 2., 215., 190., CREAM)}
                            {word(u, 2. * BEAT, "Noël", W / 2., 465., 230., GOLD)}
                        </g>
                        {sparkles(u, 2. * BEAT + 0.05, W / 2., 330., 620., 200., 20, 31)}
                        {confetti(u, BAR - 0.1, 90)}
                    </g>
                )
            }
            Kind::Card => {
                // the end card over Reachy Mini in the crowd: the title, "avec Reachy Mini"
                let t0 = 0.05;
                let sub = soft(u, t0 + 0.75);
                let sw = text_w(frame, ctx, "avec Reachy Mini", 74., 800) + 100.;
                fframes::svgr!(
                    <g>
                        <rect x="0" y="0" width="1920" height="1080" fill="url(#card)" />
                        {snow(g, 0.9)}
                        {line(frame, ctx, u, t0, 0.08, &["La", "Fabrique"], 560., 330., 118., CREAM)}
                        {line(frame, ctx, u, t0 + 0.16, 0.08, &["à", "jouets"], 560., 470., 118., CREAM)}
                        {line(frame, ctx, u, t0 + 0.32, 0.08, &["du", "Père", "Noël"], 560., 630., 136., GOLD)}
                        <g transform={trs(560., 790. + (1. - sub) * 60., 1., 0.)} opacity={ramp(u, t0 + 0.75, t0 + 0.95)}>
                            <rect x={-sw / 2.} y="-62" width={sw} height="112" rx="56" fill={RED} stroke={CREAM} stroke-width="6" />
                            <text x="0" y="20" font-family={FONT} font-weight="800" font-size="74" text-anchor="middle" fill={CREAM}>"avec Reachy Mini"</text>
                        </g>
                        {sparkles(u, t0 + 0.3, 560., 480., 520., 260., 18, 41)}
                        <rect x="0" y="0" width="1920" height="1080" fill="#000" opacity={ramp(u, self.len - 0.5, self.len)} />
                    </g>
                )
            }
            Kind::Workshop => Svgr::empty(),
        }
    }
}

impl Video for PromoVideo {
    const FPS: usize = 30;
    const WIDTH: usize = WIDTH;
    const HEIGHT: usize = HEIGHT;
    const BACKGROUND_COLOR: Color = Color::BLACK;

    fn duration(&self) -> Duration<'_> { Duration::Seconds(END) }

    fn audio(&self) -> AudioMap<'_> {
        // the whole score is one file, cut to this timeline (music/render.mjs)
        AudioMap::from([AudioTrack::new("music.wav", Second(0.)..Eof)])
    }

    fn define_scenes(&self) -> Scenes<'_> {
        Scenes::from(self.shots.iter().map(|s| s as &dyn Scene).collect::<Vec<_>>())
    }

    fn render_frame<'a>(&'a self, frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        fframes::svgr!(
            <svg xmlns="http://www.w3.org/2000/svg" width={WIDTH} height={HEIGHT} viewBox="0 0 1920 1080">
                <defs>
                    <filter id="soft" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4" /></filter>
                    // the night sky behind the intro title, fading down into the picture
                    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stop-color="#0b1433" stop-opacity="0.55" />
                        <stop offset="1" stop-color="#0b1433" stop-opacity="0" />
                    </linearGradient>
                    // the end card: night blue on the left, the picture clear on the right
                    <linearGradient id="card" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0" stop-color="#0b1433" stop-opacity="0.92" />
                        <stop offset="0.5" stop-color="#0b1433" stop-opacity="0.75" />
                        <stop offset="0.75" stop-color="#0b1433" stop-opacity="0.1" />
                        <stop offset="1" stop-color="#0b1433" stop-opacity="0" />
                    </linearGradient>
                </defs>
                {ctx.render_scenes(&frame)}
            </svg>
        )
    }
}
