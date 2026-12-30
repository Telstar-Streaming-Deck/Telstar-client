use crate::obs_access::{connect_with_retry, is_obs_running, launch_obs_minimized};
use obws::Client;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use tokio::sync::Mutex;

pub fn spawn_obs_watchdog(
    app: AppHandle,
    client_slot: Arc<Mutex<Option<Client>>>,
    obs_path: String,
    port: u16,
    password: String,
    shutting_down: Arc<AtomicBool>,
    watchdog_started: Arc<AtomicBool>,
) {
    if watchdog_started.swap(true, Ordering::SeqCst) {
        return;
    }

    tauri::async_runtime::spawn(async move {
        loop {
            if shutting_down.load(Ordering::SeqCst) {
                break;
            }

            tokio::time::sleep(Duration::from_secs(4)).await;

            if shutting_down.load(Ordering::SeqCst) {
                break;
            }

            let mut needs_reconnect = false;
            {
                let guard = client_slot.lock().await;
                match guard.as_ref() {
                    Some(client) => {
                        if client.general().version().await.is_err() {
                            needs_reconnect = true;
                        }
                    }
                    None => {
                        needs_reconnect = true;
                    }
                }
            }

            if !needs_reconnect {
                continue;
            }

            let _ = app.emit("obs:status-changed", "reconnecting");

            if !is_obs_running() {
                if let Err(err) = launch_obs_minimized(&obs_path) {
                    eprintln!("Watchdog failed to relaunch OBS: {err}");
                    let _ = app.emit("obs:status-changed", "error");
                    continue;
                }
            }

            match connect_with_retry(port, &password, 10).await {
                Ok(new_client) => {
                    let mut guard = client_slot.lock().await;
                    *guard = Some(new_client);
                    let _ = app.emit("obs:status-changed", "connected");
                }
                Err(err) => {
                    eprintln!("Watchdog failed to reconnect obws: {err}");
                    let _ = app.emit("obs:status-changed", "error");
                }
            }
        }
    });
}
