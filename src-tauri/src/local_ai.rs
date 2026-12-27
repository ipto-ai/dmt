use reqwest::{Client, StatusCode};
use serde_json::{json, Value};
use std::path::PathBuf;
use std::time::Duration;

fn has_program(roots: &[PathBuf], names: &[&str]) -> bool {
    roots.iter().any(|root| {
        root.is_absolute()
            && names.iter().any(|name| {
                let path = root.join(name);
                if !path.is_file() {
                    return false;
                }
                #[cfg(unix)]
                {
                    use std::os::unix::fs::PermissionsExt;
                    path.metadata()
                        .is_ok_and(|m| m.permissions().mode() & 0o111 != 0)
                }
                #[cfg(not(unix))]
                {
                    true
                }
            })
    })
}

// Return only known client labels. Never run a discovered binary or read client profiles.
fn detect_clients() -> Vec<&'static str> {
    let mut bins: Vec<_> =
        std::env::split_paths(&std::env::var_os("PATH").unwrap_or_default()).collect();
    if let Some(home) = dirs::home_dir() {
        bins.extend([".local/bin", ".opencode/bin", ".npm-global/bin"].map(|p| home.join(p)));
    }
    #[cfg(unix)]
    bins.extend(
        [
            "/usr/local/bin",
            "/usr/bin",
            "/opt/homebrew/bin",
            "/snap/bin",
        ]
        .map(PathBuf::from),
    );
    #[cfg(windows)]
    if let Some(data) = dirs::data_dir() {
        bins.push(data.join("npm"));
    }
    let mut found = Vec::new();
    for (label, name) in [
        ("OpenCode CLI", "opencode"),
        ("Claude Code", "claude"),
        ("Codex CLI", "codex"),
    ] {
        if if cfg!(windows) {
            has_program(
                &bins,
                &[
                    &format!("{name}.exe"),
                    &format!("{name}.cmd"),
                    &format!("{name}.bat"),
                ],
            )
        } else {
            has_program(&bins, &[name])
        } {
            found.push(label);
        }
    }
    #[cfg(windows)]
    {
        use windows::Management::Deployment::PackageManager;
        let roots: Vec<_> = ["LOCALAPPDATA", "ProgramFiles", "ProgramFiles(x86)"]
            .iter()
            .filter_map(std::env::var_os)
            .map(PathBuf::from)
            .collect();
        for (label, paths) in [
            (
                "OpenCode Desktop",
                &[
                    "Programs/ai.opencode.desktop/opencode-desktop.exe",
                    "Programs/OpenCode/OpenCode.exe",
                    "OpenCode/OpenCode.exe",
                    "ai.opencode.desktop/opencode-desktop.exe",
                ][..],
            ),
            (
                "Claude Desktop",
                &[
                    "AnthropicClaude/Claude.exe",
                    "Programs/Claude/Claude.exe",
                    "Claude/Claude.exe",
                ][..],
            ),
            (
                "ChatGPT",
                &["Programs/ChatGPT/ChatGPT.exe", "ChatGPT/ChatGPT.exe"][..],
            ),
        ] {
            if has_program(&roots, paths) {
                found.push(label);
            }
        }
        if let Ok(packages) =
            PackageManager::new().and_then(|m| m.FindPackagesByUserSecurityId(&Default::default()))
        {
            for package in packages {
                if let Ok(name) = package.Id().and_then(|id| id.Name()) {
                    let label = match name.to_string().to_lowercase().as_str() {
                        "openai.chatgpt-desktop" | "openai.chatgpt" => "ChatGPT",
                        "claude" | "anthropic.claude" | "anthropicclaude" => "Claude Desktop",
                        _ => continue,
                    };
                    if !found.contains(&label) {
                        found.push(label);
                    }
                }
            }
        }
    }
    #[cfg(target_os = "macos")]
    {
        let mut roots = vec![PathBuf::from("/Applications")];
        if let Some(home) = dirs::home_dir() {
            roots.push(home.join("Applications"));
        }
        for (name, label) in [
            ("OpenCode", "OpenCode Desktop"),
            ("Claude", "Claude Desktop"),
            ("ChatGPT", "ChatGPT"),
        ] {
            if roots
                .iter()
                .any(|p| p.join(format!("{name}.app/Contents/Info.plist")).is_file())
            {
                found.push(label);
            }
        }
    }
    #[cfg(target_os = "linux")]
    if has_program(&bins, &["opencode-desktop"]) {
        found.push("OpenCode Desktop");
    }
    found
}

#[tauri::command]
pub async fn ai_clients() -> Result<Vec<&'static str>, String> {
    tauri::async_runtime::spawn_blocking(detect_clients)
        .await
        .map_err(|_| "Detection unavailable".into())
}

#[tauri::command]
pub fn ai_link(destination: &str) -> Result<(), String> {
    let url = match destination {
        "opencode" => "https://opencode.ai/docs/mcp-servers/",
        "claude" => "https://modelcontextprotocol.io/docs/develop/connect-local-servers",
        "chatgpt" => "https://chatgpt.com/download/",
        "cli" => if env!("CARGO_PKG_NAME") == "dmt" {
            "https://github.com/ipto-ai/dmt-cli/releases/latest"
        } else {
            "https://github.com/ipto-ai/RL-studio/releases/latest"
        },
        "clowd" => "https://github.com/local-llm-net/clowd/releases/latest",
        "guide" => "https://github.com/local-llm-net/clowd/blob/main/documentation/docs/guides/local-tools.md",
        "mullama" => "https://github.com/local-llm-net/mullama#install",
        _ => return Err("Unknown setup link".into()),
    };
    open::that_detached(url).map_err(|_| "Could not open your browser.".into())
}

async fn request(port: u16, token: &str, body: Option<Value>) -> Result<Value, String> {
    if port == 0 || token.len() > 4096 || token.contains(['\r', '\n']) {
        return Err("Check the local port and token.".into());
    }
    let client = Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(3))
        .timeout(Duration::from_secs(if body.is_some() { 120 } else { 8 }))
        .build()
        .map_err(|_| "Could not initialize local AI.")?;
    let base = format!("http://127.0.0.1:{port}/v1");
    let mut req = match body {
        None => client.get(format!("{base}/models")),
        Some(data) => client.post(format!("{base}/chat/completions")).json(&data),
    };
    if !token.is_empty() {
        req = req.bearer_auth(token);
    }
    let mut response = req.send().await.map_err(|e| {
        if e.is_timeout() {
            "Local AI timed out. Check the model and try again."
        } else {
            "Cannot connect. Start the local API and check the port in Settings."
        }
    })?;
    match response.status() {
        StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN => {
            return Err("Check the API token in Settings.".into())
        }
        status if !status.is_success() => {
            return Err(format!(
                "Local API returned {status}. Check that a chat model is loaded."
            ))
        }
        _ => {}
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|_| "Local response interrupted.")?
    {
        if bytes.len() + chunk.len() > 512 * 1024 {
            return Err("Local response too large.".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&bytes).map_err(|_| "Expected a local OpenAI-compatible API.".into())
}

fn valid_id(id: &str) -> bool {
    !id.trim().is_empty() && id.len() <= 256 && !id.chars().any(char::is_control)
}

#[tauri::command]
pub async fn ai_models(port: u16, token: String) -> Result<Vec<String>, String> {
    let reply = request(port, &token, None).await?;
    let models: Vec<_> = reply["data"]
        .as_array()
        .ok_or("Expected a model list.")?
        .iter()
        .filter_map(|v| v["id"].as_str())
        .filter(|id| valid_id(id))
        .take(256)
        .map(str::to_owned)
        .collect();
    if models.is_empty() {
        return Err("Connected. Load a chat model and check again.".into());
    }
    Ok(models)
}

#[tauri::command]
pub async fn ai_advice(
    port: u16,
    token: String,
    model: String,
    stats: Value,
) -> Result<String, String> {
    if !valid_id(&model) {
        return Err("Choose a chat model in Settings.".into());
    }
    let prompt = crate::advice_prompt(&stats)?;
    let body = json!({
        "model": model, "messages": [{"role":"user","content":prompt}],
        "max_tokens": 256, "stream": false, "temperature": 0.2
    });
    let reply = request(port, &token, Some(body)).await?;
    reply["choices"][0]["message"]["content"]
        .as_str()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_owned)
        .ok_or_else(|| "No guidance returned. Check the selected chat model.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn detection_checks_exact_names() {
        let exe = std::env::current_exe().unwrap();
        let roots = [exe.parent().unwrap().to_owned()];
        assert!(has_program(
            &roots,
            &[exe.file_name().unwrap().to_str().unwrap()]
        ));
        assert!(!has_program(&roots, &["missing-client-123"]));
        println!("Detected: {:?}", detect_clients());
    }
    #[test]
    fn refuses_raw_fields() {
        assert!(crate::advice_prompt(&json!({"hash":"private","observation":"secret"})).is_err());
        assert!(ai_link("https://example.org").is_err());
    }

    #[test]
    fn model_discovery_and_redirect_refusal() {
        use std::io::{Read, Write};
        use std::net::TcpListener;
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let server = std::thread::spawn(move || {
            for status in ["200 OK", "302 Found", "401 Unauthorized"] {
                let (mut socket, _) = listener.accept().unwrap();
                let mut input = [0; 4096];
                let n = socket.read(&mut input).unwrap();
                assert!(input[..n].starts_with(b"GET /v1/models "));
                write!(socket, "HTTP/1.1 {status}\r\nLocation: /other\r\nConnection: close\r\n\r\n{{\"data\":[{{\"id\":\"local\"}}]}}").unwrap();
            }
        });
        tauri::async_runtime::block_on(async {
            assert_eq!(ai_models(port, String::new()).await.unwrap(), ["local"]);
            assert!(ai_models(port, String::new())
                .await
                .unwrap_err()
                .contains("302"));
            assert!(ai_models(port, String::new())
                .await
                .unwrap_err()
                .contains("token"));
        });
        server.join().unwrap();
    }
}
