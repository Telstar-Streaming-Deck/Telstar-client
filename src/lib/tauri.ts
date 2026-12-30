import { invoke } from "@tauri-apps/api/core";
import { listen, UnlistenFn } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";

export interface ObsDetectResult {
  found: boolean;
  path: string | null;
  version: string | null;
}

export interface ObsScenesResult {
  scene_collection: string;
  current_program_scene: string;
  scenes: string[];
}

export interface AppInitState {
  setup_completed: boolean;
  obs_path: string | null;
  ws_port: number;
}

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function tauriGetInitState(): Promise<AppInitState> {
  if (!isTauriRuntime()) {
    return { setup_completed: false, obs_path: null, ws_port: 4455 };
  }
  return invoke<AppInitState>("get_init_state");
}

export async function tauriDetectObs(): Promise<ObsDetectResult> {
  if (!isTauriRuntime()) {
    return { found: false, path: null, version: null };
  }
  return invoke<ObsDetectResult>("detect_obs");
}

export async function tauriValidateObsPath(path: string): Promise<ObsDetectResult> {
  if (!isTauriRuntime()) {
    return { found: false, path: null, version: null };
  }
  return invoke<ObsDetectResult>("validate_obs_path", { path });
}

export async function tauriBrowseObsExe(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const selected = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "OBS Studio Executable", extensions: ["exe"] }],
    title: "Select obs64.exe",
  });
  return typeof selected === "string" ? selected : null;
}

export async function tauriInstallObsWinget(): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke("install_obs_winget");
}

export async function tauriConfigureObsAccess(): Promise<{ port: number }> {
  if (!isTauriRuntime()) {
    return { port: 4455 };
  }
  return invoke<{ port: number }>("configure_obs_access");
}

export async function tauriConnectObsManual(
  port: number,
  password: string
): Promise<{ port: number }> {
  if (!isTauriRuntime()) {
    return { port };
  }
  return invoke<{ port: number }>("connect_obs_manual", { port, password });
}

export async function tauriFetchObsScenes(): Promise<ObsScenesResult> {
  if (!isTauriRuntime()) {
    return {
      scene_collection: "Default",
      current_program_scene: "Scene",
      scenes: [],
    };
  }
  return invoke<ObsScenesResult>("get_obs_scenes");
}

export async function tauriCompleteSetup(): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke("complete_setup");
}

export async function tauriMinimizeToTray(): Promise<void> {
  if (!isTauriRuntime()) return;
  return invoke("minimize_to_tray");
}

export async function tauriListenInstallProgress(
  handler: (line: string) => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return () => {};
  return listen<string>("obs:install-progress", (event) => handler(event.payload));
}

export async function tauriListenStatusChanged(
  handler: (status: "connected" | "reconnecting" | "error") => void
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) return () => {};
  return listen<"connected" | "reconnecting" | "error">(
    "obs:status-changed",
    (event) => handler(event.payload)
  );
}
