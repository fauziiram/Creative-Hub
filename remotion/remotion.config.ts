/**
 * Note: When using the Node.JS APIs, the config file
 * doesn't apply. Instead, pass options directly to the APIs.
 *
 * All configuration options: https://remotion.dev/docs/config
 */

import { Config } from "@remotion/cli/config";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);

// overrideBundlerConfig berlaku untuk webpack maupun rspack.
// Di workspace npm, paket font ada di node_modules milik root (di luar folder
// ini). Tanpa override, URL font menjadi "../node_modules/..." yang tidak bisa
// dilayani Studio. Semua aset hasil import ditulis ke folder "aset/" di dalam bundle.
Config.overrideBundlerConfig((config) => ({
  ...config,
  output: {
    ...config.output,
    assetModuleFilename: "aset/[name]-[contenthash][ext]",
  },
}));
