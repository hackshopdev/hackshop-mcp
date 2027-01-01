import { studyModel } from "./study";
import { studies as flagships } from "./flagships";
import { studies as featured } from "./featured";
import { studies as cores } from "./cores";
import { studies as pocket } from "./pocket";
import { studies as home } from "./home";
import { studies as devkits } from "./devkits";
import { studies as ink } from "./ink";
import { studies as waveshare } from "./waveshare";
import { studies as edge } from "./edge";
import { atomStudies } from "./atoms";
import { lilyStudies } from "./lily";
import { visionStudies } from "./vision";
import { sensingStudies } from "./sensing";
import { deskStudies } from "./desk";
import { interfaceStudies } from "./interfaces";
import { robotStudies } from "./quadrupeds";
import { opticsStudies } from "./optics";

// One source supplies the viewer, exported diagrams and published size records.
const studies = [
  ...flagships, ...featured, ...cores, ...pocket, ...home, ...devkits, ...ink, ...waveshare, ...edge,
  ...atomStudies,
  ...lilyStudies,
  ...visionStudies,
  ...sensingStudies,
  ...deskStudies,
  ...interfaceStudies,
  ...robotStudies,
  ...opticsStudies,
];
export const STUDY_MODELS = studies.map(studyModel);
export const STUDY_DIMENSIONS = Object.fromEntries(studies.map(s => [s.deviceId, s.dimensions]));
