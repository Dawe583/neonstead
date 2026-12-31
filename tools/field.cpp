// Orthographic offline baker. Units are sprite pixels. +Y faces camera.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
using namespace std;
struct Point {
  float x, y, z;
};
struct Pixel {
  unsigned char r, g, b, a;
};
constexpr int S = 8;
int W, H, countFaces;
float angle, base;
vector<float> depth;
vector<Pixel> pixels;
void begin(int w, int h, float foot, float yaw = 0) {
  W = w * S;
  H = h * S;
  base = foot;
  angle = yaw;
  pixels.assign(W * H, {});
  depth.assign(W * H, -100);
  countFaces = 0;
}
void triangle(Point a, Point b, Point c, int color) {
  countFaces++;
  float x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, u = c.x - a.x,
        v = c.y - a.y, w = c.z - a.z;
  float nz = x * v - y * u;
  if (nz <= 0)
    return;
  int l = ceil(min({a.x, b.x, c.x})), r = max({a.x, b.x, c.x});
  int t = ceil(min({a.y, b.y, c.y})), d = max({a.y, b.y, c.y});
  if (l > r || t > d)
    return;
  float nx = y * w - z * v, ny = z * u - x * w,
        len = sqrt(nx * nx + ny * ny + nz * nz);
  float key = max(0.f, (-.58f * nx - .68f * ny + .45f * nz) / len);
  float rim = max(0.f, (nx - ny - .7f * nz) / len);
  float light = .49f + .83f * key;
  auto channel = [&](int shift, float bounce) {
    return (unsigned char)min(255.f, ((color >> shift) & 255) * light +
                                         rim * rim * bounce);
  };
  Pixel p = {channel(16, 21), channel(8, 41), channel(0, 55), 255};
  for (int j = max(0, t); j <= min(H - 1, d); j++)
    for (int i = max(0, l); i <= min(W - 1, r); i++) {
      float s = ((i - a.x) * v - (j - a.y) * u) / nz,
            q = ((j - a.y) * x - (i - a.x) * y) / nz;
      if (s < 0 || q < 0 || s + q > 1)
        continue;
      int k = j * W + i;
      float h = a.z + s * z + q * w;
      if (h > depth[k]) {
        depth[k] = h;
        pixels[k] = p;
      }
    }
}
// Superellipsoid with optional displacement for fabric, stone and foliage.
void part(int color, float X, float Y, float Z, float A, float B, float C,
          float exponent = .8, float texture = .012, int n = 172,
          float tilt = 0) {
  auto shape = [&](float a) { return copysignf(powf(abs(a), exponent), a); };
  vector<Point> row(2 * n + 1);
  float ca = cos(angle), sa = sin(angle);
  for (int j = 0; j <= n; j++) {
    float lat = M_PI * (double(j) / n - .5), h = shape(sin(lat)),
          radius = j == 0 || j == n ? 0 : shape(cos(lat));
    Point prev{}, last{};
    for (int i = 0; i <= 2 * n; i++) {
      float lon = M_PI * i / n;
      float x = radius * shape(cos(lon)), y = radius * shape(sin(lon));
      float f = 1 + texture * (sin(7 * x + 3 * y) * cos(8 * h + y) +
                               .45 * sin(27 * h + 5 * x + 3 * y) +
                               .24 * cos(38 * x - 29 * y + 19 * h) +
                               .1 * sin(113 * y + 89 * x));
      x = X + x * A * f;
      y = Y + y * B * f + h * tilt;
      float z = Z + h * C * f, front = x * sa + y * ca;
      Point p = {W * .5f + S * (x * ca - y * sa),
                 S * (base - .8660254f * z + .5f * front),
                 S * (.8660254f * front + .5f * z)};
      if (j && i) {
        if (j > 1)
          triangle(prev, row[i], p, color);
        if (j < n)
          triangle(prev, p, last, color);
      }
      prev = row[i];
      row[i] = last = p;
    }
  }
}
void finish() {
  fprintf(stderr, "%d triangles\n", countFaces);
  if (countFaces < 2000000)
    abort();
  fwrite(pixels.data(), 4, pixels.size(), stdout);
}
void actor(int id, int *pal, int frame, int dir) {
  begin(32, 48, 44,
        dir == 0   ? 0
        : dir == 1 ? 1.5707963
        : dir == 2 ? -1.5707963
                   : 3.1415926);
  int skin = pal[0], hair = pal[1], coat = pal[2], shirt = pal[3],
      pants = pal[4], boot = pal[5], trim = pal[6];
  float stride = frame == 1 ? 1 : frame == 3 ? -1 : 0;
  float b = abs(stride) * -.65 + (frame == 4 ? .32 : 0),
        width = 6 + (id == 1 || id == 4 ? .8 : 0);
  part(shirt, 0, -4, 30 + b, 5, 3, 7, .35);
  part(trim, 0, -7, 31 + b, 3, .25, .6, .35);
  part(coat, 0, 0, 29 + b, width, 4, 8, .62, .034);
  part(pants, 0, 0, 21, 5, 3.8, 3);
  part(boot, 0, 0, 23, 5.7, 4.2, 1.1, .4);
  part(trim, 0, 4.2, 23, 1.35, .4, .8, .35);
  part(shirt, 0, 4, 29 + b, .38, .35, 5, .45);
  part(trim, 0, 0, 35 + b, 6, 4.7, 1.65, .65);
  part(skin, 0, .4, 40 + b, 4.45, 4.25, 5.55);
  part(hair, 0, -1, 43 + b, 5.2, 4.8, 3.85);
  part(hair, 0, -3, 40 + b, 4.8, 2.4, id == 3 || id == 7 ? 8 : 4);
  for (int i = 0; i < 8; i++)
    part(hair, (i - 3.5) * 1.12, 2.8, 44 + b + .8 * sin(i + id), 1.25, 1.6,
         1.7 + .7 * cos(i + id), .87, .045);
  for (int s : {-1, 1}) {
    float step = s * stride;
    part(pants, s * 2.7, step * 2, 16, 2.65, 2.8, 6, .72, .027, 172, -step * 2);
    part(pants, s * 2.7, step * 4, 8, 2.3, 2.3, 5, .72, .027, 172, -step);
    part(boot, s * 2.7, step * 5, 5, 2.55, 2.6, 3, .55);
    part(boot, s * 2.7, step * 5 + 1, 2.6 + max(0.f, -step), 2.65, 3.8, 1.95,
         .5);
    part(coat, s * width, -step * 1.6, 31 + b, 2.36, 2.65, 4.9, .77, .024, 172,
         step * 1.7);
    part(trim, s * width, -step * 2, 30 + b, 2.43, 2.72, .53);
    part(shirt, s * (width + .5), 1 - step * 4, 25 + b, 2, 2, 4, .72, .02, 172,
         step);
    part(boot, s * (width + .5), 2 - step * 5, 21 + b, 1.8, 2, 2.4);
    part(hair, s * 1.85, 4.38, 40.5 + b, .62, .44, .89);
    part(shirt, s * 4.6, 0, 40 + b, .88, 1.6, 2.18);
    part(trim, s * 5.25, 0, 40 + b, .41, 1, 1.34);
  }
  if (id == 2 || id == 1) {
    part(shirt, 0, 4, 41 + b, 4.62, 1, 1.72, .52);
    part(trim, 0, 5, 41 + b, 3.8, .4, .48);
  }
  if (id == 5 || id == 7)
    part(hair, 2, -3, 45 + b, 3, 3, 3);
  finish();
}
void landscape();
int main(int argc, char **) {
  if (argc > 1) {
    landscape();
    return 0;
  }
  int pal[7];
  for (int i = 0; i < 8; i++) {
    for (auto &c : pal)
      if (scanf("%x", &c) != 1)
        return 1;
    for (int d = 0; d < 4; d++)
      for (int f : {0, 1, 3, 4})
        actor(i, pal, f, d);
  }
}
void landscape() {
  const int foliage[] = {0x409769, 0x378787, 0x74974d};
  const int light[] = {0x8affda, 0xe6aaff, 0xffcb70};
  const int stone[] = {0x897584, 0x657785, 0x936a59};
  for (int k = 0; k < 7; k++)
    for (int v = 0; v < 3; v++) {
      begin(k ? 28 : 40, k ? 32 : 52, (k == 1 || k == 2 || k == 5) ? 25 : k ? 28 : 48, .55 + .13 * v);
      if (k == 0) {
        part(0x66453c, 0, 0, 16, 2.4, 2.5, 17, .83, .09);
        for (int j = 0; j < 7; j++) {
          float r = 10 - j * 1.25;
          for (int i = 0; i < 11; i++) {
            float a = i * 2.4 + j;
            part(foliage[v], cos(a) * r, sin(a) * r,
                 15 + j * 5 + sin(i * 3.1 + j), r * .45 + 1, r * .48 + 1, 4.7,
                 .93, .19, 92);
          }
        }
        for (int i = 0; i < 15; i++)
          part(light[v], 10 * cos(i * 2.4), 10 * sin(i * 2.4), 19 + 6 * sin(i),
               .52, .52, .7, 1, 0, 32);
      } else if (k == 1) {
        for (int i = 0; i < 5; i++) {
          float r = 7 - i;
          part(stone[v], i ? cos(i * 2.4) * 7 : 0, i ? sin(i * 2.4) * 5 : 0,
               r * .58, r, r * .75, r * .79, .58, .13, 340);
        }
      } else if (k == 2) {
        for (int i = -2; i <= 2; i++) {
          float h = 12 - abs(i) * 3;
          part(light[v], i * 3, abs(i) * 1.5, h, 2.1, 2.3, h, .7, .021, 340,
               -i * 2);
        }
      } else if (k == 3) {
        for (int i = -1; i <= 1; i++) {
          float h = i ? 6 : 13;
          part(0xffdfb8, i * 6, abs(i) * 3, h / 2, 1.2, 1.2, h / 2, .84, .025,
               310);
          part(light[v], i * 6, abs(i) * 3, h, i ? 3.6 : 6, i ? 3.6 : 6,
               i ? 2.3 : 4, .85, .042, 310);
        }
      } else if (k == 4) {
        part(foliage[v], 0, 0, 13, 3, 3, 13, .6, .039, 340);
        for (int s : {-1, 1}) {
          part(foliage[v], s * 4, 0, 10 + s * 2, 4, 2, 2, .65, .03, 340);
          part(foliage[v], s * 6, 0, 14 + s * 2, 2, 2, 5, .65, .03, 340);
          part(light[v], s * 6, 0, 19 + s * 2, 1.8, 1.8, 1.4, .84, .04, 150);
        }
      } else {
        float e = k == 5 ? .16 : 1;
        part(stone[v], 0, 0, 8, 7, 7, 8, k == 5 ? .18 : .53, .012, 340);
        for (int j : {2, 6, 13, 16})
          part(j == 13 ? light[v] : 0x38344a, 0, 0, j, 7.4, 7.4, .62, e, .004,
               340);
        if (k == 5)
          for (int s : {-1, 1})
            part(0x38344a, s * 5, 0, 8, .7, 7.3, 8, .2);
      }
      finish();
    }
}
