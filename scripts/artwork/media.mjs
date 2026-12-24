import { GRAPHITE, INK, threshold } from '../../src/artwork/optics.ts';

const { night, shadow, marine, lapis, cobalt, azure, edge } = INK;
const GRAPHITE_INK = GRAPHITE;
const { PI, sin, cos, sqrt, abs, max, min } = Math;

function aperture({ base, field, random, h }) {
  // At the initial 125% zoom all three corners must still fit a square.
  base(70, 760, 920, 30, [GRAPHITE_INK.night, GRAPHITE_INK.shadow, GRAPHITE_INK.marine, GRAPHITE_INK.lapis, GRAPHITE_INK.cobalt]);
  field(mark => {
    for (let j = 0; j <= 672; j++) {
      const t = j / 672;
      const r = 312 - 196 * t;
      const step = j % 42;
      for (let side = 0; side < 3; side++) {
        const a = -1.757 + side * PI * 2 / 3 + t * 1.21;
        const x1 = r * cos(a), y1 = r * sin(a);
        const x2 = r * cos(a + PI * 2 / 3), y2 = r * sin(a + PI * 2 / 3);
        for (let i = 0; i <= 780; i++) {
          const u = i / 780;
          const glint = 0.5 + 0.5 * cos(a + u * 2.094 + t * 5);
          const joint = 0.5 + 0.5 * cos(t * 7.15 - side * 4.12 + u * 5.34);
          const split = joint ** 3;
          const slot = threshold(Math.floor(i / 8), Math.floor(j / 7));
          const shade = 0.11 + 0.52 * glint + 0.24 * step / 42 + split * (slot - 0.5) * 0.43;
          if (split > slot + 0.27 && step > 1) continue;
          const dust = split * max(0, 3 * random() - 2) ** 2 * 73;
          mark(500 + x1 + u * (x2 - x1) + (random() - 0.5) * dust,
            h / 2 + 19 + y1 + u * (y2 - y1) + (random() - 0.5) * dust,
            step === 0 ? 0.92 : shade, 0.96, step === 0 ? 1.9 : 1.5);
        }
      }
    }
  });
}

function iris({ base, field, random, h }) {
  base(0, 63, 985, 640, [GRAPHITE_INK.cobalt, GRAPHITE_INK.lapis, GRAPHITE_INK.marine, GRAPHITE_INK.shadow, GRAPHITE_INK.night]);
  const cx = 340, cy = 0.52 * h;
  field(mark => {
    // Radial fibres in the iris terminate at the exact focal point.
    for (let i = 0; i <= 3150; i++) {
      const a = PI * 2 * i / 3150;
      const x = cos(a), y = sin(a);
      const striation = 0.35 * random() + 0.166 * cos(a * 52) + 0.312 * cos(a * 9);
      const stripe = 0.5 + 0.5 * sin(a * 8);
      for (let j = 0; j < 427; j++) {
        const v = j / 427;
        const ray = sin(a * 3.5 + v * 3.8) ** 2;
        const feather = max(0, v * 1.94 - 0.87) * (0.21 + ray * 0.72) + (1 - ray) * 0.13 * stripe;
        const caustic = 0.5 + 0.5 * cos(6 * a - 7 * v);
        const iris = j < 178;
        const tone = iris ? 0.355 + 0.51 * striation + 0.249 * sin(v * 11 + a * 2) + 0.47 * v
          : 0.105 + 0.446 * caustic + 0.173 * cos(a + v) * cos(a + v) - v * 0.116;
        if (feather > threshold((i / 6) | 0, (j / 6) | 0)) continue;
        const r = 66 + j * 0.632 + random() ** 2 * feather * 62;
        const curl = max(0, v - 0.42) ** 2;
        const trace = j < 2 || j === 178 || (!iris && j % 22 === 0) || (iris && j % 45 === 0);
        const px = x * r + 404 * curl + curl * 331 * cos(a - 0.28);
        const py = y * r * (1 - 0.25 * curl) + curl * 186 * cos(2 * a);
        mark(cx + px, cy + py - max(0, v - 0.43) * 198 * x,
          trace ? 0.921 : tone + (random() - 0.5) * feather * 0.64, 0.975, trace ? 1.98 : 1.81);
      }
    }
  });
}

function spectrum({ base, field, random, h }) {
  base(12, h, 955, 5, [night, marine, lapis, cobalt, azure, edge]);
  field(mark => {
    // A fan of glass wedges. Each one disperses a different part of the range.
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const a = -1.11 + 0.91 * t;
      const c = cos(a), s = sin(a);
      for (let j = 0; j <= 500; j++) {
        const v = j / 500;
        const cut = v * 320;
        for (let k = 0; k < 1250; k++) {
          const u = k / 1250;
          const rise = k * 0.85 - 488 - v * 168;
          const px = -27 + t * 1011 + cut * c - rise * s;
          const py = 633 + cut * s + rise * c - 96 * cos(t * PI * 2);
          if (px < -40 || px > 1040 || py < -40 || py > h + 40) continue;
          const light = 0.5 + 0.5 * cos(4.7 * v + t * 6.33 + u * 3.14);
          const scattered = max(0, sin(7 * u + 7.3 * v + 2.1 * i + 0.93 * cos(4 * u + 12 * v))) ** 3;
          const slot = threshold((j / 6) | 0, (k / 5) | 0);
          const grain = scattered * (slot - 0.5);
          const shade = 0.013 + 0.306 * light + 0.694 * t + grain * 0.749 - 0.123 * sin((t + 0.096) * PI);
          const drift = scattered * (random() - 0.5) * 34;
          if (scattered * 0.43 > slot) continue;
          mark(px - drift * s, py + drift * c, j === 0 || !k ? 0.944 : shade, 1, j ? 1.81 : 2.14);
        }
      }
    }
  });
}

function portals({ base, field, random, h }) {
  base(84, 121, 990, 564, [night, marine, lapis, cobalt]);
  field(mark => {
    // All four viewfinder crops share this vanishing point.
    for (let j = 0; j <= 592; j++) {
      const t = j / 592;
      const r = 43 + t * t * 466;
      const twist = 1.18 * t + 0.114;
      const a = cos(twist), b = sin(twist);
      const rib = (j % 37) / 37;
      for (let i = 0; i < 3540; i++) {
        const u = i * 2 * PI / 3540;
        const x = cos(u), y = sin(u);
        const scale = r / (x ** 6 + y ** 6) ** (1 / 6);
        const beam = max(0, sin(u * 3 - 4.1 * t + cos(u * 2)));
        const tone = (0.25 + 0.36 * (0.5 + 0.5 * cos(u * 2 + t * 5.7)) + 0.34 * (1 - rib) ** 3) * (1 - 0.65 * t);
        const aperture = beam ** 2 * (0.28 + 0.72 * sin(PI * t));
        const cell = threshold(Math.floor(i / 8), Math.floor(j / 4));
        if (cell < aperture * 0.54) continue;
        const loose = aperture * aperture * (random() - 0.5) * 114;
        mark(500 + x * loose + scale * (x * a - y * b) * 1.24,
          h / 2 + y * loose + scale * (x * b + y * a),
          rib === 0 ? 1 - 0.4 * t : tone + cell * aperture * 0.41, 0.96, rib === 0 ? 2.63 : 1.84);
      }
    }
  });
}

function pinwheel({ base, field, h, random }) {
  const tall = h > 1000;
  base(245, 0, 980, h, [night, shadow, marine, lapis]);
  field(mark => {
    const radius = tall ? 362 : 210;
    // The five scoops turn around a common hollow axle. Both formats keep
    // it circular while the ends of the vanes reach into the longer axis.
    for (let k = 0; k < 5; k++) {
      for (let j = 0; j <= 624; j++) {
        const t = j / 624;
        const phase = cos(4.2 * t + k);
        const dx = (t - 0.5) * (tall ? 18 : 156);
        const dy = (0.5 - t) * (tall ? 129 : 15);
        const rib = (j % 39) / 39;
        for (let i = 0; i <= 610; i++) {
          const u = i / 610;
          const a = 2 * PI * k / 5 + u * 1.137 + 1.055 * t - 0.64;
          const x = 0.225 + u * (0.65 + 0.213 * cos(PI * (t - 0.4)));
          const light = 0.635 + 0.248 * cos(k * 1.18 + u * 3.92 - t * 3.2);
          const shade = light - 0.22 * (1 - t) - 0.152 * rib;
          const scatter = max(0, 1 - abs(u - phase * 0.46 - 0.61) * 2.87) ** 2 * min(1, u * 4.5);
          const cell = threshold((i / 9) | 0, (j / 8) | 0);
          if (cell < scatter * 0.873) continue;
          const drift = scatter * (random() - 0.5) * 0.33;
          mark(500 + u * u * dx + radius * (x * cos(a) + drift),
            h * 0.518 + u * u * dy + radius * (x * sin(a) * (tall ? 1 + 0.39 * u : 1) - drift * cos(k + t)),
            rib === 0 || i === 610 ? 0.938 : shade + scatter * cell * 0.26, 1, tall ? 2.1 : 1.46);
        }
      }
    }
  });
}

function saturn({ base, field, h, random }) {
  // The text conversion sees luminance. Separate the rings and leave a
  // dark gap between them and the lit hemisphere, even after downsampling.
  base(114, 462, 895, 43, [GRAPHITE_INK.night, GRAPHITE_INK.shadow, GRAPHITE_INK.marine]);
  field(mark => {
    const tilt = -0.375;
    const c = cos(tilt), s = sin(tilt);
    const paint = (x, y, tone, size) => mark(505 + c * x - s * y, h / 2 + s * x + c * y, tone, 1, size);
    function orbit(front) {
      for (let j = 0; j < 460; j++) {
        const r = 232 + j / 2;
        if ((r > 258 && r < 269) || (r > 368 && r < 391) || (r > 435 && r < 451)) continue;
        const path = 0.59 + 0.24 * sin(r / 19) + 0.118 * sin(r * 0.49);
        for (let i = 0; i < 1650; i++) {
          const a = i * PI / 1650 + (front ? 0 : PI);
          const x = cos(a), y = sin(a);
          const breakup = max(0, sin(4 * a + r * 0.036)) ** 4;
          const rough = max(breakup, abs(r - 345) / 143);
          if (rough * rough * 0.968 > random() && abs(r - 450) > 2.25) continue;
          const drift = (random() - 0.5) * rough ** 3 * min(1, abs(r - 450) / 14);
          const shade = r < 238 || r > 447 || j % 57 < 5 ? 0.962 : path - 0.216 * cos(a * 2.8 + 0.35);
          paint((r + 54 * drift) * x, r * y * 0.187 + drift * 29, shade, 1.49);
        }
      }
    }
    orbit(false);
    for (let j = 0; j <= 700; j++) {
      const latitude = PI * (j / 700 - 0.5);
      const r = cos(latitude);
      const latitudeY = sin(latitude);
      for (let i = 0; i <= 940; i++) {
        const meridian = PI * (i / 470 - 1);
        const x = r * sin(meridian), z = r * cos(meridian);
        const y = latitudeY * 0.978 + z * 0.208;
        const normal = z * 0.978 - latitudeY * 0.208;
        if (normal < -0.01) continue;
        const light = 0.29 * z - 0.57 * x - 0.735 * latitudeY;
        const belt = sin(41 * latitude + 0.89 * sin(5 * meridian - 3 * latitude));
        const texture = max(0, cos(13 * latitude + meridian * 1.28) - 0.12) ** 2;
        const spray = texture * (random() - 0.5) * 0.52;
        const tone = 0.49 + light * 0.49 + 0.048 * belt + spray;
        const line = j % 35 <= 2 || normal < 0.113;
        paint(x * 189, y * 189, line ? 0.945 - 0.23 * light : tone, line ? 2.8 : 1.89);
      }
    }
    orbit(true);
  });
}

function fold({ base, field, random }) {
  base(385, 396, 1003, 92, [night, shadow, marine, cobalt]);
  field(mark => {
    // A pleated surface held between two opposite, curling edges.
    for (let j = 0; j <= 690; j++) {
      const t = j / 690;
      const a = 0.797 * PI + 1.63 * PI * t;
      const rib = (j % 46) / 46;
      for (let i = 0; i <= 670; i++) {
        const u = i / 670 - 0.5;
        const twist = a + u * 0.77;
        const x = 714 + (37 + u * 215) * cos(twist) + 66 * sin(PI * (1.36 * t - 0.6));
        const y = 443 + 66 * sin(twist) - 343 * t + u * 141 * cos(a) + 60 * t * u;
        const split = 0.5 + 0.5 * cos(u * 6.47 + 13.97 * t);
        const grain = threshold((j / 7) | 0, (i / 9) | 0);
        const dissolve = split ** 3;
        const tone = 0.378 + 0.256 * cos(7 * t + 2.8 * u) + 0.293 * rib;
        if (dissolve * 0.68 > grain) continue;
        const scatter = dissolve * max(0, 3 * random() - 2);
        mark(x + scatter * (random() - 0.5) * 114, y + scatter * (random() - 0.5) * 148,
          rib === 0 || !i ? 0.96 : tone + dissolve * (grain - 0.41) * 0.36, 1, rib ? 1.83 : 2.45);
      }
    }
  });
}

function moon({ base, field, random }) {
  base(446, 381, 983, -57, [night, shadow, marine, lapis]);
  field(mark => {
    const radius = 158;
    for (let j = 0; j < 448; j++) {
      const y = (j - 224) / 224;
      const length = sqrt(1 - y * y);
      for (let i = 0; i <= 480; i++) {
        const x = (i / 240 - 1) * length;
        const z = sqrt(max(0, 1 - x * x - y * y));
        const day = -0.371 * x - 0.63 * y + 0.33 * z;
        const shade = 0.527 + 0.629 * day;
        const light = max(0, 1 - abs(day - 0.055) * 1.94);
        const latitude = threshold((i / 8) | 0, (j / 7) | 0);
        if (light * 0.62 > latitude && z > 0.12) continue;
        const spread = light ** 3 * random() ** 3;
        mark(743 + x * radius + spread * (random() - 0.5) * 138,
          213 + y * radius + spread * (random() - 0.5) * 96,
          z < 0.108 ? 0.946 : shade + light * (latitude - 0.49) * 0.575, 1, 1.71);
      }
    }
    // A reflected point stretches into several horizontal ripples in the water.
    for (let row = 0; row < 31; row++) {
      const t = row / 30;
      const x = 739 + 44 * sin(row * 2.33) * t;
      const y = 382 + 257 * t;
      const span = (74 + 96 * sin(PI * t)) * (0.67 + random() * 0.47);
      for (let j = 0; j < 13; j++) {
        const v = j / 13;
        for (let i = 0; i < 432; i++) {
          const u = i / 216 - 1;
          const extent = abs(u) ** 2;
          const light = 0.44 + 0.44 * cos(4.2 * u + 2.2 * t + sin(row * 0.47));
          const ripple = 0.5 + 0.5 * sin(row * 0.53 - u * 8.6);
          if (extent + 0.85 * ripple > random()) continue;
          mark(x + u * span + extent * (random() - 0.5) * 118, y + v * (6 + t * 4) + 2 * sin(u * 3.16),
            light * (1 - 0.37 * t) + 0.164 * v, 0.766 - 0.334 * t, 1.66);
        }
      }
    }
  });
}

export const media = {
  'cut': aperture,
  'focus': iris,
  'spectrum': spectrum,
  'viewfinder': portals,
  'draft': pinwheel,
  'draft-tall': pinwheel,
  'saturn': saturn,
  'studio': fold,
  'nocturne': moon,
};
