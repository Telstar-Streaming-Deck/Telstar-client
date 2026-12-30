import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export type WizardStep = 1 | 2 | 3 | "ready";

interface WizardState {
  currentStep: WizardStep;
  obsInstalled: boolean;
  obsAccessGranted: boolean;
  scenesLoaded: boolean;
  error: string | null;
}

const initialState: WizardState = {
  currentStep: 1,
  obsInstalled: false,
  obsAccessGranted: false,
  scenesLoaded: false,
  error: null,
};

const wizardSlice = createSlice({
  name: "wizard",
  initialState,
  reducers: {
    setStep(state, action: PayloadAction<WizardStep>) {
      state.currentStep = action.payload;
      state.error = null;
    },
    setObsInstalled(state, action: PayloadAction<boolean>) {
      state.obsInstalled = action.payload;
    },
    setObsAccessGranted(state, action: PayloadAction<boolean>) {
      state.obsAccessGranted = action.payload;
    },
    setScenesLoaded(state, action: PayloadAction<boolean>) {
      state.scenesLoaded = action.payload;
    },
    setWizardError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
  },
});

export const {
  setStep,
  setObsInstalled,
  setObsAccessGranted,
  setScenesLoaded,
  setWizardError,
} = wizardSlice.actions;

export default wizardSlice.reducer;
