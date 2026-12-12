//! Santa's Toy Factory (La Fabrique à jouets du Père Noël): a 49 s promo, 1920x1080 at 30 fps,
//! in English or in French (`Lang`: the captions here, and the footage filmed in that language).
//!
//! The story: a clumsy duck, five games, a wish, friends. The cut sits on the music
//! (music/render.mjs, the game's own tunes):
//! - 0 to `SN` (5.45 s), "Silent Night" on the music box: the half-timbered house in the snow at
//!   night with the title, then Micro Duck skates in on the rink.
//! - `SN` to `JB_END` (45.45 s), "Jingle Bells", one bar = `BAR` (1.82 s): his pirouette goes on
//!   into the belly slide and the snowman's hat; the storybook menu; the door opens and the camera
//!   rides in for the chorus; one shot per game, each on its own mechanic (the sacks, the toy
//!   machine, the odd parcel, the sleigh's load bay, the slingshot and the three lanes over the
//!   village); his letter to Santa; ten ducks come out of Santa's sack; the hug; the group
//!   picture and "Merry Christmas" on the tune's tag.
//! - `JB_END` to `END`: the last chord rings over the end card.
//!
//! Every picture of the game is real footage (footage/<lang>/*.mp4, filmed from the running game
//! by capture/shoot.mjs); the type, tags, sparkles, snow and confetti are drawn here.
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
const JB_END: f32 = SN + 22. * BAR;
const END: f32 = 48.8;

// ---------------------------------------------------------------- the cut (global seconds)

/// From the house to the rink on the fourth beat of Silent Night.
const RINK_AT: f32 = 4. * SN_BEAT;
/// Micro Duck's belly slide meets the snowman: 5.19 s after the gag starts in rink.mp4
/// (outside.js: 1300 + 380 + 900 + 700 + 150 + 300 + 160 + 1300 ms), put on the third beat of bar 1.
const BUMP_AT: f32 = jb(1.5);
const BUMP_IN_FILE: f32 = 5.19;
/// When the door shot's camera leaves the doorway glow, in seconds from the Door cue (strip).
const DOOR_GLOW: f32 = 1.55;
/// "Oops!": over the house on the left, clear of Micro Duck, the snowman and the flying hat.
const OUPS: (f32, f32) = (560., 380.);
const MENU_AT: f32 = jb(2.);
/// The door opens on the last bar of the verse; the camera is in the hall for the chorus.
const DOOR_AT: f32 = jb(3.);
const MAIL_AT: f32 = jb(4.5);
const MACHINE_AT: f32 = jb(6.5);
const WRAP_AT: f32 = jb(8.5);
const SLEIGH_AT: f32 = jb(10.5);
/// The second half of the chorus starts on the slingshot.
const SLING_AT: f32 = jb(12.);
/// The elastic snaps 2.2 s into takeoff.mp4 (capture/shots.mjs), on the first beat of a bar.
const SNAP_AT: f32 = jb(13.);
const SNAP_IN_FILE: f32 = 2.2;
const LANES_AT: f32 = jb(14.5);
const WISH_AT: f32 = jb(16.);
const FRIENDS_AT: f32 = jb(17.);
const HUG_AT: f32 = jb(19.5);
const PHOTO_AT: f32 = jb(20.5);
/// The camera's flash, 3.0 s into photo.mp4 (finale.js), on the first beat of the last bar.
const FLASH_AT: f32 = jb(21.);
const FLASH_IN_FILE: f32 = 3.0;
const CARD_AT: f32 = JB_END;

// ---------------------------------------------------------------- the words

/// The language of a render: the captions below and the footage folder (footage/<code>/).
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Lang {
    En,
    Fr,
}

impl Lang {
    pub fn parse(code: &str) -> Option<Self> {
        match code {
            "en" => Some(Lang::En),
            "fr" => Some(Lang::Fr),
            _ => None,
        }
    }
    pub fn code(self) -> &'static str {
        match self {
            Lang::En => "en",
            Lang::Fr => "fr",
        }
    }
}

/// A line of the title: its words, its size on the end card, its colour.
type TitleLine = (&'static [&'static str], f32, &'static str);

/// Everything the edit writes on the picture. The title is the game's own (`screen.title` of
/// content/<lang>/pack.json).
#[derive(Debug)]
struct Words {
    /// The title over the house: a smaller first line, the big golden one.
    title: [&'static [&'static str]; 2],
    /// The title on the end card.
    card: &'static [TitleLine],
    oops: &'static str,
    menu: &'static str,
    mail: &'static str,
    machine: &'static str,
    wrap: &'static str,
    sleigh: &'static str,
    sling: &'static str,
    lanes: &'static str,
    wish: &'static str,
    merry: [&'static str; 2],
    with: &'static str,
    robot: &'static str,
}

const EN: Words = Words {
    title: [&["Santa's"], &["Toy", "Factory"]],
    card: &[(&["Santa's"], 124., CREAM), (&["Toy", "Factory"], 136., GOLD)],
    oops: "Oops!",
    menu: "Five games and a story",
    mail: "Find the letter",
    machine: "Invent your toy",
    wrap: "Spot the odd parcel",
    sleigh: "Pack the sleigh",
    sling: "Pull… and let go!",
    lanes: "Deliver the presents",
    wish: "He wished for friends",
    merry: ["Merry", "Christmas"],
    with: "with Reachy Mini",
    robot: "a real little robot, the foreman",
};

const FR: Words = Words {
    title: [&["La", "Fabrique", "à", "jouets"], &["du", "Père", "Noël"]],
    card: &[(&["La", "Fabrique"], 118., CREAM), (&["à", "jouets"], 118., CREAM), (&["du", "Père", "Noël"], 136., GOLD)],
    oops: "Oups !",
    menu: "Cinq jeux et une histoire",
    mail: "Retrouve la lettre",
    machine: "Invente ton jouet",
    wrap: "Trouve le paquet bizarre",
    sleigh: "Range les cadeaux",
    sling: "Tire… et lâche !",
    lanes: "Livre les cadeaux",
    wish: "Il rêvait d'avoir des amis",
    merry: ["Joyeux", "Noël"],
    with: "avec Reachy Mini",
    robot: "un vrai petit robot, chef d'atelier",
};

/// How a shot comes in over the one before.
#[derive(Clone, Copy, PartialEq, Debug)]
enum Enter {
    Cut,
    /// Slides in from the right, like the next workshop down the conveyor.
    FromRight,
    Dissolve,
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum Kind {
    House,
    Rink,
    Plain,
    /// The three lanes over the village, with a little of the edit's own snow.
    Lanes,
    /// The group picture, with "Merry Christmas".
    Photo,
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
    words: &'static Words,
    /// How the next shot comes in, and how long before its cue (filled in by `PromoVideo::new`).
    next: (Enter, f32),
}

impl Shot {
    #[allow(clippy::too_many_arguments)]
    fn new(words: &'static Words, name: &'static str, kind: Kind, file: &'static str, cue: f32, end: f32, src: f32, enter: Enter, ov: f32) -> Self {
        // on whole frames, so the scenes add up to the music's grid without drifting
        let snap = |s: f32| (s * 30.).round() / 30.;
        let (cue, len, ov) = (snap(cue), snap(end) - snap(cue), snap(ov));
        let clip = Clip::new(file, (src - ov) as f64..(src + len) as f64);
        Self { name, kind, clip, cue, len, ov, enter, tag: None, words, next: (Enter::Cut, 0.) }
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
    pub fn new(lang: Lang) -> Self {
        use Enter::*;
        use Kind::*;
        let w: &'static Words = match lang {
            Lang::En => &EN,
            Lang::Fr => &FR,
        };
        let shot = |name, kind, file, cue, end, src, enter, ov| Shot::new(w, name, kind, file, cue, end, src, enter, ov);
        let mut shots = vec![
            // the house at night, from high over the firs down towards the rink
            shot("House", House, "house.mp4", 0., RINK_AT, 0., Cut, 0.),
            // the gag from his glide in; the bump lands on BUMP_AT, the cut comes while he still
            // wears the snowman's hat (it flies home at 6.27 s of the file)
            shot("Rink", Rink, "rink.mp4", RINK_AT, MENU_AT, BUMP_IN_FILE - (BUMP_AT - RINK_AT), Dissolve, 0.4),
            shot("Menu", Plain, "menu.mp4", MENU_AT, DOOR_AT, 0.45, Dissolve, 0.3).tag(w.menu, GREEN, CREAM).tag_during(0.0, 1.5),
            // the door opens 0.2 s into the shot; the camera is through it at about 1.6 s
            shot("Door", Plain, "door.mp4", DOOR_AT, MAIL_AT, 0.1, Cut, 0.),
            // the letter is in the air at the cue and drops into the middle sack; three swaps from
            // 2.0 s of the file; the right sack opens at 3.3 s
            shot("Mail", Plain, "mail.mp4", MAIL_AT, MACHINE_AT, 0.85, FromRight, 0.35).tag(w.mail, RED, CREAM).tag_during(0.1, 1.2),
            // the lever is down (1.45 s of the file), the machine smokes, the toy pops out at about
            // 3.7 s and stands clear of the smoke at 4.5 s
            shot("Machine", Plain, "machine.mp4", MACHINE_AT, WRAP_AT, 1.9, FromRight, 0.35).tag(w.machine, GREEN, CREAM).tag_during(0.1, 1.6),
            // Micro Duck in his wheel, the three parcels land (to 1.3 s of the file), the odd one
            // glows at 1.7 s and bursts open at 2.5 s
            shot("Wrap", Plain, "wrap.mp4", WRAP_AT, SLEIGH_AT, 0.4, FromRight, 0.35).tag(w.wrap, YELLOW, INK).tag_at(W / 2., 125.).tag_during(0.1, 2.0),
            // a present is aimed, drops into the load bay at 1.9 s of the file, the row is strapped
            shot("Sleigh", Plain, "sleigh.mp4", SLEIGH_AT, SLING_AT, 1.0, FromRight, 0.35).tag(w.sleigh, RED, CREAM).tag_at(W / 2., 975.).tag_during(0.1, 1.5),
            // the sleigh is pulled back on its elastic, which snaps on SNAP_AT: out through the
            // arch and up over the village, under the northern lights
            shot("Sling", Plain, "takeoff.mp4", SLING_AT, LANES_AT, SNAP_IN_FILE - (SNAP_AT - SLING_AT), FromRight, 0.35).tag(w.sling, YELLOW, INK).tag_during(0.1, 1.65),
            // a lane change past a cloud, a present into a chimney (3.5 s of the file), its fireworks
            shot("Lanes", Lanes, "lanes.mp4", LANES_AT, WISH_AT, 2.2, Dissolve, 0.3).tag(w.lanes, GREEN, CREAM).tag_during(0.1, 1.6),
            // the mystery letter was Micro Duck's own
            shot("Wish", Plain, "wish.mp4", WISH_AT, FRIENDS_AT, 0.6, Dissolve, 0.4).tag(w.wish, RED, CREAM).tag_at(W / 2., 935.).tag_during(0.1, 1.6),
            // ten ducks come out of Santa's sack, filmed at twice the game's pace
            shot("Friends", Plain, "friends.mp4", FRIENDS_AT, HUG_AT, 0.6, Dissolve, 0.3),
            shot("Hug", Plain, "hug.mp4", HUG_AT, PHOTO_AT, 0.5, Cut, 0.),
            // everyone squeezes, the flash on FLASH_AT, the framed picture
            shot("Photo", Photo, "photo.mp4", PHOTO_AT, CARD_AT, FLASH_IN_FILE - (FLASH_AT - PHOTO_AT), Cut, 0.),
            shot("Card", Card, "cast.mp4", CARD_AT, END, 0.6, Dissolve, 0.35),
        ];
        for i in 0..shots.len() - 1 {
            shots[i].next = (shots[i + 1].enter, shots[i + 1].ov);
        }
        Self { shots }
    }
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
        let picture = self.clip.image(&frame, ctx).map(|img| fframes::svgr!(<image href={img.href()} x="0" y="0" width="1920" height="1080" />));

        // the way in: this shot over the one before
        let p = if self.ov > 0. { out(u, -self.ov, self.ov) } else { 1. };
        let (mut dx, alpha) = match self.enter {
            Enter::FromRight => ((1. - p) * W, 1.),
            Enter::Dissolve => (0., in_out(u, -self.ov, self.ov)),
            Enter::Cut => (0., 1.),
        };
        // the way out: under the next one, pushed a third of the way, a little darker
        let (next, nov) = self.next;
        let q = if nov > 0. { out(u, self.len - nov, nov) } else { 0. };
        let mut shade = 0.;
        if next == Enter::FromRight {
            dx -= q * W * 0.3;
            shade = q * 0.35;
        }

        let overlay = self.overlay(&mut frame, ctx, u, g);
        let tag = self.tag.map(|t| {
            let until = if t.until < 0. { self.len + t.until } else { t.until };
            tag(&mut frame, ctx, u, t.at, until, t.text, t.fill, t.ink, t.x, t.y)
        });

        fframes::svgr!(
            <g opacity={alpha} transform={tr(dx, 0.)}>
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
                let l1 = line(frame, ctx, u, 0.3, 0.16, self.words.title[0], W / 2., 125., 96., CREAM);
                let l2 = line(frame, ctx, u, 0.95, 0.16, self.words.title[1], W / 2., 275., 128., GOLD);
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
                // "Oops!" when his belly slide meets the snowman
                let at = BUMP_AT - self.cue;
                let s = word(u, at, self.words.oops, OUPS.0, OUPS.1, 150., GOLD);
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
                    // frame (DOOR_GLOW, measured in the strip): a soft light swell hides the snap
                    let glow = 0.75 * if u < DOOR_GLOW { ramp(u, DOOR_GLOW - 0.35, DOOR_GLOW) } else { 1. - ramp(u, DOOR_GLOW, DOOR_GLOW + 0.4) };
                    fframes::svgr!(
                        <g>
                            {snow(g, 1. - ramp(u, 0.8, 1.5))}
                            <rect x="0" y="0" width="1920" height="1080" fill="#fff3d6" opacity={glow} />
                        </g>
                    )
                }
                _ => Svgr::empty(),
            },
            Kind::Photo => {
                // "Merry" on the camera's flash, "Christmas" one beat later, on one line under
                // the faces of the framed picture; confetti on the last note
                let at = FLASH_AT - self.cue;
                let [a, b] = self.words.merry;
                let size = 168.;
                let (wa, wb) = (text_w(frame, ctx, a, size, 900), text_w(frame, ctx, b, size, 900));
                let x0 = (W - (wa + size * 0.28 + wb)) / 2.;
                fframes::svgr!(
                    <g>
                        {word(u, at + 0.02, a, x0 + wa / 2., 1010., size, CREAM)}
                        {word(u, at + BEAT, b, x0 + wa + size * 0.28 + wb / 2., 1010., size, GOLD)}
                        {sparkles(u, at + BEAT + 0.05, W / 2., 960., 760., 130., 20, 31)}
                        {confetti(u, at + BAR - 0.1, 90)}
                    </g>
                )
            }
            Kind::Card => {
                // the end card over the cast, who dance on the right: the title, "with Reachy
                // Mini", and what he is in the game: a real robot next to the screen, the foreman
                let t0 = 0.05;
                let cx = 560.;
                let w = self.words;
                let gap = 150.;
                let top = 560. - gap * (w.card.len() as f32) / 2.;
                let title: Vec<Svgr> = w
                    .card
                    .iter()
                    .enumerate()
                    .map(|(i, (words, size, fill))| line(frame, ctx, u, t0 + 0.16 * i as f32, 0.08, words, cx, top + gap * i as f32, *size, fill))
                    .collect();
                let pill_y = top + gap * (w.card.len() as f32 - 1.) + 165.;
                let sub = soft(u, t0 + 0.75);
                let sw = text_w(frame, ctx, w.with, 74., 800) + 100.;
                fframes::svgr!(
                    <g>
                        <rect x="0" y="0" width="1920" height="1080" fill="url(#card)" />
                        {snow(g, 0.9)}
                        {title}
                        <g transform={trs(cx, pill_y + (1. - sub) * 60., 1., 0.)} opacity={ramp(u, t0 + 0.75, t0 + 0.95)}>
                            <rect x={-sw / 2.} y="-62" width={sw} height="112" rx="56" fill={RED} stroke={CREAM} stroke-width="6" />
                            <text x="0" y="20" font-family={FONT} font-weight="800" font-size="74" text-anchor="middle" fill={CREAM}>{w.with}</text>
                        </g>
                        <g opacity={ramp(u, t0 + 1.1, t0 + 1.4)} transform={tr(0., (1. - out(u, t0 + 1.1, 0.4)) * 20.)}>
                            <text x={cx} y={pill_y + 140.} font-family={FONT} font-weight="800" font-size="50" text-anchor="middle" fill={CREAM}>{w.robot}</text>
                        </g>
                        {sparkles(u, t0 + 0.3, cx, top + 60., 520., 220., 18, 41)}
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
                        <stop offset="0.45" stop-color="#0b1433" stop-opacity="0.78" />
                        <stop offset="0.66" stop-color="#0b1433" stop-opacity="0.1" />
                        <stop offset="1" stop-color="#0b1433" stop-opacity="0" />
                    </linearGradient>
                </defs>
                {ctx.render_scenes(&frame)}
            </svg>
        )
    }
}
