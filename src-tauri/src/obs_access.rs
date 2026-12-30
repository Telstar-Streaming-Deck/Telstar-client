use obws::Client;
use rand::distributions::Alphanumeric;
use rand::Rng;
use serde_json::{json, Map, Value};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;
use sysinfo::System;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;

pub fn generate_ws_password() -> String {
    rand::thread_rng()
        .sample_iter(&Alphanumeric)
        .take(16)
        .map(char::from)
        .collect()
}

pub fn obs_websocket_config_path() -> Result<PathBuf, String> {
    let appdata = std::env::var("APPDATA")
        .map_err(|_| "APPDATA environment variable not found".to_string())?;
    Ok(PathBuf::from(appdata)
        .join("obs-studio")
        .join("plugin_config")
        .join("obs-websocket")
        .join("config.json"))
}

pub fn update_obs_websocket_config(
    config_path: &Path,
    port: u16,
    password: &str,
) -> Result<(), String> {
    if let Some(parent) = config_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create obs-websocket config dir: {e}"))?;
    }

    let mut root: Map<String, Value> = if let Ok(raw) = fs::read_to_string(config_path) {
        serde_json::from_str(&raw).unwrap_or_default()
    } else {
        Map::new()
    };

    root.insert("server_enabled".into(), json!(true));
    root.insert("server_port".into(), json!(port));
    root.insert("auth_required".into(), json!(true));
    root.insert("server_password".into(), json!(password));
    root.insert("first_load".into(), json!(false));

    let serialized = serde_json::to_string_pretty(&Value::Object(root))
        .map_err(|e| format!("Failed to serialize obs-websocket config: {e}"))?;
    fs::write(config_path, serialized)
        .map_err(|e| format!("Failed to write obs-websocket config: {e}"))
}

pub fn is_obs_running() -> bool {
    let mut sys = System::new();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);
    sys.processes().values().any(|proc| {
        let name = proc.name().to_string_lossy().to_ascii_lowercase();
        name == "obs64.exe" || name == "obs32.exe"
    })
}

pub fn terminate_running_obs() {
    let mut sys = System::new();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);
    for proc in sys.processes().values() {
        let name = proc.name().to_string_lossy().to_ascii_lowercase();
        if name == "obs64.exe" || name == "obs32.exe" {
            proc.kill();
        }
    }
}

pub fn launch_obs_minimized(obs_path: &str) -> Result<(), String> {
    let exe = Path::new(obs_path);
    let working_dir = exe
        .parent()
        .ok_or_else(|| "Invalid obs64.exe path".to_string())?;

    let mut cmd = Command::new(exe);
    cmd.current_dir(working_dir)
        .args(["--minimize-to-tray", "--disable-shutdown-check"]);

    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    cmd.spawn()
        .map_err(|e| format!("Failed to launch OBS: {e}"))?;
    Ok(())
}

pub async fn connect_with_retry(
    port: u16,
    password: &str,
    attempts: usize,
) -> Result<Client, String> {
    let mut last_err = String::new();
    for _ in 0..attempts {
        match Client::connect("127.0.0.1", port, Some(password)).await {
            Ok(client) => return Ok(client),
            Err(err) => {
                last_err = err.to_string();
                tokio::time::sleep(Duration::from_millis(600)).await;
            }
        }
    }
    Err(format!(
        "Timed out connecting to OBS WebSocket on port {port}: {last_err}"
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preserves_unrelated_obs_websocket_keys() {
        let path = std::env::temp_dir().join("telstar_obs_ws_test.json");
        fs::write(&path, r#"{"alerts_enabled": true, "server_enabled": false}"#).unwrap();

        update_obs_websocket_config(&path, 4455, "pw123").unwrap();
        let updated: Value = serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap();

        assert_eq!(updated["alerts_enabled"], json!(true));
        assert_eq!(updated["server_enabled"], json!(true));
        assert_eq!(updated["server_port"], json!(4455));
        assert_eq!(updated["server_password"], json!("pw123"));
        let _ = fs::remove_file(path);
    }
}
