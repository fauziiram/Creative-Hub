import React from "react";
import type { TemplateId } from "@creative-hub/core";
import { AdeganScene } from "./AdeganScene";
import { AlurScene } from "./AlurScene";
import { AntarmukaScene } from "./AntarmukaScene";
import { ChatScene } from "./ChatScene";
import { CodeScene } from "./CodeScene";
import { CompareScene } from "./CompareScene";
import { DiagramScene } from "./DiagramScene";
import { DokumenScene } from "./DokumenScene";
import { GrafikScene } from "./GrafikScene";
import { LinimasaScene } from "./LinimasaScene";
import { ListScene } from "./ListScene";
import { MediaScene } from "./MediaScene";
import { TerminalScene } from "./TerminalScene";
import { TitleScene } from "./TitleScene";
import type { TemplateProps } from "./types";

export const TEMPLATE: Record<TemplateId, React.FC<TemplateProps>> = {
  title: TitleScene,
  list: ListScene,
  code: CodeScene,
  terminal: TerminalScene,
  diagram: DiagramScene,
  compare: CompareScene,
  chat: ChatScene,
  alur: AlurScene,
  adegan: AdeganScene,
  grafik: GrafikScene,
  dokumen: DokumenScene,
  linimasa: LinimasaScene,
  antarmuka: AntarmukaScene,
  media: MediaScene,
};
