import React from "react";
import type { TemplateId } from "@creative-hub/core";
import { AlurScene } from "./AlurScene";
import { CharacterScene } from "./CharacterScene";
import { ChatScene } from "./ChatScene";
import { CodeScene } from "./CodeScene";
import { CompareScene } from "./CompareScene";
import { DiagramScene } from "./DiagramScene";
import { ListScene } from "./ListScene";
import { TerminalScene } from "./TerminalScene";
import { TitleScene } from "./TitleScene";
import type { TemplateProps } from "./types";

export const TEMPLATE: Record<TemplateId, React.FC<TemplateProps>> = {
  title: TitleScene,
  character: CharacterScene,
  list: ListScene,
  code: CodeScene,
  terminal: TerminalScene,
  diagram: DiagramScene,
  compare: CompareScene,
  chat: ChatScene,
  alur: AlurScene,
};
