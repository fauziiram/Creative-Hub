import type { TataLetak } from "../lib/tata-letak";
import type { WaktuScene } from "@creative-hub/core";
import type { Bible, Kata, Scene } from "@creative-hub/core";
import type { Tema } from "@creative-hub/core";

export type TemplateProps = {
  scene: Scene;
  waktu: WaktuScene;
  bible: Bible;
  tema: Tema;
  kata: Kata[];
  tata: TataLetak;
};
