#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use mullama::{Context, ContextParams, Model};
use std::sync::Arc;
mod mobile;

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
async fn save_offer(json: String) -> Result<(), String> {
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
    file.write(json.as_bytes()).await.map_err(|e| e.to_string())
}

#[tauri::command]
async fn save_recovery(data: String) -> Result<(), String> {
    if data.len() > 16 * 1024 * 1024 {
        return Err("Recovery copy too large".into());
    }
    let file = rfd::AsyncFileDialog::new()
        .set_file_name("dmt-recovery.txt")
        .add_filter("Recovery copy", &["txt"])
        .save_file()
        .await
        .ok_or("Export cancelled")?;
    file.write(data.as_bytes()).await.map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .manage(mobile::Session::default())
        .invoke_handler(tauri::generate_handler![
            review,
            save_offer,
            save_recovery,
            mobile::interfaces,
            mobile::share,
            mobile::stop,
            mobile::pending,
            mobile::decide
        ])
        .run(tauri::generate_context!())
        .expect("Failed to launch dmt");
}
