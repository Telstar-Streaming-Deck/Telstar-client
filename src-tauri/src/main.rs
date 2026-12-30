#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    telstar_client_lib::run();
}
