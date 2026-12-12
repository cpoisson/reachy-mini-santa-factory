// Written by `node cut.mjs` from cut.mjs: do not edit here.
#![allow(dead_code)]
pub const BAR: f32 = 1.8182;
pub const END: f32 = 63.6;
pub const CARD_AT: f32 = 58.4;
pub const TITLE: (f32, f32) = (2.0, 4.2727);
/// (name, file, global start, global end, second of the file at the start, zoom in from the TV)
pub const SCENES: &[(&str, &str, f32, f32, f32, bool)] = &[
    ("wake", "desk-wake.mp4", 0.0, 4.4667, 0.0, false),
    ("push1", "desk-push1.mp4", 4.4667, 5.4667, 0.0, false),
    ("rink", "rink.mp4", 5.4667, 10.0, 3.0, true),
    ("react", "desk-react.mp4", 10.0, 12.7333, 0.0, false),
    ("mail", "mail.mp4", 12.7333, 16.3667, 1.5, false),
    ("machine", "machine.mp4", 16.3667, 20.0, 4.8, false),
    ("proud", "desk-proud.mp4", 20.0, 21.8333, 0.0, false),
    ("wrap", "wrap.mp4", 21.8333, 25.4667, 0.6, false),
    ("sleigh", "sleigh.mp4", 25.4667, 29.1, 0.2, false),
    ("lanes", "lanes.mp4", 29.1, 32.7333, 1.0, false),
    ("watch", "desk-watch.mp4", 32.7333, 35.4667, 0.0, false),
    ("launch", "launch.mp4", 35.4667, 40.0, 1.2, true),
    ("friends", "friends.mp4", 40.0, 43.6333, 1.5, false),
    ("hug", "hug.mp4", 43.6333, 45.4667, 1.0, false),
    ("photo", "photo.mp4", 45.4667, 49.0667, 0.6, false),
    ("solo", "choir.mp4", 49.0667, 52.9333, 2.3485, false),
    ("tutti", "choir.mp4", 52.9333, 58.4, 14.3939, false),
    ("card", "desk-card.mp4", 58.4, 63.6, 0.0, false),
];
