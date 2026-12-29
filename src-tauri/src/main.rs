#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use mullama::{Context, ContextParams, Model};
use std::sync::Arc;
mod local_ai;
mod mobile;
#[path = "../../packages/ipto-network-sdk/network.rs"]
mod network;
#[path = "../../packages/ipto-network-sdk/network_desktop.rs"]
mod network_desktop;
mod storage;

fn advice_prompt(stats: &serde_json::Value) -> Result<String, String> {
    let fields = stats.as_object().ok_or("Expected profile statistics")?;
    for (key, value) in fields {
        let allowed = match key.as_str() {
            "type" => matches!(
                value.as_str(),
                Some("Table" | "Photo" | "Audio" | "Video" | "Text" | "File")
            ),
            "scores" => value
                .as_array()
                .is_some_and(|a| a.len() <= 3 && a.iter().all(|n| n.is_number())),
            "bytes" | "count" | "columns" | "missing" | "duplicates" | "irregular" | "score"
            | "width" | "height" | "seconds" | "lines" | "characters" => value.is_number(),
            _ => false,
        };
        if !allowed {
            return Err("Unexpected profile field".into());
        }
    }
    Ok(format!("Review these dataset statistics. Give two brief, specific checks before licensing this data. Do not infer ownership or value. Statistics: {stats}"))
}

#[tauri::command]
async fn review(profile: String) -> Result<String, String> {
    if profile.len() > 1024 {
        return Err("Profile too large".into());
    }
    let file = rfd::AsyncFileDialog::new()
        .add_filter("Trusted local model", &["gguf"])
        .pick_file()
        .await
        .ok_or("Model selection cancelled")?;
    tauri::async_runtime::spawn_blocking(move || infer(file.path(), &profile))
        .await
        .map_err(|e| e.to_string())?
}

fn infer(path: &std::path::Path, profile: &str) -> Result<String, String> {
    let model = Arc::new(Model::load(path).map_err(|e| e.to_string())?);
    let prompt = format!("Review these dataset statistics. Give two brief, specific checks before licensing this data. Do not infer ownership or value. Statistics: {profile}\nChecks:");
    let tokens = model
        .tokenize(&prompt, true, false)
        .map_err(|e| e.to_string())?;
    let mut ctx = Context::new(model, ContextParams::default()).map_err(|e| e.to_string())?;
    ctx.generate(&tokens, 160).map_err(|e| e.to_string())
}

#[test]
fn local_inference_if_configured() {
    if let Some(path) = std::env::var_os("DMT_TEST_GGUF") {
        let text = infer(std::path::Path::new(&path), r#"{"count":4,"duplicates":1}"#).unwrap();
        assert!(!text.trim().is_empty());
    }
}

#[tauri::command]
async fn save_offer(app: tauri::AppHandle, json: String) -> Result<(), String> {
    if json.len() > 16384 {
        return Err("Offer too large".into());
    }
    let file = rfd::AsyncFileDialog::new()
        .set_file_name("offer.json")
        .add_filter("Offer", &["json"])
        .save_file()
        .await
        .ok_or("Export cancelled")?;
    if file.path().extension().and_then(|s| s.to_str()) != Some("json") {
        return Err("Choose a .json file".into());
    }
    storage::check_destination(&app, file.path())?;
    file.write(json.as_bytes()).await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn save_recovery(data: String) -> Result<(), String> {
    if data.len() > storage::LIMIT {
        return Err("Recovery copy too large".into());
    }
    let file = rfd::AsyncFileDialog::new()
        .set_file_name("dmt-recovery.txt")
        .add_filter("Recovery copy", &["txt"])
        .save_file()
        .await
        .ok_or("Export cancelled")?;
    storage::export(file.path(), data.as_bytes())
}

fn main() {
    tauri::Builder::default()
        .manage(mobile::Session::default())
        .manage(network_desktop::Connection::default())
        .invoke_handler(tauri::generate_handler![
            network_desktop::network,
            local_ai::ai_models,
            local_ai::ai_advice,
            local_ai::ai_link,
            local_ai::ai_clients,
            review,
            save_offer,
            save_recovery,
            storage::workspace_read,
            storage::workspace_write,
            storage::workspace_info,
            storage::workspace_folder,
            storage::workspace_backup,
            mobile::interfaces,
            mobile::share,
            mobile::stop,
            mobile::pending,
            mobile::decide
        ])
        .run(tauri::generate_context!())
        .expect("Failed to launch dmt");
}
