import { create } from "zustand";
import type { UnitSystem } from "./units";

type UiState = {
  unit: UnitSystem;
  setUnit: (u: UnitSystem) => void;
  selectedItemId: string | null;
  setSelectedItemId: (id: string | null) => void;
};

export const useUi = create<UiState>((set) => ({
  unit: "metric",
  setUnit: (unit) => set({ unit }),
  selectedItemId: null,
  setSelectedItemId: (selectedItemId) => set({ selectedItemId }),
}));
