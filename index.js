const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

// ==================================================
// SETTINGS
// ==================================================

const VIDEO_FILE = "New.mp4";
const IMAGE_FILE = "myphoto.png";
const OUTPUT_FILE = "final.mp4";

// ==================================================
// VIDEO
// ==================================================

const VIDEO_DURATION = 44;

// ==================================================
// IMAGE TIMING
// ==================================================

const IMAGE_START = 34;
const IMAGE_END = 38;

// ==================================================
// IMAGE SIZE
// ==================================================
//
// Exact final image size.
//
// Example:
// 400 x 300
//

const IMAGE_WIDTH = 400;
const IMAGE_HEIGHT = 300;

// ==================================================
// IMAGE POSITION
// ==================================================
//
// 0  = touching bottom
// 20 = 20px from bottom
// 30 = 30px from bottom
// 50 = 50px from bottom
//

const IMAGE_BOTTOM_MARGIN = 30;

// ==================================================
// ZOOM
// ==================================================

const ZOOM_IN_DURATION = 0.8;

const ZOOM_OUT_DURATION = 0.8;

const HOLD_DURATION =
    IMAGE_END -
    IMAGE_START -
    ZOOM_IN_DURATION -
    ZOOM_OUT_DURATION;

// ==================================================
// BORDER
// ==================================================

const BORDER_SIZE = 8;
const BORDER_COLOR = "white";

// ==================================================
// BORDER RADIUS
// ==================================================

const BORDER_RADIUS = 30;

// ==================================================
// VALIDATION
// ==================================================

const IMAGE_VISIBLE_DURATION =
    IMAGE_END - IMAGE_START;

if (
    ZOOM_IN_DURATION +
    ZOOM_OUT_DURATION >
    IMAGE_VISIBLE_DURATION
) {
    console.error("");
    console.error("ERROR: Zoom durations are too long.");
    console.error(
        `Image visible duration: ${IMAGE_VISIBLE_DURATION}s`
    );
    console.error(
        `Zoom IN: ${ZOOM_IN_DURATION}s`
    );
    console.error(
        `Zoom OUT: ${ZOOM_OUT_DURATION}s`
    );
    process.exit(1);
}

if (IMAGE_WIDTH <= 0 || IMAGE_HEIGHT <= 0) {
    console.error(
        "ERROR: IMAGE_WIDTH and IMAGE_HEIGHT must be greater than 0."
    );
    process.exit(1);
}

if (BORDER_RADIUS < 0) {
    console.error(
        "ERROR: BORDER_RADIUS cannot be negative."
    );
    process.exit(1);
}

if (IMAGE_BOTTOM_MARGIN < 0) {
    console.error(
        "ERROR: IMAGE_BOTTOM_MARGIN cannot be negative."
    );
    process.exit(1);
}

// ==================================================
// PATHS
// ==================================================

const ROOT_DIR = __dirname;

const VIDEO_PATH = path.join(
    ROOT_DIR,
    VIDEO_FILE
);

const IMAGE_PATH = path.join(
    ROOT_DIR,
    "uploads",
    IMAGE_FILE
);

const OUTPUT_DIR = path.join(
    ROOT_DIR,
    "output"
);

const OUTPUT_PATH = path.join(
    OUTPUT_DIR,
    OUTPUT_FILE
);

// ==================================================
// CREATE OUTPUT DIRECTORY
// ==================================================

if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(
        OUTPUT_DIR,
        {
            recursive: true
        }
    );
}

// ==================================================
// CHECK VIDEO
// ==================================================

if (!fs.existsSync(VIDEO_PATH)) {
    console.error(
        `ERROR: ${VIDEO_FILE} not found`
    );
    process.exit(1);
}

// ==================================================
// CHECK IMAGE
// ==================================================

if (!fs.existsSync(IMAGE_PATH)) {
    console.error(
        `ERROR: uploads/${IMAGE_FILE} not found`
    );
    process.exit(1);
}

// ==================================================
// ZOOM TIMELINE
// ==================================================

const ZOOM_OUT_START =
    ZOOM_IN_DURATION +
    HOLD_DURATION;

// ==================================================
// SCALE EXPRESSION
// ==================================================
//
// 0 → ZOOM IN
// ZOOM IN → HOLD
// HOLD → ZOOM OUT
//

const SCALE_EXPRESSION =
    `if(lt(t,${ZOOM_IN_DURATION}),` +
    `t/${ZOOM_IN_DURATION},` +
    `if(lt(t,${ZOOM_OUT_START}),` +
    `1,` +
    `max(0,1-(t-${ZOOM_OUT_START})/${ZOOM_OUT_DURATION})` +
    `))`;

// ==================================================
// FFMPEG FILTER
// ==================================================
//
// IMPORTANT:
// Do NOT put // comments inside this string.
// FFmpeg does not understand JavaScript comments.
//

const filterComplex =

    `[1:v]` +

    `format=rgba,` +

    `scale=` +
    `w=${IMAGE_WIDTH}:` +
    `h=${IMAGE_HEIGHT}:` +
    `force_original_aspect_ratio=disable,` +

    `pad=` +
    `w=iw+${BORDER_SIZE * 2}:` +
    `h=ih+${BORDER_SIZE * 2}:` +
    `x=${BORDER_SIZE}:` +
    `y=${BORDER_SIZE}:` +
    `color=${BORDER_COLOR}@1,` +

    `format=rgba,` +

    `geq=` +
    `r='r(X,Y)':` +
    `g='g(X,Y)':` +
    `b='b(X,Y)':` +
    `a='` +

    `if(` +

        `lt(X,${BORDER_RADIUS})*` +
        `lt(Y,${BORDER_RADIUS})*` +

        `gt(` +
            `pow(X-${BORDER_RADIUS},2)+` +
            `pow(Y-${BORDER_RADIUS},2),` +
            `pow(${BORDER_RADIUS},2)` +
        `),` +

        `0,` +

        `if(` +

            `gt(X,W-${BORDER_RADIUS})*` +
            `lt(Y,${BORDER_RADIUS})*` +

            `gt(` +
                `pow(X-(W-${BORDER_RADIUS}),2)+` +
                `pow(Y-${BORDER_RADIUS},2),` +
                `pow(${BORDER_RADIUS},2)` +
            `),` +

            `0,` +

            `if(` +

                `lt(X,${BORDER_RADIUS})*` +
                `gt(Y,H-${BORDER_RADIUS})*` +

                `gt(` +
                    `pow(X-${BORDER_RADIUS},2)+` +
                    `pow(Y-(H-${BORDER_RADIUS}),2),` +
                    `pow(${BORDER_RADIUS},2)` +
                `),` +

                `0,` +

                `if(` +

                    `gt(X,W-${BORDER_RADIUS})*` +
                    `gt(Y,H-${BORDER_RADIUS})*` +

                    `gt(` +
                        `pow(X-(W-${BORDER_RADIUS}),2)+` +
                        `pow(Y-(H-${BORDER_RADIUS}),2),` +
                        `pow(${BORDER_RADIUS},2)` +
                    `),` +

                    `0,` +
                    `255` +

                `)` +

            `)` +

        `)` +

    `)'` +

    `[base];` +

    `[base]` +

    `scale=` +
    `w='max(2,trunc(iw*(${SCALE_EXPRESSION})/2)*2)':` +
    `h='max(2,trunc(ih*(${SCALE_EXPRESSION})/2)*2)':` +
    `eval=frame` +

    `[animated];` +

    `[animated]` +

    `trim=duration=${IMAGE_VISIBLE_DURATION},` +
    `setpts=PTS-STARTPTS+${IMAGE_START}/TB` +

    `[photo];` +

    `[0:v]` +

    `trim=duration=${VIDEO_DURATION},` +
    `setpts=PTS-STARTPTS` +

    `[video];` +

    `[video][photo]` +

    `overlay=` +
    `x='(main_w-overlay_w)/2':` +
    `y='main_h-overlay_h-${IMAGE_BOTTOM_MARGIN}':` +
    `eof_action=pass` +

    `[outv]`;

// ==================================================
// SHOW FILTER FOR DEBUGGING
// ==================================================

console.log("");
console.log("==========================================");
console.log("FFMPEG FILTER");
console.log("==========================================");
console.log(filterComplex);
console.log("==========================================");
console.log("");

// ==================================================
// FFMPEG ARGUMENTS
// ==================================================

const args = [

    "-y",

    // Video
    "-i",
    VIDEO_PATH,

    // Image
    "-loop",
    "1",
    "-i",
    IMAGE_PATH,

    // Filter
    "-filter_complex",
    filterComplex,

    // Video output
    "-map",
    "[outv]",

    // Original audio
    "-map",
    "0:a?",

    // Duration
    "-t",
    String(VIDEO_DURATION),

    // Video codec
    "-c:v",
    "libx264",

    "-preset",
    "medium",

    "-crf",
    "18",

    "-pix_fmt",
    "yuv420p",

    // Audio
    "-c:a",
    "aac",

    "-b:a",
    "192k",

    // Fast start
    "-movflags",
    "+faststart",

    // Output
    OUTPUT_PATH
];

// ==================================================
// LOG
// ==================================================

console.log("");
console.log("==========================================");
console.log("        IMAGE ZOOM OVERLAY");
console.log("==========================================");

console.log(
    "Video:",
    VIDEO_PATH
);

console.log(
    "Image:",
    IMAGE_PATH
);

console.log(
    "Video duration:",
    `${VIDEO_DURATION}s`
);

console.log(
    "Image START:",
    `${IMAGE_START}s`
);

console.log(
    "Image END:",
    `${IMAGE_END}s`
);

console.log(
    "Image Width:",
    `${IMAGE_WIDTH}px`
);

console.log(
    "Image Height:",
    `${IMAGE_HEIGHT}px`
);

console.log(
    "Position:",
    "BOTTOM CENTER"
);

console.log(
    "Bottom Margin:",
    `${IMAGE_BOTTOM_MARGIN}px`
);

console.log(
    "Zoom IN:",
    `${ZOOM_IN_DURATION}s`
);

console.log(
    "Hold:",
    `${HOLD_DURATION}s`
);

console.log(
    "Zoom OUT:",
    `${ZOOM_OUT_DURATION}s`
);

console.log(
    "Border:",
    `${BORDER_SIZE}px ${BORDER_COLOR}`
);

console.log(
    "Border Radius:",
    `${BORDER_RADIUS}px`
);

console.log(
    "Output:",
    OUTPUT_PATH
);

console.log(
    "=========================================="
);

console.log("");

// ==================================================
// RUN FFMPEG
// ==================================================

const ffmpeg = spawn(
    "ffmpeg",
    args
);

// ==================================================
// STDERR
// ==================================================

ffmpeg.stderr.on(
    "data",
    (data) => {

        process.stdout.write(
            data.toString()
        );

    }
);

// ==================================================
// ERROR
// ==================================================

ffmpeg.on(
    "error",
    (error) => {

        console.error("");
        console.error(
            "FFmpeg could not start."
        );

        console.error(
            error.message
        );

        console.error("");

    }
);

// ==================================================
// COMPLETE
// ==================================================

ffmpeg.on(
    "close",
    (code) => {

        console.log("");

        if (code === 0) {

            console.log(
                "=========================================="
            );

            console.log(
                "VIDEO CREATED SUCCESSFULLY"
            );

            console.log(
                "=========================================="
            );

            console.log(
                "Output:",
                OUTPUT_PATH
            );

            console.log("");

        } else {

            console.error(
                "=========================================="
            );

            console.error(
                "FFMPEG FAILED"
            );

            console.error(
                "Exit code:",
                code
            );

            console.error(
                "=========================================="
            );

        }

    }
);