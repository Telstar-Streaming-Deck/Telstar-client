use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TelstarConfig {
    pub setup_completed: bool,
    pub obs_path: Option<String>,
    pub ws_port: u16,
    pub ws_password: Option<String>,
}

impl Default for TelstarConfig {
    fn default() -> Self {
        Self {
            setup_completed: false,
            obs_path: None,
            ws_port: 4455,
            ws_password: None,
        }
    }
}

pub fn config_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app_data_dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app_data_dir: {e}"))?;
    Ok(dir.join("config.json"))
}

pub fn load_config_from_path(path: &Path) -> TelstarConfig {
    if let Ok(raw) = fs::read_to_string(path) {
        if let Ok(cfg) = serde_json::from_str::<TelstarConfig>(&raw) {
            return cfg;
        }
    }
    TelstarConfig::default()
}

pub fn save_config_to_path(path: &Path, cfg: &TelstarConfig) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create parent dir: {e}"))?;
    }
    let json = serde_json::to_string_pretty(cfg)
        .map_err(|e| format!("Failed to serialize config: {e}"))?;
    fs::write(path, json).map_err(|e| format!("Failed to write config: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env::temp_dir;

    #[test]
    fn roundtrip_config() {
        let test_path = temp_dir().join("telstar_test_config.json");
        let cfg = TelstarConfig {
            setup_completed: true,
            obs_path: Some("C:\\Program Files\\obs-studio\\bin\\64bit\\obs64.exe".into()),
            ws_port: 4455,
            ws_password: Some("secret123".into()),
        };
        save_config_to_path(&test_path, &cfg).expect("save should succeed");
        let loaded = load_config_from_path(&test_path);
        assert!(loaded.setup_completed);
        assert_eq!(loaded.ws_port, 4455);
        assert_eq!(loaded.ws_password.as_deref(), Some("secret123"));
        let _ = fs::remove_file(test_path);
    }
}
