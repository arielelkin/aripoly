# Polygonal Tiling Builder

Standalone web app that reconstructs an input image as a polygonal tiling with straight-edged, flat-colour polygons. You can control maximum sides per polygon, point density, and jitter, then export as SVG or PNG.

## Usage

1) Open `index.html` in a modern browser (no build step needed).  
2) Drop an image or click the dropzone to load one.  
3) Adjust:
   - **Number of polygons** (seed count for the tiling)
   - **Max sides per polygon** (cells with more sides are subdivided)
   - **Point jitter** (0 = grid, 1 = random)  
4) Press **Generate tiling**.  
5) Export with **Export SVG** or **Export PNG**.

## How it works

- Seeds are placed on a jittered grid based on the requested polygon count and jitter.  
- A Bowyer-Watson Delaunay triangulation provides neighbor relationships.  
- For each seed, a clipped Voronoi cell is built by intersecting half-planes against all neighbors; cells remain gap-free and bounded to the image.  
- Cells with more vertices than allowed are subdivided into centroid fans that respect the max side count.  
- Each polygon samples the source image at its centroid for a flat fill colour.  
- Output is rendered to both an on-page canvas (for PNG export) and SVG.

## Tips

- Higher polygon counts give finer detail but can slow generation; stay under ~1200 for comfortable performance.  
- Lower max-sides values plus higher jitter yield sharper, more faceted tilings.  
- The sample gradient button is handy for quick tests without an image file.
