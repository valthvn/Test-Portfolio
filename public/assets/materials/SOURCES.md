# Material sources

The current architecture uses nine JPEG maps stored locally at 4096×4096 (filenames ending
in `_4k.jpg`). They were downloaded from the official Poly Haven asset API on 2026-10-25
and checked against the API's MD5 hashes before use. The six earlier 1024×1024 files remain
as historical assets and are no longer loaded by the current scene.
Assets are CC0: https://polyhaven.com/license

- Concrete Wall 009 — Charlotte Baglioni: https://polyhaven.com/a/concrete_wall_009
  Diffuse, OpenGL normal, roughness. Rendered in monochrome; world-space mapping.
- Concrete Floor 02 — Rob Tuytel: https://polyhaven.com/a/concrete_floor_02
  Diffuse, OpenGL normal, roughness. Rendered in monochrome with a wet surface layer.
- Concrete Layers — Amal Kumar: https://polyhaven.com/a/concrete_layers
  Diffuse, OpenGL normal, roughness. Dedicated to the full-size column modules and their
  structural ties, capitals, galleries and coping.

No network request to Poly Haven is made by the application.
