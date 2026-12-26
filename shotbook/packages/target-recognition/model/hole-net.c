// The net of the hole model alone, for WebAssembly: 13 convolutions, halved four times on the way down and doubled three
// times on the way up. src/hole-net.ts loads it, scripts/engine.sh builds it. No C library, no threads, and no memory
// asked for but in `room`.
//
// A map holds its channels in planes of four, one vector per px, so that every step works on whole vectors.
#include <stddef.h>
#include <wasm_simd128.h>

// arithmetic on it goes number by number
typedef float V __attribute__((vector_size(16)));
#define EXPORT(name) __attribute__((export_name(#name)))
#define INLINE static inline __attribute__((always_inline))
/** All four numbers the same. */
INLINE V all(float x) { return (V){x, x, x, x}; }
/** The step after each convolution: what is below 0 becomes 0. */
INLINE V relu(V v) { return wasm_f32x4_pmax(all(0), v); }

// channels in, channels out, step; the first three on the way up read the map below, doubled, and the one beside
#define LAYERS(L) \
  L(3, 16, 2) L(16, 16, 1) L(16, 32, 2) L(32, 32, 1) L(32, 48, 2) L(48, 48, 1) L(48, 64, 2) L(64, 64, 1) \
  L(112, 48, 1) L(80, 32, 1) L(48, 16, 1) L(16, 16, 1)
enum { COUNT = 12, HEAD = 16, MOST_IN = 112, MOST_OUT = 64 };
#define ROW(in, out, step) {in, out, step},
static const struct { int in, out, step; } layers[COUNT] = {LAYERS(ROW)};

// Layers of step 1 run by Winograd's method, F(4x4, 3x3) of Lavin and Gray (arXiv:1509.09308): 36 products per tile of
// 4 x 4 px in place of 144. The parts of this many tiles lie side by side, few enough to stay in the cache of a phone.
enum { TILES = 12, PARTS = 36 };

// Sizes known at build time are static: no address to work out, and nothing to free.
#define IN_FILE(in, out, step) + in * out * 9 + out
#define READY(in, out, step) + in * out * (step == 1 ? PARTS : 9)
/** The weights as the model file has them: per layer [out][in][3][3], then a bias per channel out; at the end the head. */
static _Alignas(16) float file[0 LAYERS(IN_FILE) + HEAD + 1];
/** The weights in the order the loops read them. */
static _Alignas(16) float ready[0 LAYERS(READY)];
static V partsIn[PARTS * TILES * MOST_IN / 4], partsOut[PARTS * TILES * MOST_OUT / 4];
static const float *weights[COUNT], *biases[COUNT], *head;

/** Where the caller writes the weights before `init`. */
EXPORT(weights) float *weightsRoom(void) { return file; }

/** Puts the weights into the order the loops read them, those of step 1 as parts of a tile. */
EXPORT(init) void init(void) {
  static const double G[6][3] = {
    {1. / 4, 0, 0}, {-1. / 6, -1. / 6, -1. / 6}, {-1. / 6, 1. / 6, -1. / 6},
    {1. / 24, 1. / 12, 1. / 6}, {1. / 24, -1. / 12, 1. / 6}, {0, 0, 1}};
  const float *from = file;
  float *to = ready;
  for (int l = 0; l < COUNT; l++) {
    const int in = layers[l].in, out = layers[l].out;
    weights[l] = to;
    for (int o = 0; o < out; o++)
      for (int i = 0; i < in; i++, from += 9) {
        if (layers[l].step == 2) {
          for (int k = 0; k < 9; k++) to[((o / 8 * in + i) * 9 + k) * 8 + o % 8] = from[k];
          continue;
        }
        // G x weights x G turned; in doubles, so that rounding does not add up
        for (int a = 0; a < 6; a++)
          for (int b = 0; b < 6; b++) {
            double sum = 0;
            for (int y = 0; y < 3; y++)
              for (int x = 0; x < 3; x++) sum += G[a][y] * G[b][x] * from[3 * y + x];
            to[(((a * 6 + b) * (out / 8) + o / 8) * in + i) * 8 + o % 8] = sum;
          }
      }
    to += in * out * (layers[l].step == 2 ? 9 : PARTS);
    biases[l] = from;
    from += out;
  }
  head = from;
}

typedef struct { V *px; int channels, width, height, row, plane; } Map;
/** Zeros lie around a map, as in training: one px left and above, and right and below as far as the last tile reads. */
INLINE int padded(int side) { return (side + 3) / 4 * 4 + 2; }
INLINE V *at(const Map *m, int plane, int y, int x) { return m->px + plane * m->plane + (y + 1) * m->row + x + 1; }
static int vectors(int channels, int width, int height) { return channels / 4 * padded(width) * padded(height); }
/** Takes the room of a map from `*free`. */
static Map map(V **free, int channels, int width, int height) {
  const Map m = {*free, channels, width, height, padded(width), padded(width) * padded(height)};
  *free += vectors(channels, width, height);
  return m;
}

/** `n` px side by side of the 8 channels out from plane `plane` on, in a layer of step 2. */
INLINE void halvedPx(int l, const Map *in, Map *out, int plane, int y, int x, int n) {
  const float *w = weights[l] + plane / 2 * layers[l].in * 72, *bias = biases[l] + plane * 4;
  V sum[4][2];
  for (int j = 0; j < n; j++)
    for (int half = 0; half < 2; half++) sum[j][half] = *(V *)(bias + 4 * half);
  for (int c = 0; c < layers[l].in; c++)
    for (int dy = -1; dy <= 1; dy++) {
      const float *from = (float *)at(in, c / 4, 2 * y + dy, 2 * x - 1) + c % 4;
      for (int dx = 0; dx < 3; dx++, w += 8)
        for (int j = 0; j < n; j++)
          for (int half = 0; half < 2; half++) sum[j][half] += all(from[4 * dx + 8 * j]) * *(V *)(w + 4 * half);
    }
  for (int j = 0; j < n; j++)
    for (int half = 0; half < 2; half++) *at(out, plane + half, y, x + j) = relu(sum[j][half]);
}
/** A layer of step 2: `out` is half as wide and high as `in`. */
static void halved(int l, const Map *in, Map *out) {
  for (int plane = 0; plane < out->channels / 4; plane += 2)
    for (int y = 0; y < out->height; y++) {
      int x = 0;
      // four at a time share each weight they load
      for (; x + 4 <= out->width; x += 4) halvedPx(l, in, out, plane, y, x, 4);
      for (; x < out->width; x++) halvedPx(l, in, out, plane, y, x, 1);
    }
}

/** Six px in a line, `s` apart, to their six parts. */
INLINE void toParts(V *d, int s) {
  const V a = d[0], b = d[s], c = d[2 * s], e = d[3 * s], f = d[4 * s], g = d[5 * s];
  const V p = f - 4 * c, q = e - 4 * b, r = f - c, t = 2 * (e - b);
  d[0] = 4 * a - 5 * c + f;
  d[s] = p + q;
  d[2 * s] = p - q;
  d[3 * s] = r + t;
  d[4 * s] = r - t;
  d[5 * s] = 4 * b - 5 * e + g;
}
/** Six parts in a line, `s` apart, to four px. */
INLINE void toPx(const V *d, int s, V *o, int so) {
  const V p = d[s] + d[2 * s], q = d[s] - d[2 * s], r = d[3 * s] + d[4 * s], t = d[3 * s] - d[4 * s];
  o[0] = d[0] + p + r;
  o[so] = q + 2 * t;
  o[2 * so] = p + 4 * r;
  o[3 * so] = q + 8 * t + d[5 * s];
}

/** A layer of step 1 on the channels of `below`, doubled in width and height, then those of `beside`; `below` may be 0. */
static void same(int l, const Map *below, const Map *beside, Map *out) {
  const int in = layers[l].in, blocks = layers[l].out / 8, first = below ? below->channels : 0;
  for (int y = 0; y < out->height; y += 4)
    for (int left = 0; left < out->width; left += 4 * TILES) {
      const int rest = (out->width - left + 3) / 4, tiles = rest < TILES ? rest : TILES;
      for (int t = 0; t < tiles; t++)
        for (int c = 0; c < in; c += 4) {
          V d[PARTS];
          for (int i = 0; i < 6; i++)
            for (int j = 0; j < 6; j++) {
              const int fromY = y - 1 + i, fromX = left + 4 * t - 1 + j;
              d[6 * i + j] = c < first ? *at(below, c / 4, fromY >> 1, fromX >> 1) : *at(beside, (c - first) / 4, fromY, fromX);
            }
          for (int j = 0; j < 6; j++) toParts(d + j, 6);
          for (int i = 0; i < 6; i++) toParts(d + 6 * i, 1);
          for (int part = 0; part < PARTS; part++) partsIn[((part * TILES + t) * in + c) / 4] = d[part];
        }
      for (int part = 0; part < PARTS; part++)
        for (int block = 0; block < blocks; block++) {
          const float *w = weights[l] + (part * blocks + block) * in * 8;
          V *to = partsOut + (part * blocks + block) * TILES * 2;
          // four tiles share each weight they load; those past the last tile are worked out for nothing
          for (int t = 0; t < tiles; t += 4) {
            const float *from = (float *)partsIn + (part * TILES + t) * in;
            V sum[4][2] = {};
            for (int c = 0; c < in; c++)
              for (int j = 0; j < 4; j++)
                for (int half = 0; half < 2; half++) sum[j][half] += all(from[j * in + c]) * *(V *)(w + 8 * c + 4 * half);
            for (int j = 0; j < 4; j++)
              for (int half = 0; half < 2; half++) to[(t + j) * 2 + half] = sum[j][half];
          }
        }
      for (int plane = 0; plane < 2 * blocks; plane++)
        for (int t = 0; t < tiles; t++) {
          V d[PARTS], lines[24], px[16];
          for (int part = 0; part < PARTS; part++) d[part] = partsOut[((part * blocks + plane / 2) * TILES + t) * 2 + plane % 2];
          for (int j = 0; j < 6; j++) toPx(d + j, 6, lines + j, 6);
          for (int i = 0; i < 4; i++) toPx(lines + 6 * i, 1, px + 4 * i, 1);
          const V bias = *(V *)(biases[l] + 4 * plane);
          // the last tiles reach past the map, and the zeros there have to stay
          for (int i = 0; i < 4 && y + i < out->height; i++)
            for (int j = 0; j < 4 && left + 4 * t + j < out->width; j++)
              *at(out, plane, y + i, left + 4 * t + j) = relu(px[4 * i + j] + bias);
        }
    }
}

// the search asks for at most 2,000,000 px; up to here every size below fits its number
enum { MOST_PX = 1 << 23 };
/** The first byte after the static data, from the linker. */
extern V __heap_base[];
static int width, height;

/**
 * Room for a picture of `w` x `h` px, three planes of numbers from 0 to 1, and for all that `run` needs. Returns 0 when a
 * side is no multiple of 16, the picture is too large, or there is no more memory.
 */
EXPORT(room) float *room(int w, int h) {
  if (w <= 0 || h <= 0 || w % 16 || h % 16 || (long long)w * h > MOST_PX) return 0;
  // the picture and the heat map, 3 1/4 numbers per px, and the maps of `run`
  const size_t needed = w * h / 16 * 13 + 3 * vectors(16, w / 2, h / 2) + 2 * vectors(32, w / 4, h / 4) +
                        2 * vectors(48, w / 8, h / 8) + 2 * vectors(64, w / 16, h / 16);
  // each picture takes the place of the last, so the memory grows only for one larger than all before
  const size_t pages = ((size_t)(__heap_base + needed) + 65535) / 65536, there = __builtin_wasm_memory_size(0);
  if (pages > there && __builtin_wasm_memory_grow(0, pages - there) == (size_t)-1) return 0;
  width = w;
  height = h;
  return (float *)__heap_base;
}

/**
 * Runs the net on the picture in the last `room`. Returns the heat map, half as wide and high, before its last step: that
 * is a sigmoid, whose exponential JavaScript has.
 */
EXPORT(run) float *run(void) {
  const int w = width, h = height;
  const float *picture = (float *)__heap_base;
  float *heat = (float *)__heap_base + 3 * w * h;
  V *const maps = (V *)(heat + w * h / 4), *free = maps;
  Map last = map(&free, 16, w / 2, h / 2);
  Map a0 = map(&free, 16, w / 2, h / 2), a1 = map(&free, 16, w / 2, h / 2);
  Map b0 = map(&free, 32, w / 4, h / 4), b1 = map(&free, 32, w / 4, h / 4);
  Map c0 = map(&free, 48, w / 8, h / 8), c1 = map(&free, 48, w / 8, h / 8);
  Map d0 = map(&free, 64, w / 16, h / 16), d1 = map(&free, 64, w / 16, h / 16);
  // the zeros around the maps lie elsewhere at each size
  for (V *v = maps; v < free; v++) *v = all(0);

  // the input lies where the last map will: it is a little smaller, and read before that one is written
  V *start = maps;
  const Map input = map(&start, 4, w, h);
  for (int y = 0; y < h; y++)
    for (int x = 0; x < w; x++) {
      const float *px = picture + y * w + x;
      // the net was trained on numbers from -0.5 to 0.5
      *at(&input, 0, y, x) = (V){px[0] - .5f, px[w * h] - .5f, px[2 * w * h] - .5f, 0};
    }
  halved(0, &input, &a0);
  same(1, 0, &a0, &a1);
  halved(2, &a1, &b0);
  same(3, 0, &b0, &b1);
  halved(4, &b1, &c0);
  same(5, 0, &c0, &c1);
  halved(6, &c1, &d0);
  same(7, 0, &d0, &d1);
  // the way up writes over maps of the way down that nothing reads any more
  same(8, &d1, &c1, &c0);
  same(9, &c0, &b1, &b0);
  same(10, &b0, &a1, &a0);
  same(11, 0, &a0, &last);
  // the head: one number per px from its 16 channels
  for (int y = 0; y < h / 2; y++)
    for (int x = 0; x < w / 2; x++) {
      V sum = all(0);
      for (int plane = 0; plane < HEAD / 4; plane++) sum += *at(&last, plane, y, x) * *(V *)(head + 4 * plane);
      heat[y * (w / 2) + x] = head[HEAD] + sum[0] + sum[1] + sum[2] + sum[3];
    }
  return heat;
}
