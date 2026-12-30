use obws::Client;
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct ObsScenesResult {
    pub scene_collection: String,
    pub current_program_scene: String,
    pub scenes: Vec<String>,
}

pub async fn fetch_scenes(client: &Client) -> Result<ObsScenesResult, String> {
    let scene_list = client
        .scenes()
        .list()
        .await
        .map_err(|e| format!("Failed to fetch OBS scenes: {e}"))?;

    let scene_collection = client
        .scene_collections()
        .current()
        .await
        .unwrap_or_else(|_| "Default".to_string());

    let current_program_scene = scene_list
        .current_program_scene
        .map(|s| s.name)
        .unwrap_or_else(|| "None".to_string());

    let scenes: Vec<String> = scene_list
        .scenes
        .into_iter()
        .map(|s| s.id.name)
        .collect();

    Ok(ObsScenesResult {
        scene_collection,
        current_program_scene,
        scenes,
    })
}
