import { INK, threshold } from '../../src/artwork/optics.ts';

const { night, shadow, marine, lapis, azure, mist, frost, edge, snow } = INK;
const { PI, sin, cos, sqrt, abs, max, min } = Math;

function arcade({ base, field, random }) {
  base(165, 136, 848, 1241, [night, shadow, marine, lapis]);
  field(mark => {
    // A continuous arch, with vertical tangents at each springing point.
    for (let k = 0; k < 15; k++) {
      const t = k / 14;
      for (let i = 0; i <= 1892; i++) {
        const u = (i - 890) / 466;
        const angle = min(PI / 2, max(-PI / 2, u));
        const c = cos(angle), s = sin(angle);
        const drop = max(0, abs(u) - PI / 2) * 690;
        const cut = 0.5 + 0.48 * sin(u * 3.66 + k * 0.412 + 0.89);
        for (let j = 0; j <= 100; j++) {
          const v = j / 100;
          const radius = 193 + 110 * v;
          const x = radius * s + 236 * (0.5 - t);
          const y = 539 - radius * c + drop * (1.055 + v * 0.22) - x * 0.29 + t * 153;
          const seam = j === 100 || j === 0;
          const open = max(0, 1 - abs(v - cut) * 2.67);
          const rough = open * open * (0.49 + 0.49 * t);
          const loose = threshold(Math.floor(i / 6), Math.floor(j / 6) + k);
          if (!seam && rough > loose + 0.094) continue;
          const spread = rough * rough * (seam ? 23 : loose > 0.922 ? 178 : 2.4);
          const glow = 0.5 + 0.5 * cos(u * 2.62 + 2.16 * v - t);
          const shade = 0.14 + 0.55 * glow + 0.186 * t - 0.14 * v + rough * (loose > 0.87 ? 0.29 : -0.162) * random();
          mark(500 + x + (random() - 0.5) * spread, y + (random() - 0.5) * spread,
            seam ? 0.91 : shade + rough * (loose - 0.58) * 0.248, 0.985, seam ? 2.25 : 1.65 + rough * 0.7);
        }
      }
    }
  });
}

function ember({ base, field, random }) {
  base(84, 193, 789, 1376, [snow, edge, frost, mist]);
  field(mark => {
    for (let k = 0; k < 18; k++) {
      const t = k / 17;
      for (let i = 0; i <= 1050; i++) {
        const u = i / 1050;
        const axis = (t - 0.5) * 568;
        const flare = sin(PI * (u * 0.938 + 0.062));
        const curl = sin(PI * (u * 1.931 + t * 0.34 - 0.10));
        const x = 491 + axis * (0.028 + 1.02 * flare) + 106 * curl;
        const y = 1140 - u * (527 + (355 + 66 * sin(PI * t * 7.12)) * sin(PI * t)) - 63 * t ** 6 + 24 * sin(t * PI * 2);
        const width = 0.93 * sin(PI * u) ** 0.64 + 0.05 * (1 - u);
        for (let j = 0; j <= 120; j++) {
          const v = j / 120;
          const ridge = 0.5 + 0.5 * cos(v * 3.87 + t * 4.12 + u * 5.42);
          const light = 0.047 + 0.426 * u + 0.306 * ridge + 0.145 * v;
          const open = max(0, sin(u * 7.3 + t * 12 - v * 3.72)) * (0.57 + 0.4 * u);
          const drift = open ** 2 * random() ** 2;
          if (threshold((i / 4) | 0, (j / 3) | 0) < open * open * 0.92) continue;
          mark(x + (v - 0.45) * width * 188 - drift * 58 + sin(i / 86) * drift * 38,
            y + width * (v * 92 - 40 * sin(v * PI)) - drift * 133,
            j === 0 || j === 120 ? 0.964 : light + 0.32 * random() * open, 1, j === 0 ? 2.8 : 1.69);
        }
      }
    }
  });
}

function knot({ base, field, random }) {
  base(188, 1062, 1000, 123, [night, shadow, marine, lapis]);
  field(mark => {
    const slices = Array.from({ length: 4600 }, (_, i) => {
      // Trefoil centre line and its analytical normal. Sort back to front
      // before rolling the strip through two turns around this curve.
      const t = i / 4600 * 2 * PI;
      const a = -0.355;
      const x = sin(t) + 2 * sin(2 * t);
      const y = cos(t) - 2 * cos(2 * t);
      const dx = cos(t) + 4 * cos(2 * t);
      const dy = -sin(t) + 4 * sin(2 * t);
      return {
        t, i, x: x * cos(a) - y * sin(a), y: x * sin(a) + y * cos(a), z: -sin(3 * t),
        angle: Math.atan2(dy, dx) + PI / 2 + a,
      };
    }).sort((a, b) => a.z - b.z);
    for (const { t, i, x, y, z, angle } of slices) {
      const tilt = 2 * t + 0.72 * sin(t) + 1.18;
      const c = cos(angle), s = sin(angle);
      for (let j = 0; j <= 270; j++) {
        const v = j / 270 - 0.5;
        const twist = tilt + v * 0.53;
        const r = 215 * v * cos(twist) + 38 * v * v;
        const phase = cos(4 * t + v * 5.2);
        const dissolve = max(0, phase) ** 2 * (0.84 + 0.16 * cos(2 * t));
        const dust = dissolve * max(0, (random() - 0.5) * 2) ** 2;
        const face = 0.5 + 0.5 * sin(t * 3 - 0.23 + v * 2.8);
        const crease = j % 27;
        const shade = 0.18 + 0.215 * z + 0.582 * face + crease / 27 * 0.157;
        const seam = crease === 0;
        if (dissolve * 0.83 > threshold((i / 6) | 0, (j / 5) | 0)) continue;
        mark(463 + x * 122 + c * r + dust * (random() - 0.5) * 195,
          674 + y * 154 + s * r - 59 * v * sin(twist) + dust * (random() - 0.5) * 209,
          seam ? 0.94 : shade + 0.13 * dust, 0.98, seam ? 1.72 : 1.89);
      }
    }
  });
}

function fjord({ base, field, random }) {
  base(264, 14, 786, 1234, [snow, edge, frost, azure, lapis]);
  field(mark => {
    // Layer each ridge from the distant saddle to the foreground.
    for (let k = 0; k < 3; k++) {
      for (let j = 0; j <= 1150; j++) {
        const v = j / 680;
        const seam = j % 38 === 0;
        const crest = [0.655, 0.248, 0.943][k] + 0.105 * sin(v * 3.1 + k * 1.8);
        for (let i = -94; i <= 1510; i++) {
          const u = i / 1460;
          const ridge = u - crest;
          const drop = sqrt(ridge * ridge + 0.0031);
          const cut = sin(6.7 * u + 2.4 * v + k) * 0.073 + 0.022 * cos(13 * u - 5.3 * v);
          const y = 267 + k * 247 + 558 * v + 673 * (drop + cut) + 32 * sin(v * 3.73 + 2 * u);
          if (y > 1430) continue;
          const face = ridge / drop;
          const scatter = max(0, cos(5.8 * drop - 6.72 * v + 3.23 * k + cut * 8 + 0.83));
          const drift = scatter ** 4;
          const ribbon = (j % 38) / 38;
          const tone = 0.825 - 0.248 * k + face * 0.177 - ribbon * 0.093 - 0.141 * v + cut;
          const hole = threshold(Math.floor(i / 6), Math.floor(j / 5));
          if (hole < drift * 0.81) continue;
          const wind = drift * max(0, random() * 2.5 - 1.5) ** 2;
          mark(1000 * u + wind * 46, y - wind * 94,
            seam ? 0.94 : tone + drift * (random() - 0.5) * 0.423, 1, seam ? 2 : 1.93);
        }
      }
    }
  });
}

function eclipse({ base, field, random }) {
  base(174, 231, 780, 1330, [night, shadow, marine, lapis]);
  field(mark => {
    // Radial caustics through a moving penumbra, sampled around the limb.
    for (let i = 0; i < 3200; i++) {
      const a = i * 2 * PI / 3200;
      const c = cos(a), s = sin(a);
      const moon = 0.5 + 0.5 * cos(a + 0.961);
      const crest = 0.5 + 0.5 * cos(4 * a + 0.4);
      for (let j = 0; j < 256; j++) {
        const v = j / 256;
        const radius = 199 + (151 + 41 * crest + 26 * moon) * v;
        const phase = a * 2 + 2.96 * v;
        const aperture = max(0, sin(phase + 2.71)) ** 4;
        const arc = 0.5 + 0.5 * cos(11 * v - 4.19 * c + 0.88 * s);
        const plasma = max(aperture, arc * (0.1 + 0.74 * crest));
        const dissolve = max(plasma, v ** 4);
        const ray = random() ** 3;
        const r = radius + (ray * 93 - 23) * dissolve;
        if (dissolve * 0.83 > threshold((i / 7) | 0, (j / 6) | 0)) continue;
        const glint = j % 19 === 0;
        const tone = (0.312 + moon * 0.741 - 0.73 * v + 0.139 * (j % 19) / 19 + 0.27 * ray * dissolve);
        mark(505 + r * c, 648 + r * s, glint ? 0.96 - 0.297 * v : tone, 1, glint ? 2.98 : 1.65);
      }
    }
    for (let j = 0; j <= 612; j++) {
      for (let i = 0; i <= 612; i++) {
        const x = i - 306, y = j - 306;
        const r = Math.hypot(x, y);
        if (r > 306) continue;
        const distance = Math.hypot(x - 159, y + 168);
        const eclipse = max(0, 1 - abs(distance - 348) / 133);
        const glow = (0.5 + 0.5 * (x - y) / 489);
        const dust = threshold(Math.floor(i / 5), Math.floor(j / 5));
        const light = 0.02 + glow * 0.24 * (r / 306) ** 2 + eclipse * 0.409 * (dust - 0.42);
        mark(452 + x, 717 + y, r > 304 ? 0.87 : light, 1, 1.73);
      }
    }
  });
}

export const gallery = {
  'blue-hour': arcade,
  'ember': ember,
  'afterglow': knot,
  'fjord': fjord,
  'eclipse': eclipse,
};
