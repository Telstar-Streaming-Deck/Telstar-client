import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import {
  ObsDetectResult,
  ObsScenesResult,
  tauriConfigureObsAccess,
  tauriConnectObsManual,
  tauriDetectObs,
  tauriFetchObsScenes,
  tauriInstallObsWinget,
  tauriValidateObsPath,
} from "@/lib/tauri";

export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

interface ObsState {
  obsPath: string | null;
  obsVersion: string | null;
  detecting: boolean;
  installing: boolean;
  installLogs: string[];
  configuringAccess: boolean;
  wsPort: number;
  connectionStatus: ConnectionStatus;
  scenes: string[];
  sceneCollection: string | null;
  currentProgramScene: string | null;
  loadingScenes: boolean;
  accessError: string | null;
}

const initialState: ObsState = {
  obsPath: null,
  obsVersion: null,
  detecting: false,
  installing: false,
  installLogs: [],
  configuringAccess: false,
  wsPort: 4455,
  connectionStatus: "idle",
  scenes: [],
  sceneCollection: null,
  currentProgramScene: null,
  loadingScenes: false,
  accessError: null,
};

export const detectObsThunk = createAsyncThunk<ObsDetectResult>(
  "obs/detect",
  async () => tauriDetectObs()
);

export const validateObsPathThunk = createAsyncThunk<ObsDetectResult, string>(
  "obs/validatePath",
  async (path) => tauriValidateObsPath(path)
);

export const installObsWingetThunk = createAsyncThunk<ObsDetectResult>(
  "obs/installWinget",
  async () => {
    await tauriInstallObsWinget();
    return tauriDetectObs();
  }
);

export const configureObsAccessThunk = createAsyncThunk<{ port: number }>(
  "obs/configureAccess",
  async () => tauriConfigureObsAccess()
);

export const connectObsManualThunk = createAsyncThunk<
  { port: number },
  { port: number; password: string }
>("obs/connectManual", async ({ port, password }) =>
  tauriConnectObsManual(port, password)
);

export const fetchObsScenesThunk = createAsyncThunk<ObsScenesResult>(
  "obs/fetchScenes",
  async () => tauriFetchObsScenes()
);

const obsSlice = createSlice({
  name: "obs",
  initialState,
  reducers: {
    appendInstallLog(state, action: PayloadAction<string>) {
      const line = action.payload.trim();
      if (!line) return;
      state.installLogs.push(line);
      if (state.installLogs.length > 50) {
        state.installLogs.shift();
      }
    },
    clearInstallLogs(state) {
      state.installLogs = [];
    },
    setConnectionStatus(state, action: PayloadAction<ConnectionStatus>) {
      state.connectionStatus = action.payload;
    },
    setAccessError(state, action: PayloadAction<string | null>) {
      state.accessError = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(detectObsThunk.pending, (state) => {
        state.detecting = true;
      })
      .addCase(detectObsThunk.fulfilled, (state, action) => {
        state.detecting = false;
        state.obsPath = action.payload.path;
        state.obsVersion = action.payload.version;
      })
      .addCase(detectObsThunk.rejected, (state) => {
        state.detecting = false;
      })
      .addCase(validateObsPathThunk.fulfilled, (state, action) => {
        state.obsPath = action.payload.path;
        state.obsVersion = action.payload.version;
      })
      .addCase(installObsWingetThunk.pending, (state) => {
        state.installing = true;
        state.installLogs = ["Starting winget installation for OBS Studio..."];
      })
      .addCase(installObsWingetThunk.fulfilled, (state, action) => {
        state.installing = false;
        state.obsPath = action.payload.path;
        state.obsVersion = action.payload.version;
      })
      .addCase(installObsWingetThunk.rejected, (state) => {
        state.installing = false;
      })
      .addCase(configureObsAccessThunk.pending, (state) => {
        state.configuringAccess = true;
        state.connectionStatus = "connecting";
        state.accessError = null;
      })
      .addCase(configureObsAccessThunk.fulfilled, (state, action) => {
        state.configuringAccess = false;
        state.wsPort = action.payload.port;
        state.connectionStatus = "connected";
      })
      .addCase(configureObsAccessThunk.rejected, (state, action) => {
        state.configuringAccess = false;
        state.connectionStatus = "error";
        state.accessError =
          action.error.message ?? "Failed to auto-configure OBS WebSocket.";
      })
      .addCase(connectObsManualThunk.pending, (state) => {
        state.configuringAccess = true;
        state.connectionStatus = "connecting";
        state.accessError = null;
      })
      .addCase(connectObsManualThunk.fulfilled, (state, action) => {
        state.configuringAccess = false;
        state.wsPort = action.payload.port;
        state.connectionStatus = "connected";
      })
      .addCase(connectObsManualThunk.rejected, (state, action) => {
        state.configuringAccess = false;
        state.connectionStatus = "error";
        state.accessError =
          action.error.message ?? "Could not connect with the provided port/password.";
      })
      .addCase(fetchObsScenesThunk.pending, (state) => {
        state.loadingScenes = true;
      })
      .addCase(fetchObsScenesThunk.fulfilled, (state, action) => {
        state.loadingScenes = false;
        state.scenes = action.payload.scenes;
        state.sceneCollection = action.payload.scene_collection;
        state.currentProgramScene = action.payload.current_program_scene;
      })
      .addCase(fetchObsScenesThunk.rejected, (state) => {
        state.loadingScenes = false;
      });
  },
});

export const {
  appendInstallLog,
  clearInstallLogs,
  setConnectionStatus,
  setAccessError,
} = obsSlice.actions;

export default obsSlice.reducer;
