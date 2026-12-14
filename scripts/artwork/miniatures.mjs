import { INK, threshold } from '../../src/artwork/optics.ts';

const { night, shadow, marine, lapis, cobalt, azure, frost, edge, snow } = INK;
const { PI, sin, cos, abs, max, min } = Math;

// Coarser engravings survive the 24–58 px previews. Quantise within
// the face being printed, so the marks turn with the fold or orbital arc.
function engrave({ field, random }, draw) {
  field(mark => {
    draw((x, y, i, j, shade, opening = 0, size = 5.2) => {
      const cell = threshold(Math.floor(i / 8), Math.floor(j / 7));
      if (cell < 0.81 * opening) return;
      const spread = opening * opening * random() ** 2 * 87;
      mark(x + spread * (random() - 0.5), y + spread * (random() - 0.5),
        shade + opening * (cell - 0.43) * 0.61, 1, size);
    });
  });
}

function lattice(paper) {
  paper.base(77, 149, 803, 1039, [night, marine, lapis, cobalt]);
  engrave(paper, dot => {
    // A hollow cube projected onto the three axes of the drafting grid.
    for (let k = 0; k < 3; k++) {
      const a = k * 2 * PI / 3;
      for (let i = 0; i <= 350; i++) {
        const u = i / 350;
        for (let j = 0; j <= 350; j++) {
          const v = j / 350;
          const x = (u - v) * 328, y = -(u + v) * 189;
          const margin = min(u, v, 1 - u, 1 - v);
          if (margin > 0.253) continue;
          const edge = i % 35 === 0 || j % 35 === 0;
          const fog = max(0, sin(u * 3.84 - 3.51 * v + k * 1.49));
          const face = [0.746, 0.454, 0.189][k];
          const shade = edge ? 0.977 : face + (v - u) * 0.166 + 0.142 * (1 - (j % 35) / 35);
          dot(500 + x * cos(a) - y * sin(a), 500 + x * sin(a) + y * cos(a),
            i, j, i === 0 || j === 350 ? 0.98 : shade, fog ** 4, edge ? 3.69 : 3.06);
        }
      }
    }
  });
}

function pulse(paper) {
  paper.base(263, 16, 765, 877, [night, marine, lapis]);
  engrave(paper, dot => {
    for (let j = 0; j <= 269; j++) {
      const v = j / 269;
      for (let i = 0; i <= 614; i++) {
        const x = i / 614;
        const phase = 7.3 * x - 1.73 * v;
        const open = max(0, cos(phase + 4.51 * v));
        const y = 486 + 204 * sin(phase - 2.96) + 531 * (v - 0.5);
        dot(x * 1080 - 40, y, i, j, j % 29 === 0 ? 1 : 0.194 + 0.676 * (j % 29) / 29, open ** 2, 6);
      }
    }
  });
}

function download(paper) {
  paper.base(10, 178, 893, 996, [lapis, marine, night, lapis]);
  engrave(paper, dot => {
    // Leave the central download control free of bright ink.
    for (let j = 0; j < 468; j++) {
      const v = j / 468;
      for (let i = 0; i <= 500; i++) {
        const u = i / 250 - 1;
        const y = 144 + v * 901 - 274 * abs(u);
        const tone = (0.32 + 0.68 * (j % 52) / 52) * max(0.25, (abs(u) * 0.75 + v * 0.246));
        const fog = 0.5 + 0.5 * cos(v * 9.16 - 4.42 * u);
        dot(i * 2, y, i, j, tone, fog ** 3);
      }
    }
  });
}

function stack(paper) {
  paper.base(63, 180, 875, 904, [night, marine, cobalt]);
  engrave(paper, dot => {
    for (let k = 0; k < 5; k++) {
      for (let i = 0; i <= 300; i++) {
        const x = i / 150 - 1;
        for (let j = 0; j <= 230; j++) {
          const y = j / 115 - 1;
          if (max(0, abs(x) - 0.777) ** 2 + max(0, (abs(y) - 0.68) * 0.7) ** 2 > 0.05) continue;
          const open = max(0, sin(y * 3.12 - 2.1 * x + k * 1.54));
          const edge = abs(y) > 0.976 || abs(x) > 0.986;
          const shade = 0.345 + 0.347 * x - 0.218 * y + k * 0.08;
          dot(498 + 291 * x + 84 * y, 637 - 72 * k + 186 * y - 73 * x,
            i, j, edge ? 0.984 : shade, open ** 3);
        }
      }
    }
  });
}

function prism(paper) {
  paper.base(194, 237, 915, 778, [night, marine, cobalt]);
  engrave(paper, dot => {
    for (let k = 0; k < 3; k++) {
      for (let j = 0; j <= 340; j++) {
        const v = j / 340;
        const r = 1 - abs(v * 2 - 1);
        for (let i = 0; i <= 156; i++) {
          const u = i / 156;
          const fold = k + u;
          const x = 483 + (fold - 1.5) * 240 * r - 164 * (v - 0.5);
          const y = 87 + v * 829 + cos(fold * PI) * r * 71;
          const tone = (k === 1 ? 0.946 : k === 0 ? 0.58 : 0.71) - 0.57 * v + 0.2 * u;
          const open = max(0, sin(12 * v - fold * 1.69));
          dot(x, y, i, j, !i || i === 156 ? 1 : tone, open ** 4);
        }
      }
    }
  });
}

function pillar(paper) {
  paper.base(165, 187, 944, 962, [snow, frost, azure]);
  engrave(paper, dot => {
    for (let k = 0; k < 4; k++) {
      for (let j = 0; j <= 290; j++) {
        const v = j / 290;
        for (let i = 0; i <= 97; i++) {
          const u = i / 97;
          const x = 267 + 127 * k + 169 * u - 103 * v;
          const y = 244 - 69 * k + 68 * u + 517 * v + 172 * (k / 3) ** 2;
          const tone = 0.17 + 0.37 * u - 0.18 * v;
          const cut = max(0, cos(v * 9.16 - 0.76 * k + u * 1.57));
          dot(x, y, i, j, i === 0 ? 0.97 : tone, cut ** 5);
        }
      }
    }
  });
}

function caustic(paper) {
  paper.base(773, 216, 456, 1065, [night, lapis, cobalt]);
  engrave(paper, dot => {
    for (let j = 0; j <= 150; j++) {
      const t = j / 150;
      for (let i = 0; i <= 1176; i++) {
        const a = i * 2 * PI / 1176;
        const r = 153 + t * 216 + 34 * sin(a * 3 - 1.68 * t);
        const hue = 0.58 + 0.26 * cos(a * 2 - t * 4.12) + 0.185 * t;
        const caustic = max(0, sin(a * 3 + t * 3.64 + 0.65));
        dot(498 + r * cos(a), 511 + r * sin(a), i, j, j % 25 ? hue : 0.965, caustic ** 2);
      }
    }
  });
}

function probe(paper) {
  paper.base(172, 49, 856, 923, [snow, frost, azure]);
  engrave(paper, dot => {
    for (let j = 0; j <= 234; j++) {
      const t = j / 234, r = t * 375;
      for (let i = 0; i <= 940; i++) {
        const a = i * 2 * PI / 940;
        const center = r < 126;
        const tone = center ? 0.96 - t * 0.43 : 0.069 + 0.24 * sin(a + 0.86) + t * 0.31;
        const open = max(0, sin(a * 2 - t * 3.2));
        dot(498 + r * cos(a), 488 + r * sin(a) - 0.22 * (375 - r),
          i, j, j === 196 || j === 202 ? 0.92 : tone, center ? 0 : open ** 5);
      }
    }
  });
}

function folio(paper) {
  paper.base(202, 180, 945, 852, [night, marine, cobalt]);
  engrave(paper, dot => {
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i <= 286; i++) {
        const u = i / 286;
        for (let j = 0; j <= 310; j++) {
          const v = j / 310;
          const fold = u + (1 - v);
          if (fold > 1.65) continue;
          const bend = 0.66 * sin(PI * v);
          const shade = fold > 1.29 && u > 0.65 && v < 0.35 ? 0.26 : 0.73 + 0.25 * u - 0.36 * v;
          const open = max(0, cos(u * 3.13 - v * 6.1));
          dot(297 - 83 * k + 582 * u - 60 * v + 77 * bend, 62 + 135 * k + v * 642,
            i, j, shade - 0.319 * (1 - k), open ** 5);
        }
      }
    }
  });
}

function check(paper) {
  paper.base(166, 112, 944, 885, [night, shadow, lapis, cobalt]);
  engrave(paper, dot => {
    for (let j = 0; j < 185; j++) {
      const t = j / 185;
      for (let i = 0; i <= 400; i++) {
        const u = i / 400;
        const y = 486 + 324 * t - abs(u - 0.358) * 616;
        const light = 0.724 + 0.24 * sin(t * PI) - (u < 0.358 ? 0.354 : 0);
        const breakUp = max(0, cos(5 * t + u * 9.2));
        dot(131 + u * 739, y, i, j, j % 59 ? light : 0.975, breakUp ** 4);
      }
    }
  });
}

function summit(paper) {
  paper.base(116, 218, 915, 911, [night, marine, cobalt]);
  engrave(paper, dot => {
    for (let j = 0; j <= 112; j++) {
      const t = j / 112;
      for (let i = 0; i <= 432; i++) {
        const u = i / 432;
        const slope = 1 - abs(u - 0.276) * 3.57;
        const ridge = max(slope, 1.15 - abs(u - 0.68) * 3.37);
        const tone = 0.739 + 0.25 * ridge - 0.152 * t;
        dot(88 + u * 824, 528 - ridge * 268 + 206 * t,
          i, j, j % 29 ? tone : 1, t ** 3 * (0.72 + 0.28 * sin(u * 19)));
      }
    }
  });
}

function spire(paper) {
  paper.base(84, 346, 934, 853, [snow, frost, azure]);
  engrave(paper, dot => {
    for (let j = 0; j <= 177; j++) {
      const t = j / 177;
      for (let i = 0; i <= 392; i++) {
        const u = i / 392;
        const slope = abs(u - 0.5) * 1.81;
        const y = 118 + 657 * slope + t * 306;
        if (y > 747) continue;
        const open = max(0, sin(8.43 * u - 3.47 * t));
        dot(94 + u * 812, y, i, j, (u > 0.5 ? 0.37 : 0.013) + 0.141 * t, 0.89 * open ** 4);
      }
    }
  });
}

export const miniatures = {
  'stamp': lattice,
  'pulse': pulse,
  'export': download,
  'project': stack,
  'prism': prism,
  'monolith': pillar,
  'caustic': caustic,
  'probe': probe,
  'folio': folio,
  'facet': check,
  'summit': summit,
  'spire': spire,
};
