// Written by `node cut.mjs` from cut.mjs: do not edit here.
#![allow(dead_code)]
pub const BAR: f32 = 1.8182;
pub const END: f32 = 69.0333;
pub const CARD_AT: f32 = 63.8333;
pub const TITLE: (f32, f32) = (2.0, 5.6);
/// (name, file, global start, global end, second of the file at the start, zoom in from the TV)
pub const SCENES: &[(&str, &str, f32, f32, f32, bool)] = &[
    ("wake", "desk-wake.mp4", 0.0, 8.7333, 0.0, false),
    ("push1", "desk-push1.mp4", 8.7333, 10.9, 0.0, false),
    ("rink", "rink.mp4", 10.9, 15.4667, 3.0, true),
    ("mail", "mail.mp4", 15.4667, 20.0, 0.5, false),
    ("machine", "machine.mp4", 20.0, 25.4667, 3.0, false),
    ("wrap", "wrap.mp4", 25.4667, 29.1, 0.6, false),
    ("sleigh", "sleigh.mp4", 29.1, 33.6333, 0.2, false),
    ("lanes", "lanes.mp4", 33.6333, 38.1667, 1.0, false),
    ("watch", "desk-watch.mp4", 38.1667, 40.9, 0.0, false),
    ("launch", "launch.mp4", 40.9, 45.4667, 1.2, true),
    ("friends", "friends.mp4", 45.4667, 49.1, 1.5, false),
    ("hug", "hug.mp4", 49.1, 50.9, 1.0, false),
    ("photo", "photo.mp4", 50.9, 54.5, 0.6, false),
    ("solo", "choir.mp4", 54.5, 58.3667, 2.3485, false),
    ("tutti", "choir.mp4", 58.3667, 63.8333, 14.3939, false),
    ("card", "desk-card.mp4", 63.8333, 69.0333, 0.0, false),
];
