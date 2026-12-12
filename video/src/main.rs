#[cfg(all(
    not(test),
    feature = "dynamic-linking",
    any(target_os = "macos", target_os = "linux"), not(target_feature = "crt-static"),
))]
use fframes_dylib as _;
use fframes::{AudioMixOptions, CombinedMediaProvider, EncoderOptions, LimiterOptions, MediaDirectory, MediaProvider, RenderOptions, StaticMediaProvider, cli};
use fframes_skia_renderer::{SkiaFFramesRenderer, SkiaPipelineConcurrencyPolicy, SkiaPipelineConfig, metal::SkiaMetalCtx};
use santa_factory_promo::{HEIGHT, Lang, PromoMedia, PromoVideo, WIDTH};

fn main() -> std::process::ExitCode {
    // The language of the render: PROMO_LANG=en (the default) or fr.
    let code = std::env::var("PROMO_LANG").unwrap_or_else(|_| "en".into());
    let lang = Lang::parse(&code).expect("PROMO_LANG is en or fr");
    // Fonts and music are compiled in (media/). The footage of the game (footage/<lang>/*.mp4,
    // filmed by capture/shoot.mjs, not in git) is read at start-up and decoded frame by frame.
    let media = PromoMedia::prepare().expect("media");
    let footage_dir = MediaDirectory::read_folder(std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("footage").join(lang.code()))
        .expect("footage/<lang>/ folder: run `node capture/shoot.mjs --lang <lang>` first (see README)");
    let footage = footage_dir.process_media_source().expect("footage");
    let all = CombinedMediaProvider::from([&media as &dyn MediaProvider, &footage]);
    let video = PromoVideo::new(lang);
    let gpu = SkiaMetalCtx::new(WIDTH, HEIGHT).expect("GPU context");

    cli::new(
        &video,
        RenderOptions {
            media: Some(&all),
            video_encoder_options: EncoderOptions {
                preferred_encoder: Some("libx264"),
                codec_params: Some(&[("crf", "17"), ("preset", "medium")]),
                ..Default::default()
            },
            audio_encoder_options: EncoderOptions { sample_rate: 48_000, bitrate: Some(192_000), ..Default::default() },
            // The music is already at -16 LUFS with peaks at -2 dBFS (music/render.mjs). The
            // ceiling leaves room for the AAC encoder's inter-sample peaks: the MP4 stays under -1 dBTP.
            audio_mix: AudioMixOptions {
                limiter: Some(LimiterOptions { ceiling_db: -2.5, ..Default::default() }),
                ..Default::default()
            },
            ..Default::default()
        },
    )
    .backend(
        SkiaFFramesRenderer::new_metal(
            &gpu,
            SkiaPipelineConfig { concurrency_policy: SkiaPipelineConcurrencyPolicy::MaxPerformance, ..Default::default() },
        )
        .expect("skia renderer"),
    )
    .preview(fframes_native_player::cli_preview)
    .default_output(match lang {
        Lang::En => "out-en.mp4",
        Lang::Fr => "out-fr.mp4",
    })
    .run()
}
