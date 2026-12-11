//! Santa's Toy Factory (La Fabrique à jouets du Père Noël): a 45 s promo, 1920x1080 at 30 fps.
//!
//! The cut sits on the music (music/render.mjs, the game's own tunes):
//! - 0 to `SN` (5.45 s), "Silent Night" on the music box: the half-timbered house in the snow at
//!   night with the title, then Micro Duck skates in on the rink.
//! - `SN` to `JB_END` (41.8 s), "Jingle Bells", one bar = `BAR` (1.82 s): his pirouette goes on
//!   into the belly slide and the snowman's hat; the storybook menu; the door opens and the camera
//!   rides in for the chorus; one shot per game, each on its own mechanic (the sacks, the toy
//!   machine, the wrapping in rhythm, the crane, the take-off and the three lanes); Micro Duck gets
//!   his elf hat; "Joyeux Noël".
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
/// One Silent Night beat.
const SN_BEAT: f32 = 60. / 66.;
/// One bar of Jingle Bells at 132 BPM (4 beats): one Silent Night beat is two of these beats.
const BAR: f32 = 4. * 60. / 132.;
const BEAT: f32 = BAR / 4.;
/// Bar `n` of Jingle Bells (0-based) starts at `jb(n)`.
const fn jb(n: f32) -> f32 { SN + n * BAR }
const JB_END: f32 = SN + 20. * BAR;
const END: f32 = 45.0;

// ---------------------------------------------------------------- the cut (global seconds)

/// From the house to the rink on the fourth beat of Silent Night.
const RINK_AT: f32 = 4. * SN_BEAT;
/// Micro Duck's belly slide meets the snowman: 5.19 s after the gag starts in rink.mp4
/// (outside.js: 1300 + 380 + 900 + 700 + 150 + 300 + 160 + 1300 ms), put on the third beat of bar 1.
const BUMP_AT: f32 = jb(1.5);
const BUMP_IN_FILE: f32 = 5.19;
/// When the door shot's camera leaves the doorway glow, in seconds from the Door cue (strip).
const DOOR_GLOW: f32 = 2.3;
/// "Oups !": over the house on the left, clear of Micro Duck, the snowman and the flying hat.
const OUPS: (f32, f32) = (560., 380.);
const MENU_AT: f32 = jb(2.);
/// The door opens on the last bar of the verse; the camera is in the hall for the chorus.
const DOOR_AT: f32 = jb(3.);
const MAIL_AT: f32 = jb(5.);
const MACHINE_AT: f32 = jb(7.);
const WRAP_AT: f32 = jb(9.5);
const SLEIGH_AT: f32 = jb(11.5);
const TAKEOFF_AT: f32 = jb(13.5);
const LANES_AT: f32 = jb(15.);
const HAT_AT: f32 = jb(17.);
const NOEL_AT: f32 = jb(18.5);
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
    House,
    Rink,
    Plain,
    /// The three lanes: a slow push in on the sleigh, drawn here.
    Lanes,
    Hat,
    Noel,
    Card,
}

/// The tag of a shot: its text and colours, and when it shows (seconds from the cue; `until`
/// below zero counts from the end of the shot).
#[derive(Debug, Clone, Copy)]
struct Tag {
    text: &'static str,
    fill: &'static str,
    ink: &'static str,
    at: f32,
    until: f32,
    /// Where it stands: bottom centre unless the action is there.
    x: f32,
    y: f32,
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
    tag: Option<Tag>,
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
        self.tag = Some(Tag { text, fill, ink, at: 0.1, until: -0.45, x: W / 2., y: 920. });
        self
    }
    /// The tag elsewhere than at the bottom centre.
    fn tag_at(mut self, x: f32, y: f32) -> Self {
        if let Some(t) = self.tag.as_mut() {
            t.x = x;
            t.y = y;
        }
        self
    }
    /// The tag only from `at` to `until` (seconds from the cue).
    fn tag_during(mut self, at: f32, until: f32) -> Self {
        if let Some(t) = self.tag.as_mut() {
            t.at = at;
            t.until = until;
        }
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
            // the house at night, from high over the firs down towards the rink
            Shot::new("House", House, "house.mp4", 0., RINK_AT, 0., Cut, 0.),
            // the gag from his glide in; the bump lands on BUMP_AT, the cut comes while he still
            // wears the snowman's hat (it flies home at 6.27 s of the file)
            Shot::new("Rink", Rink, "rink.mp4", RINK_AT, MENU_AT, BUMP_IN_FILE - (BUMP_AT - RINK_AT), Dissolve, 0.4),
            Shot::new("Menu", Plain, "menu.mp4", MENU_AT, DOOR_AT, 0.45, Dissolve, 0.3).tag("Cinq jeux et une histoire", GREEN, CREAM).tag_during(0.0, 1.55),
            // the door opens 0.2 s into the shot; the camera is through it at about 2.5 s
            Shot::new("Door", Plain, "door.mp4", DOOR_AT, MAIL_AT, 0.1, Cut, 0.),
            // the letter is in the air at the cue and drops into the middle sack; three swaps from
            // 2.0 s of the file; the right sack opens at 3.3 s
            Shot::new("Mail", Plain, "mail.mp4", MAIL_AT, MACHINE_AT, 0.85, FromRight, 0.35).tag("Retrouve la lettre", RED, CREAM).tag_during(0.1, 1.2),
            // head, body and feet drop in (0 to 1.5 s of the file), the lever, the toy pops out
            // at about 3.4 s and takes off on its rocket feet
            Shot::new("Machine", Plain, "machine.mp4", MACHINE_AT, WRAP_AT, 0.55, FromRight, 0.35).tag("Invente ton jouet", GREEN, CREAM).tag_during(0.1, 1.6),
            // the penguins show the three papers from 0.4 s of the file, one per beat of the
            // music (the shot starts on a beat), the three strips follow, then the bow
            Shot::new("Wrap", Plain, "wrap.mp4", WRAP_AT, SLEIGH_AT, 0.4, FromRight, 0.35).tag("Emballe en rythme", YELLOW, INK).tag_at(W / 2., 125.),
            // the present swings, drops at 1.5 s of the file and lands off-centre: the pile wobbles
            Shot::new("Sleigh", Plain, "sleigh.mp4", SLEIGH_AT, TAKEOFF_AT, 0.35, FromRight, 0.35).tag("Empile les cadeaux", RED, CREAM).tag_at(W / 2., 975.),
            // the gauge fills (0.7 to 1.3 s of the file), Micro Duck hops in, the sleigh goes
            Shot::new("Takeoff", Plain, "takeoff.mp4", TAKEOFF_AT, LANES_AT, 1.2, FromRight, 0.35).tag("Tous ensemble !", YELLOW, INK).tag_during(0.1, 1.3),
            // a star caught, a lane change past a cloud, a present into a chimney (3.45 s of the file)
            Shot::new("Lanes", Lanes, "lanes.mp4", LANES_AT, HAT_AT, 0.7, FromTop, 0.4).tag("Livre les cadeaux", GREEN, CREAM).tag_during(0.1, 1.9),
            // the elf hat comes down from the sky and lands on his head at about 2.0 s of the file
            Shot::new("Hat", Hat, "hat.mp4", HAT_AT, NOEL_AT, 0.9, Dissolve, 0.4),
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
    // a hair over the whole frames, so that rounding down never loses a frame and the cuts stay
    // on the music's grid
    fn duration(&self) -> Duration<'_> { Duration::Seconds(self.len + 0.001) }
    fn overlap(&self) -> Overlap { if self.ov > 0. { Overlap::Previous(self.ov + 0.001) } else { Overlap::None } }

    fn render_frame<'a>(&'a self, mut frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        // u: seconds from the cue (negative during the transition in); g: global seconds
        let u = frame.seconds() - self.ov;
        let g = self.cue + u;
        // the lanes: a slow push in towards the sleigh and the chimneys under it
        let zoom = if self.kind == Kind::Lanes { lerp(1.0, 1.14, in_out(u, 0., self.len)) } else { 1. };
        let (zx, zy) = (W * 0.42, H * 0.42);
        let lens = format!("translate({:.1} {:.1}) scale({zoom:.4}) translate({:.1} {:.1})", zx, zy, -zx, -zy);
        let picture = self.clip.image(&frame, ctx).map(|img| fframes::svgr!(<image href={img.href()} x="0" y="0" width="1920" height="1080" transform={lens} />));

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
        let tag = self.tag.map(|t| {
            let until = if t.until < 0. { self.len + t.until } else { t.until };
            tag(&mut frame, ctx, u, t.at, until, t.text, t.fill, t.ink, t.x, t.y)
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
            Kind::House => {
                // the title over the night sky while the camera comes down to the house
                let gone = inn(u, self.len - 0.55, 0.4);
                let lift = gone * -60.;
                let l1 = line(frame, ctx, u, 0.3, 0.16, &["La", "Fabrique", "à", "jouets"], W / 2., 125., 96., CREAM);
                let l2 = line(frame, ctx, u, 0.95, 0.16, &["du", "Père", "Noël"], W / 2., 275., 128., GOLD);
                let title = fframes::svgr!(
                    <g opacity={1. - gone} transform={tr(0., lift)}>
                        <rect x="0" y="0" width="1920" height="420" fill="url(#sky)" />
                        {l1}
                        {l2}
                        {sparkles(u, 1.4, W / 2., 240., 560., 120., 16, 3)}
                    </g>
                );
                fframes::svgr!(<g>{snow(g, 1.)}{title}</g>)
            }
            Kind::Rink => {
                // "Oups !" when his belly slide meets the snowman
                let at = BUMP_AT - self.cue;
                let s = word(u, at, "Oups !", OUPS.0, OUPS.1, 150., GOLD);
                let leave = inn(u, self.len - 0.35, 0.25);
                fframes::svgr!(
                    <g>
                        {snow(g, 0.7)}
                        <g opacity={1. - leave}>{s}</g>
                        {sparkles(u, at + 0.05, OUPS.0, OUPS.1 - 50., 330., 120., 14, 7)}
                    </g>
                )
            }
            Kind::Lanes => snow(g, 0.5),
            Kind::Plain => match self.name {
                "Door" => {
                    // the camera passes through the warm glow of the doorway, which clears in one
                    // frame (2.3 s here, measured in the strip): a soft light swell hides the snap
                    let glow = 0.75 * if u < DOOR_GLOW { ramp(u, DOOR_GLOW - 0.35, DOOR_GLOW) } else { 1. - ramp(u, DOOR_GLOW, DOOR_GLOW + 0.4) };
                    fframes::svgr!(
                        <g>
                            {snow(g, 1. - ramp(u, 1.2, 2.2))}
                            <rect x="0" y="0" width="1920" height="1080" fill="#fff3d6" opacity={glow} />
                        </g>
                    )
                }
                _ => Svgr::empty(),
            },
            Kind::Hat => {
                // the hat lands on his head about 2.0 s into the file (src 0.9): 1.1 s here
                let at = 1.1;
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
                // the end card over Reachy Mini in the crowd: the title, "avec Reachy Mini", and
                // what he is in the game: a real robot next to the screen, the foreman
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
                        <g opacity={ramp(u, t0 + 1.1, t0 + 1.4)} transform={tr(0., (1. - out(u, t0 + 1.1, 0.4)) * 20.)}>
                            <text x="560" y="930" font-family={FONT} font-weight="800" font-size="50" text-anchor="middle" fill={CREAM}>"un vrai petit robot, chef d'atelier"</text>
                        </g>
                        {sparkles(u, t0 + 0.3, 560., 480., 520., 260., 18, 41)}
                        <rect x="0" y="0" width="1920" height="1080" fill="#000" opacity={ramp(u, self.len - 0.5, self.len)} />
                    </g>
                )
            }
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
