mod config;
mod obs_access;
mod obs_install;
mod obs_scenes;
mod watchdog;

use config::{config_file_path, load_config_from_path, save_config_to_path, TelstarConfig};
use obs_access::{
    connect_with_retry, generate_ws_password, is_obs_running, launch_obs_minimized,
    obs_websocket_config_path, terminate_running_obs, update_obs_websocket_config,
};
use obs_install::{
    find_obs_installation, run_winget_install, validate_obs_executable, ObsDetectResult,
};
use obs_scenes::{fetch_scenes, ObsScenesResult};
use obws::Client;
use serde::Serialize;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Manager, State,
};
use tokio::sync::Mutex;
use watchdog::spawn_obs_watchdog;

pub struct AppState {
    pub config: Mutex<TelstarConfig>,
    pub obws_client: Arc<Mutex<Option<Client>>>,
    pub shutting_down: Arc<AtomicBool>,
    pub watchdog_started: Arc<AtomicBool>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AppInitState {
    pub setup_completed: bool,
    pub obs_path: Option<String>,
    pub ws_port: u16,
}

#[derive(Debug, Clone, Serialize)]
pub struct AccessResult {
    pub port: u16,
}

#[tauri::command]
async fn get_init_state(state: State<'_, AppState>) -> Result<AppInitState, String> {
    let cfg = state.config.lock().await;
    Ok(AppInitState {
        setup_completed: cfg.setup_completed,
        obs_path: cfg.obs_path.clone(),
        ws_port: cfg.ws_port,
    })
}

#[tauri::command]
async fn detect_obs(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<ObsDetectResult, String> {
    let mut cfg = state.config.lock().await;
    let res = find_obs_installation(cfg.obs_path.as_deref());
    if res.found {
        cfg.obs_path = res.path.clone();
        if let Ok(path) = config_file_path(&app) {
            let _ = save_config_to_path(&path, &cfg);
        }
    }
    Ok(res)
}

#[tauri::command]
async fn validate_obs_path(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> Result<ObsDetectResult, String> {
    let valid = validate_obs_executable(Path::new(&path));
    if !valid {
        return Err("Selected file is not a valid obs64.exe or obs32.exe.".to_string());
    }
    let mut cfg = state.config.lock().await;
    cfg.obs_path = Some(path.clone());
    if let Ok(cfg_path) = config_file_path(&app) {
        let _ = save_config_to_path(&cfg_path, &cfg);
    }
    Ok(ObsDetectResult {
        found: true,
        path: Some(path),
        version: None,
    })
}

#[tauri::command]
async fn install_obs_winget(app: AppHandle) -> Result<(), String> {
    run_winget_install(&app).await
}

#[tauri::command]
async fn configure_obs_access(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<AccessResult, String> {
    let (obs_path, port, password) = {
        let mut cfg = state.config.lock().await;
        let obs_path = cfg
            .obs_path
            .clone()
            .ok_or_else(|| "OBS path not configured. Complete Step 1 first.".to_string())?;
        let port = if cfg.ws_port == 0 { 4455 } else { cfg.ws_port };
        let password = cfg
            .ws_password
            .clone()
            .unwrap_or_else(generate_ws_password);
        cfg.ws_port = port;
        cfg.ws_password = Some(password.clone());
        if let Ok(cfg_path) = config_file_path(&app) {
            let _ = save_config_to_path(&cfg_path, &cfg);
        }
        (obs_path, port, password)
    };

    // Try connecting first if OBS is already running with our saved credentials
    if is_obs_running() {
        if let Ok(client) = connect_with_retry(port, &password, 2).await {
            let mut guard = state.obws_client.lock().await;
            *guard = Some(client);
            spawn_obs_watchdog(
                app,
                state.obws_client.clone(),
                obs_path,
                port,
                password,
                state.shutting_down.clone(),
                state.watchdog_started.clone(),
            );
            return Ok(AccessResult { port });
        }
        // OBS is running without WebSocket enabled or with different credentials:
        // close it so config.json won't be overwritten on exit.
        terminate_running_obs();
        tokio::time::sleep(std::time::Duration::from_millis(800)).await;
    }

    let ws_cfg_path = obs_websocket_config_path()?;
    update_obs_websocket_config(&ws_cfg_path, port, &password)?;
    launch_obs_minimized(&obs_path)?;

    let client = connect_with_retry(port, &password, 20).await?;
    {
        let mut guard = state.obws_client.lock().await;
        *guard = Some(client);
    }

    spawn_obs_watchdog(
        app,
        state.obws_client.clone(),
        obs_path,
        port,
        password,
        state.shutting_down.clone(),
        state.watchdog_started.clone(),
    );

    Ok(AccessResult { port })
}

#[tauri::command]
async fn connect_obs_manual(
    app: AppHandle,
    state: State<'_, AppState>,
    port: u16,
    password: String,
) -> Result<AccessResult, String> {
    let obs_path = {
        let mut cfg = state.config.lock().await;
        cfg.ws_port = port;
        cfg.ws_password = Some(password.clone());
        if let Ok(cfg_path) = config_file_path(&app) {
            let _ = save_config_to_path(&cfg_path, &cfg);
        }
        cfg.obs_path
            .clone()
            .ok_or_else(|| "OBS path not configured.".to_string())?
    };

    if !is_obs_running() {
        launch_obs_minimized(&obs_path)?;
    }

    let client = connect_with_retry(port, &password, 15).await?;
    {
        let mut guard = state.obws_client.lock().await;
        *guard = Some(client);
    }

    spawn_obs_watchdog(
        app,
        state.obws_client.clone(),
        obs_path,
        port,
        password,
        state.shutting_down.clone(),
        state.watchdog_started.clone(),
    );

    Ok(AccessResult { port })
}

#[tauri::command]
async fn get_obs_scenes(state: State<'_, AppState>) -> Result<ObsScenesResult, String> {
    let guard = state.obws_client.lock().await;
    let client = guard
        .as_ref()
        .ok_or_else(|| "OBS WebSocket is not connected.".to_string())?;
    fetch_scenes(client).await
}

#[tauri::command]
async fn complete_setup(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let mut cfg = state.config.lock().await;
    cfg.setup_completed = true;
    let path = config_file_path(&app)?;
    save_config_to_path(&path, &cfg)
}

#[tauri::command]
async fn minimize_to_tray(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let loaded_cfg = config_file_path(&handle)
                .map(|p| load_config_from_path(&p))
                .unwrap_or_default();

            let obws_client = Arc::new(Mutex::new(None));
            let shutting_down = Arc::new(AtomicBool::new(false));
            let watchdog_started = Arc::new(AtomicBool::new(false));

            // If setup was already completed previously, start watchdog & OBS automatically
            if loaded_cfg.setup_completed {
                if let (Some(obs_path), Some(password)) =
                    (loaded_cfg.obs_path.clone(), loaded_cfg.ws_password.clone())
                {
                    spawn_obs_watchdog(
                        handle.clone(),
                        obws_client.clone(),
                        obs_path,
                        loaded_cfg.ws_port,
                        password,
                        shutting_down.clone(),
                        watchdog_started.clone(),
                    );
                }
            }

            app.manage(AppState {
                config: Mutex::new(loaded_cfg),
                obws_client,
                shutting_down: shutting_down.clone(),
                watchdog_started,
            });

            // System Tray setup
            let show_item = MenuItem::with_id(app, "show", "Show Telstar", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit Telstar", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Telstar")
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "quit" => {
                        let state = app.state::<AppState>();
                        state.shutting_down.store(true, Ordering::SeqCst);
                        app.exit(0);
                    }
                    _ => {}
                })
                .build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_init_state,
            detect_obs,
            validate_obs_path,
            install_obs_winget,
            configure_obs_access,
            connect_obs_manual,
            get_obs_scenes,
            complete_setup,
            minimize_to_tray,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Telstar application");
}
