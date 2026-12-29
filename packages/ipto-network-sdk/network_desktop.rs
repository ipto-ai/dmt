use crate::network::{self, Login, Result};
use serde_json::Value;

use serde_json::json;
use tokio::sync::Mutex;

#[derive(Default)]
pub struct Connection(Mutex<Option<Login>>);

fn open_page(id: &str) -> Result<Value> {
    let path = match id {
        "invite" => "",
        "connect" | "home" | "terms" | "account" | "business" | "listings" | "requests"
        | "offers" | "orders" | "drives" => id,
        _ if matches!(id.split_once('/'), Some(("listings" | "requests", key)) if network::valid_id(key)) => {
            id
        }
        _ => return Err("invalid_input"),
    };
    open::that(format!("{}/{path}", network::origin()?)).map_err(|_| "browser")?;
    Ok(json!({"opened":true}))
}

#[tauri::command]
pub async fn network(
    state: tauri::State<'_, Connection>,
    action: String,
    id: Option<String>,
    data: Option<Value>,
) -> Result<Value> {
    let app = match env!("CARGO_PKG_NAME") {
        "dmt" => "dmt",
        "rl-studio-desktop" => "rl-studio",
        _ => return Err("invalid_client"),
    };
    let key = id.as_deref().unwrap_or_default();
    let mut pending = state.0.lock().await;
    match action.as_str() {
        "open" => open_page(key),
        "start" => {
            let login = Login::start(app).await?;
            let display = login.display.clone();
            *pending = Some(login);
            Ok(display)
        }
        "poll" => {
            let result = pending.as_ref().ok_or("expired_token")?.poll(app).await?;
            if result["connected"] == true {
                *pending = None;
            }
            Ok(result)
        }
        "cancel" => {
            *pending = None;
            Ok(json!({"cancelled":true}))
        }
        _ => {
            if action == "logout" {
                *pending = None;
            }
            network::call(app, &action, key, data.unwrap_or(Value::Null)).await
        }
    }
}
