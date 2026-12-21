# Choosing a head cutout model

At `cd84bdc`, the browser loads [IMG.LY 1.7.0](https://github.com/imgly/background-removal-js/tree/main/packages/web)
with ONNX Runtime Web 1.21.0 and IS-Net FP16. Its foreground mask includes clothing.
The [quantized variant](https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/resources.json)
shrinks the download but has the same goal.

## Browser comparison

Chromium 145.0.7632.6 on macOS, headless, local HTTP assets, one fresh page per
model. Times include lazy module import, model setup, mask, PNG roundtrip and
44×44 portrait conversion. First run includes localhost transfer, **not** a
real CDN download. Warm values are the median of five more trials.

| Pipeline | Model MB | First ms | Warm ms | Shoulder pixels left |
| --- | ---: | ---: | ---: | ---: |
| IS-Net FP16 | 88.15 | 6378 | 6054 | 44,231 |
| IS-Net QUINT8 | 44.35 | 6361 | 6056 | 44,255 |
| MediaPipe Selfie Multiclass FP32 | 16.37 | 316 | 145 | 0 |

Runtime bytes are additional. The selected MediaPipe SIMD loader and WASM total
11.48 MB before compression. IMG.LY's CPU WASM and loader total 11.85 MB.
MediaPipe used XNNPACK and browser WebGL processing. ONNX used single-thread
WASM, as on a page without cross-origin isolation.

To reproduce the input, draw on a 512×512 canvas filled with #f0e4d9. Add a
#19405f ellipse at (256,525) with radii 245 and 145, then a #c88368 neck
rectangle at (208,290) sized 96×117. Draw the bundled default-head.png at
(72,25) sized 368×368. Count alpha ≥128 in rows 407–511 after processing.
Use the same source PNG each time. MediaPipe retained hair, face and accessories
(classes 1, 3 and 5). The output kept the beard and hair on visual inspection.

**Decision.** Use [Selfie Multiclass](https://huggingface.co/litert-community/MediaPipe-ImageSegmenter-Selfie-Multiclass)
with [Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter/web_js)
0.10.35. Keep manual alignment and cropping. The fixture measures a specific
failure, not general portrait accuracy or performance on phones. Test hats,
dark backgrounds, glasses, long hair and low light before drawing broader conclusions.

## Distribution

The outgoing IMG.LY package includes AGPL-3.0 terms. Its ThirdPartyLicenses.json
separately lists the IS-Net model and ONNX runtime as MIT. New builds should
omit the old runtime and model completely. This does not resolve any obligations
for earlier releases.

[MediaPipe](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE) and
the linked model card specify Apache-2.0. The Google Storage v1 model matches
the card's file byte-for-byte by SHA-256
`c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0`.
