import {
  BookOpenIcon,
  BriefcaseIcon,
  BugIcon,
  CameraIcon,
  ChartLineIcon,
  CloudIcon,
  CodeIcon,
  FileTextIcon,
  FlaskConicalIcon,
  GiftIcon,
  GlobeIcon,
  GraduationCapIcon,
  HeartIcon,
  HouseIcon,
  KeyRoundIcon,
  MoonIcon,
  MusicIcon,
  PaletteIcon,
  SendIcon,
  ShoppingCartIcon,
  StarIcon,
  TargetIcon,
  UsersIcon,
  Volume2Icon,
} from "lucide-react";

import { PROJECT_COLORS } from "../../lib/projects/projectOptions";

const DRAWINGS = {
  cloud: CloudIcon,
  moon: MoonIcon,
  target: TargetIcon,
  gift: GiftIcon,
  key: KeyRoundIcon,
  speaker: Volume2Icon,
  globe: GlobeIcon,
  chart: ChartLineIcon,
  people: UsersIcon,
  send: SendIcon,
  bug: BugIcon,
  document: FileTextIcon,
  code: CodeIcon,
  book: BookOpenIcon,
  briefcase: BriefcaseIcon,
  study: GraduationCapIcon,
  home: HouseIcon,
  heart: HeartIcon,
  music: MusicIcon,
  camera: CameraIcon,
  palette: PaletteIcon,
  lab: FlaskConicalIcon,
  cart: ShoppingCartIcon,
  star: StarIcon,
};

export default function ProjectIcon({ icon, color, className }) {
  const Drawing = DRAWINGS[icon] || CloudIcon;

  return (
    <Drawing
      aria-hidden="true"
      className={className}
      style={{ color: PROJECT_COLORS[color] }}
    />
  );
}
