# 本站 OCR 资源

仅用户点击文字校验或图例OCR时加载；图片只在浏览器Worker本地识别，不上传第三方。

- tesseract.js `5.1.1`：npm同版本dist/tesseract.min.js、worker.min.js；Apache-2.0，完整许可及打包依赖声明保留。
- tesseract.js-core `5.1.1`：LSTM和SIMD-LSTM的自包含 `*.wasm.js`，各自内嵌WASM，不需要额外二进制下载；Apache-2.0，见core/LICENSE。当前OEM固定1，不提供旧版legacy核心。
- `@tesseract.js-data/eng` `1.0.0`：原样 `4.0.0_best_int/eng.traineddata.gz`。npm封装元数据标MIT；训练数据仓库naptha/tessdata许可证为Apache-2.0（沿用此目录完整Apache许可），不把封装元数据当作底层模型授权替代。

上游：https://github.com/naptha/tesseract.js/tree/v5.1.1 、https://github.com/naptha/tesseract.js-core 、https://github.com/naptha/tessdata/tree/gh-pages 。

资源SHA-256见manifest.json。此OCR资源不参与后台图纸优化算法，不启用任何第三方推理API。首屏无预加载；首次识别仍需访问本站获取静态文件。
