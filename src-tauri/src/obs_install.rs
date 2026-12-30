use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Debug, Clone, Serialize)]
pub struct ObsDetectResult {
    pub found: bool,
    pub path: Option<String>,
    pub version: Option<String>,
}

pub fn validate_obs_executable(path: &Path) -> bool {
    path.is_file()
        && path
            .file_name()
            .and_then(|n| n.to_str())
            .map(|n| n.eq_ignore_ascii_case("obs64.exe") || n.eq_ignore_ascii_case("obs32.exe"))
            .unwrap_or(false)
}

#[cfg(windows)]
fn detect_from_registry() -> Option<PathBuf> {
    use winreg::enums::*;
    use winreg::RegKey;

    let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
    let keys = [
        "SOFTWARE\\OBS Studio",
        "SOFTWARE\\WOW6432Node\\OBS Studio",
    ];
    for key_path in keys {
        if let Ok(key) = hklm.open_subkey(key_path) {
            if let Ok(install_dir) = key.get_value::<String, _>("") {
                let candidate = PathBuf::from(install_dir)
                    .join("bin")
                    .join("64bit")
                    .join("obs64.exe");
                if validate_obs_executable(&candidate) {
                    return Some(candidate);
                }
            }
        }
    }
    None
}

#[cfg(not(windows))]
fn detect_from_registry() -> Option<PathBuf> {
    None
}

pub fn find_obs_installation(saved_path: Option<&str>) -> ObsDetectResult {
    if let Some(p) = saved_path {
        let candidate = PathBuf::from(p);
        if validate_obs_executable(&candidate) {
            return ObsDetectResult {
                found: true,
                path: Some(candidate.to_string_lossy().to_string()),
                version: None,
            };
        }
    }

    if let Some(reg_path) = detect_from_registry() {
        return ObsDetectResult {
            found: true,
            path: Some(reg_path.to_string_lossy().to_string()),
            version: None,
        };
    }

    let mut candidates = vec![
        PathBuf::from(r"C:\Program Files\obs-studio\bin\64bit\obs64.exe"),
        PathBuf::from(r"C:\Program Files (x86)\obs-studio\bin\64bit\obs64.exe"),
    ];
    if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
        candidates.push(
            PathBuf::from(local_app_data)
                .join("Programs")
                .join("obs-studio")
                .join("bin")
                .join("64bit")
                .join("obs64.exe"),
        );
    }

    for candidate in candidates {
        if validate_obs_executable(&candidate) {
            return ObsDetectResult {
                found: true,
                path: Some(candidate.to_string_lossy().to_string()),
                version: None,
            };
        }
    }

    ObsDetectResult {
        found: false,
        path: None,
        version: None,
    }
}

pub async fn run_winget_install(app: &AppHandle) -> Result<(), String> {
    let mut cmd = Command::new("winget");
    cmd.args([
        "install",
        "-e",
        "--id",
        "OBSProject.OBSStudio",
        "--silent",
        "--accept-package-agreements",
        "--accept-source-agreements",
    ])
    .stdout(Stdio::piped())
    .stderr(Stdio::piped());

    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to launch winget (is App Installer installed?): {e}"))?;

    if let Some(stdout) = child.stdout.take() {
        let app_clone = app.clone();
        tokio::spawn(async move {
            let mut reader = BufReader::new(stdout).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                let _ = app_clone.emit("obs:install-progress", line);
            }
        });
    }

    if let Some(stderr) = child.stderr.take() {
        let app_clone = app.clone();
        tokio::spawn(async move {
            let mut reader = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                let _ = app_clone.emit("obs:install-progress", line);
            }
        });
    }

    let status = child
        .wait()
        .await
        .map_err(|e| format!("Failed waiting for winget: {e}"))?;

    if !status.success() {
        return Err(format!(
            "winget exited with status {}. You can install OBS manually or browse for obs64.exe.",
            status
        ));
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::File;

    #[test]
    fn validates_obs_exe_name() {
        let temp_exe = std::env::temp_dir().join("obs64.exe");
        let _ = File::create(&temp_exe);
        assert!(validate_obs_executable(&temp_exe));
        let _ = std::fs::remove_file(&temp_exe);

        assert!(!validate_obs_executable(Path::new("C:\\nonexistent\\notepad.exe")));
    }
}
