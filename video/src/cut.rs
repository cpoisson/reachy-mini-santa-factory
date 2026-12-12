// Written by `node cut.mjs` from cut.mjs: do not edit here.
#![allow(dead_code)]
pub const BAR: f32 = 1.8182;
pub const END: f32 = 67.2333;
pub const CARD_AT: f32 = 62.0333;
pub const TITLE: (f32, f32) = (2.0, 5.6);
/// (name, file, global start, global end, second of the file at the start, zoom in from the TV)
pub const SCENES: &[(&str, &str, f32, f32, f32, bool)] = &[
    ("wake", "desk-wake.mp4", 0.0, 6.5333, 0.0, false),
    ("push1", "desk-push1.mp4", 6.5333, 9.1, 0.0, false),
    ("rink", "rink.mp4", 9.1, 13.6333, 3.0, true),
    ("react", "desk-react.mp4", 13.6333, 16.3667, 0.0, false),
    ("mail", "mail.mp4", 16.3667, 20.0, 1.5, false),
    ("machine", "machine.mp4", 20.0, 23.6333, 4.8, false),
    ("proud", "desk-proud.mp4", 23.6333, 25.4667, 0.0, false),
    ("wrap", "wrap.mp4", 25.4667, 29.1, 0.6, false),
    ("sleigh", "sleigh.mp4", 29.1, 32.7333, 0.2, false),
    ("lanes", "lanes.mp4", 32.7333, 36.3667, 1.0, false),
    ("watch", "desk-watch.mp4", 36.3667, 39.1, 0.0, false),
    ("launch", "launch.mp4", 39.1, 43.6333, 1.2, true),
    ("friends", "friends.mp4", 43.6333, 47.2667, 1.5, false),
    ("hug", "hug.mp4", 47.2667, 49.1, 1.0, false),
    ("photo", "photo.mp4", 49.1, 52.7, 0.6, false),
    ("solo", "choir.mp4", 52.7, 56.5667, 2.3485, false),
    ("tutti", "choir.mp4", 56.5667, 62.0333, 14.3939, false),
    ("card", "desk-card.mp4", 62.0333, 67.2333, 0.0, false),
];
