# cobell206.github.io

My home page: plain HTML, CSS and JavaScript, no build step and no dependencies. Serve the folder to see it, for example
`python3 -m http.server`, since browsers don't load modules from a file.

- `index.html`, `style.css`: the page.
- `page.js`: the depth effects, the PDF reader, and when the wind tunnel runs.
- `skier.js`: the wind tunnel, a 2D lattice Boltzmann flow solver in WebGL 2, and the skier, whose drawing is also the
  solid the air meets. Without WebGL 2 the page shows `images/tunnel.webp`, a still from the same solver.

The house and condo are captured from [Model Home](https://github.com/cobell206/model-home). The Baja car is built from
the frame, suspension and driver geometry of my
[Baja design tool](https://github.com/superdupercolin/sae-baja-simulation), with the wheels at full droop.

The model map stands a tower for each city in [City Performance](https://github.com/cobell206/city-performance). Its
height is the city's 2024 spending per resident and its bands are what the money went to. Towers that would overlap are
moved apart. Alaska and Hawaii are drawn in the Gulf at their own scales. The coastline is from
[Natural Earth](https://www.naturalearthdata.com/).

`heat-sink-designer/` redirects the old address of [Analysis Hub](https://github.com/cobell206/analysis-hub).
