// Enhanced compile: punch-ins, B-roll cutaways, do/don't captions, hook text, pan transitions, whooshes.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const FF = "C:/Users/kentt/AppData/Local/Temp/claude/s/797342375827/scratchpad/ff/node_modules/ffmpeg-static/ffmpeg.exe";
const IN = path.join(__dirname, "in");
const BR = path.join(__dirname, "broll");
const OUT = path.join(__dirname, "out");
fs.mkdirSync(OUT, { recursive: true });
const picks = JSON.parse(fs.readFileSync(path.join(__dirname, "picks.json"), "utf8"));
const script = JSON.parse(fs.readFileSync(path.join(__dirname, "script.json"), "utf8"));

const FONT = "C\\:/Windows/Fonts/segoeuib.ttf";
const SYM = "C\\:/Windows/Fonts/seguisym.ttf";
const TD = 0.3; // transition duration

function dur(file) {
  const r = require("child_process").spawnSync(FF, ["-i", file], { encoding: "utf8" });
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr);
  return +m[1] * 3600 + +m[2] * 60 + +m[3];
}
const esc = (s) => s.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\u2019").replace(/,/g, "\\,").replace(/%/g, "\\%");

// punch-in: alternate 1.0x and 1.12x every 2.6s, face anchored ~35% down the frame
const zoomExpr = "1+0.12*between(mod(t\\,5.2)\\,2.6\\,5.2)";

function buildSegment(name, file, opts = {}) {
  const D = dur(file);
  const inputs = ["-i", file];
  const brolls = opts.broll || [];
  brolls.forEach((b) => inputs.push("-ss", "1", "-t", "3", "-i", b.file));
  let f = [];
  f.push(`[0:v]fps=30,scale=1080:1920:flags=lanczos,setsar=1[v0]`);
  let last = "v0";
  brolls.forEach((b, i) => {
    const s = b.at, e = b.at + 2.6;
    f.push(`[${i + 1}:v]fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,setpts=PTS-STARTPTS+${s}/TB[b${i}]`);
    f.push(`[${last}][b${i}]overlay=enable='between(t,${s},${e})':eof_action=pass[o${i}]`);
    last = `o${i}`;
  });
  (opts.captions || []).forEach((c, i) => {
    const en = `between(t,${c.s},${c.e})`;
    const col = c.good ? "0x2ecc71" : "0xff5a5a";
    f.push(`[${last}]drawtext=fontfile='${SYM}':text='${c.good ? "\u2713" : "\u2717"}':fontsize=64:fontcolor=${col}:x=70:y=1500:enable='${en}':box=1:boxcolor=black@0.55:boxborderw=22[c${i}a]`);
    f.push(`[c${i}a]drawtext=fontfile='${FONT}':text='${esc(c.text)}':fontsize=48:fontcolor=white:x=160:y=1510:enable='${en}':box=1:boxcolor=black@0.55:boxborderw=22[c${i}]`);
    last = `c${i}`;
  });
  (opts.title || []).forEach((t, i) => {
    f.push(`[${last}]drawtext=fontfile='${FONT}':text='${esc(t.text)}':fontsize=56:fontcolor=white:borderw=5:bordercolor=black@0.85:x=(w-text_w)/2:y=${t.y}:enable='between(t,0.2,3.3)'[t${i}]`);
    last = `t${i}`;
  });
  f.push(`[${last}]format=yuv420p[vout]`);
  f.push(`[0:a]aresample=44100,aformat=channel_layouts=stereo[aout]`);
  const script = path.join(OUT, `${name}.filter.txt`);
  fs.writeFileSync(script, f.join(";\n"));
  const out = path.join(OUT, `${name}.mp4`);
  execFileSync(FF, ["-y", ...inputs, "-filter_complex_script", script, "-map", "[vout]", "-map", "[aout]",
    "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-ar", "44100", out], { stdio: "pipe", maxBuffer: 1 << 28 });
  return { name, out, D };
}

const thirds = (D, texts, good) => {
  const start = 0.6, span = D - start - 0.8;
  const w = span / texts.length;
  return texts.map((text, i) => ({ text, good, s: +(start + i * w).toFixed(2), e: +(start + (i + 1) * w - 0.1).toFixed(2) }));
};

const segs = [];
const d = (n) => dur(path.join(IN, n + ".mp4"));
segs.push(buildSegment("0_hook", path.join(IN, "hook.mp4"), {
  title: [{ text: "KL HAS A TRAIN. DRIVES PAST IT.", y: 250 }, { text: "SYDNEY DRIVES IN PERFECT ORDER.", y: 330 }],
}));
const plan = [
  ["1_a_dos", "country_a_dos", "a_dos", script.countryADosCaptions, true],
  ["2_a_donts", "country_a_donts", "a_donts", script.countryADontsCaptions, false],
  ["3_b_dos", "country_b_dos", "b_dos", script.countryBDosCaptions, true],
  ["4_b_donts", "country_b_donts", "b_donts", script.countryBDontsCaptions, false],
];
for (const [name, file, key, caps, good] of plan) {
  const D = d(file);
  const br = picks[key].slice(0, D > 11 ? 2 : 1).map((b, i) => ({ file: path.join(__dirname, b.file), at: i === 0 ? +(D * 0.38).toFixed(2) : +(D * 0.72).toFixed(2) }));
  segs.push(buildSegment(name, path.join(IN, file + ".mp4"), { broll: br, captions: thirds(D, caps, good) }));
  console.log("built", name, D.toFixed(1));
}
segs.push(buildSegment("5_outro", path.join(IN, "outro.mp4"), {}));
segs.push(buildSegment("6_endcard", path.join(IN, "endcard.mp4"), {}));

// xfade chain
const n = segs.length;
const inputs = segs.flatMap((s) => ["-i", s.out]);
const f = [];
let acc = 0;
let vl = "0:v", al = "0:a";
const times = [];
for (let i = 1; i < n; i++) {
  acc += segs[i - 1].D - TD;
  times.push(acc);
  const tr = i === n - 1 ? "fade" : "slideleft";
  f.push(`[${vl}][${i}:v]xfade=transition=${tr}:duration=${TD}:offset=${acc.toFixed(3)}[v${i}]`);
  f.push(`[${al}][${i}:a]acrossfade=d=${TD}[a${i}]`);
  vl = `v${i}`; al = `a${i}`;
}
// whooshes
times.slice(0, -1).forEach((t, i) => {
  f.push(`anoisesrc=d=0.5:c=pink:a=0.6:r=44100,highpass=f=500,lowpass=f=6000,afade=t=in:d=0.25,afade=t=out:st=0.25:d=0.25,volume=0.5,aformat=channel_layouts=stereo,adelay=${Math.max(0, Math.round((t - 0.1) * 1000))}:all=1[w${i}]`);
});
const wl = times.slice(0, -1).map((_, i) => `[w${i}]`).join("");
f.push(`[${al}]${wl}amix=inputs=${times.length}:normalize=0:duration=first[aout]`);
fs.writeFileSync(path.join(OUT, "final.filter.txt"), f.join(";\n"));
const final = path.join(OUT, "suki-malaysia-australia-ENHANCED.mp4");
execFileSync(FF, ["-y", ...inputs, "-filter_complex_script", path.join(OUT, "final.filter.txt"), "-map", `[${vl}]`, "-map", "[aout]",
  "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-profile:v", "main", "-level", "4.0", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", final], { stdio: "pipe", maxBuffer: 1 << 28 });
console.log("FINAL", final, dur(final).toFixed(1) + "s");
