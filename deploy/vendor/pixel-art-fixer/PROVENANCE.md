# Pixel Art Fixer Rust engine

Upstream: https://github.com/Retro-Diffusion/pixel-art-fixer

Pinned revision: `ef376e57e1c272633ca2dbf5f29ec3fcf6596465`.
License: MIT, retained verbatim in `rust-core/LICENSE`.

`rust-core/src/` contains the upstream Rust source, including all default full
detector voters, consensus/arbitration and default `two_stage_pack` reconstruction.
This is **not** the separately advertised neural engine, and is not a TypeScript
approximation. The upstream Windows CLI `main.rs` is retained for provenance but
not built. The local manifest builds a library/CDylib and retains only `rustfft`;
image-file decoding, CLI JSON serialization and Rayon are not needed by the RGBA ABI.

Local changes to upstream algorithm modules are mechanical serialization only:
`rayon::join` becomes `crate::serial::join`; ordered `into_par_iter`, `par_iter`
and `par_chunks_mut` become standard `into_iter`, `iter` and `chunks_mut`.
The join evaluates its two closures in sequence. No equations, thresholds,
candidate arbitration, adaptive color-count or reconstruction logic are changed.
The serialized implementation also builds natively for parity verification.

LIBMS additions: `serial` in `lib.rs`, `wasm_api.rs`, `examples/parity.rs` and
the manifest/build profile. The ABI accepts RGBA bytes, calls `detect_full`, then
`two_stage_pack(..., 0)` exactly as the upstream default `process` command does.
Source data is limited to 4,000,000 pixels, 16 minimum and 4096 maximum pixels per
edge (minimum follows upstream Python public API). Native
detected output is rejected above 65,536 cells **before** two-stage work-buffer
allocation. WASM linear memory has a 384 MiB hard ceiling. Runtime traps must be
handled by the calling worker's fallback/termination policy. Worker timeout and
cancel policies are host responsibilities; this synchronous core cannot be
interrupted inside its own WASM call.

Output is the detected native grid; target-size resampling and real bead-palette
matching remain LIBMS host responsibilities. Upstream reconstruction uses alpha
127 thresholds, so the host must preserve its own original-input transparency
semantics instead of treating repaired alpha as a replacement contract.

Rebuild: `CARGO=/path/to/cargo node tools/build-pixel-art-fixer-wasm.mjs` with
the matching `rustc` on PATH and `wasm32-unknown-unknown` standard library installed.
No global toolchain installation or network dependency exists at application runtime.
The artifact is loaded only from the same site's `vendor/pixel-art-fixer/` directory.

Verification: `examples/parity.rs` is an identical fixture harness for the pinned
upstream native build and the serialized local native build. The checked-in native
fixture JSON is then compared with real `WebAssembly.instantiate` execution by
`tests/pixel-art-fixer-wasm.test.mjs`, including repeated execution and source
immutability. Fixtures cover aligned skin/background/details, transparent cells,
perturbed pixels and a small non-square grid. These are numerical parity tests,
not browser performance claims or evidence that every photo benefits.

Build verified on isolated Rust `1.99.1 (58cf8f9c3 2026-10-13)`, target
`wasm32-unknown-unknown`, locked upstream dependency versions (`num-integer`
0.1.46; not the later 0.1.47). The release artifact SHA256 is
`020aa14b663e7d0e91de6c16ba7a2d0096335683f585d13c397f881637ff55d0`.
All dependency license texts are in `DEPENDENCY_LICENSES.txt`.

2026-10-20 Node/WASM measurements (not browser measurements; each uses fresh
instance): opaque five-color 8-pixel-block fixtures at 512² / 1024² / 2000² took
204 / 210 / 575 ms and grew linear memory to 19.0625 / 70.8125 / 264.875 MiB.
Deterministic noisy fixtures 256² / 512² exercised `arbitrated` consensus, took
414 / 547 ms and grew memory to 6.875 / 22.25 MiB. These finite fixtures do not
prove every 4 MP input remains within budget; worker termination and safe fallback
remain mandatory. WASM linear memory cannot shrink after free; host may recycle
worker/instance after large jobs.

## Legacy JavaScript fallback provenance (still applicable)

Source: https://github.com/Retro-Diffusion/pixel-art-fixer

Pinned upstream revision: `ef376e57e1c272633ca2dbf5f29ec3fcf6596465`.
License: MIT, copyright Astropulse, LLC (see LICENSE).

The LIBMS pure JavaScript module `smart-preprocessing/pixel-art-fixer-sampler.mjs`
adapts `python/pixelfixer/reconstruct.py` functions `adaptive_k` and
`two_stage_pack`, reading the RGB quantizer in `python/pixelfixer/quantize.py`.
It preserves the selected algorithm's two distinct stages: global structural
RGB labels vote with triangular cell-center weighting; the winning region is
colored from original pixels, not from its quantized center.

This is NOT the complete upstream engine, neural-network model, automatic
grid detector, phase arbiter, warped-cut reconstructor, or native Rust port.
The requested target dimensions define a regular grid directly, so the
detectors and legacy phase/snapping reconstruction are deliberately excluded.

## Explicit differences

- Input/output dimensions are caller-controlled; non-square grids and enlargement
  are supported. Empty enlarged cells use their nearest source center, rather
  than upstream's black/transparent empty-cell fallback.
- Structural clustering uses weighted means of occupied 4-bit RGB histogram
  bins (at most 4096), deterministic farthest-point initialization and at most
  12 Lloyd iterations. Upstream runs cv2/sklearn on up to 60,000 source samples.
  Bin means receive labels, not each exact original RGB. This bounds browser
  cost but is not a claim of numerical parity with cv2 or sklearn.
- Invisible RGB never participates in clustering or color votes. The caller's
  alpha threshold (default 8) replaces upstream's alpha >127 output mask;
  a cell still requires a strict majority of visible source pixels. Fully
  transparent output RGB is zero. Opaque white remains opaque.
- Exact target size, original source bytes, and null semantics are preserved.
  Returned RGB is a sampling intermediate; the existing LIBMS brand palette
  matching stage must map it to legal palette identities. No brand code is
  generated or inferred in this module.
- Source input is bounded to 4,000,000 pixels; target axes are 1–1000. Invalid
  sizes throw an explicit error instead of silently resizing. Complexity is
  O(source pixels + occupied bins × K × 12 + target cells × K), K ≤48;
  memory does not allocate a targetCells × K vote matrix. Production callers
  should run the sampler in a worker, not synchronously on the UI thread.

Independent local tests check deterministic output, immutable input, explicit
size including enlargement, transparency, opaque whites, and rare details.
They are contract tests, not proof of upstream full-engine image parity.
