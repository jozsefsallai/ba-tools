import axios from "axios";
import type {
  AttackType,
  Club,
  CombatClass,
  CombatPosition,
  CombatRole,
  DefenseType,
  EquipmentKind,
  School,
  WeaponType,
} from "../../lib/db/client";

const STUDENTS_TABLE = "https://schaledb.com/data/en/students.min.json";
const STUDENTS_TABLE_JP = "https://schaledb.com/data/jp/students.min.json";
const STUDENTS_TABLE_KR = "https://schaledb.com/data/kr/students.min.json";
const STUDENTS_TABLE_TW = "https://schaledb.com/data/tw/students.min.json";
const STUDENTS_TABLE_TH = "https://schaledb.com/data/th/students.min.json";

export enum StudentLimitedType {
  Permanent = 0,
  Limited = 1,
  Welfare = 2,
  Fest = 3,
  Archive = 4,
}

type PerServerAttribute<T> = [
  jp: T,
  global: T,
  cn: T,
];

export type RawEffect = {
  Type: string;
  Scale: number[];
};

export type RawExSkill = {
  Name: string;
  Desc: string;
  Parameters: Array<string[]>;
  Cost?: number[];
  ExtraSkills?: Array<RawExSkill>;
  Effects: Array<RawEffect>;
};

export type RawPassiveSkill = {
  Name: string;
  Desc: string;
  Parameters: Array<string[]>;
  Effects: Array<RawEffect>;
};

export type RawStudentSkillsData = {
  Ex: RawExSkill; // EX skill
  Public: RawPassiveSkill; // Normal skill
  Passive: RawPassiveSkill; // Enhanced skill
  ExtraPassive: RawPassiveSkill; // Subskill
};

export type RawGearData = {
  Released?: PerServerAttribute<boolean>;
  StatType?: string;
  StatValue?: number[];
  Name?: string;
  Desc?: string;
  TierUpMaterial?: number[][];
  TierUpMaterialAmount?: number[][];
};

export type RawStudentData = {
  Id: number;
  DefaultOrder: number;
  IsReleased: PerServerAttribute<boolean>;
  PathName: string;
  DevName: string;
  Name: string;
  School: School;
  Club: Club;
  StarGrade: number;
  SquadType: CombatClass;
  TacticRole: CombatRole;
  Position: CombatPosition;
  BulletType: AttackType;
  ArmorType: DefenseType;
  StreetBattleAdaptation: number;
  OutdoorBattleAdaptation: number;
  IndoorBattleAdaptation: number;
  WeaponType: WeaponType;
  Cover: boolean;
  Equipment: EquipmentKind[];
  FamilyName: string;
  PersonalName: string;
  CharacterAge: string;
  Birthday: string;
  ProfileIntroduction: string;
  Hobby: string;
  CharacterVoice: string;
  Illustrator: string;
  Designer: string;
  CharHeightMetric: string;
  Skills: RawStudentSkillsData;
  MemoryLobby: number[];
  FavorItemTags: string[];
  FavorItemUniqueTags: string[];
  IsLimited: PerServerAttribute<StudentLimitedType>;
  LinkedCharacterId?: number | null;
  SearchTags: string[];
  Gear?: RawGearData;
  StabilityPoint?: number;
  AttackPower1?: number;
  AttackPower100?: number;
  MaxHP1?: number;
  MaxHP100?: number;
  DefensePower1?: number;
  DefensePower100?: number;
  HealPower1?: number;
  HealPower100?: number;
  DodgePoint?: number;
  AccuracyPoint?: number;
  CriticalPoint?: number;
  CriticalDamageRate?: number;
  AmmoCount?: number;
  AmmoCost?: number;
  Range?: number;
  SightPoint?: number;
  RegenCost?: number;
};

export type StudentLocale = "en" | "jp" | "kr" | "tw" | "th";

export type NameOverride = {
  name: string;
  firstName: string;
  lastName: string;
};

export type NameOverrides = Partial<Record<StudentLocale, NameOverride>>;

export type SeedStudentInput = Omit<RawStudentData, "Skills"> & {
  Skills?: RawStudentSkillsData;
  baseVariantId?: string | null;
  __nameOverrides?: NameOverrides;
};

async function fetchStudentsTable(
  url: string,
): Promise<Record<string, RawStudentData>> {
  const response = await axios.get(url);

  return response.data;
}

export function fetchStudentsData() {
  return fetchStudentsTable(STUDENTS_TABLE);
}

export function fetchStudentsDataJP() {
  return fetchStudentsTable(STUDENTS_TABLE_JP);
}

export function fetchStudentsDataKR() {
  return fetchStudentsTable(STUDENTS_TABLE_KR);
}

export function fetchStudentsDataTW() {
  return fetchStudentsTable(STUDENTS_TABLE_TW);
}

export function fetchStudentsDataTH() {
  return fetchStudentsTable(STUDENTS_TABLE_TH);
}
