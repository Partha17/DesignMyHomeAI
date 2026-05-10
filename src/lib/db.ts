import Dexie, { type Table } from "dexie";
import type {
  DesignVariant,
  FloorPlan,
  Project,
} from "./types";

class AppDB extends Dexie {
  projects!: Table<Project, string>;
  floorPlans!: Table<FloorPlan, string>;
  designVariants!: Table<DesignVariant, string>;

  constructor() {
    super("designmyhomeai");
    this.version(1).stores({
      projects: "id, updatedAt",
      floorPlans: "id, updatedAt",
      designVariants: "id, projectId, createdAt",
    });
  }
}

let _db: AppDB | null = null;
export function db(): AppDB {
  if (typeof window === "undefined") {
    throw new Error("DB only available in the browser");
  }
  if (!_db) _db = new AppDB();
  return _db;
}

export function newId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}
