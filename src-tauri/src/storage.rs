use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File},
    io::{ErrorKind, Read, Write},
    path::{Path, PathBuf},
};
use tauri::Manager;

pub const LIMIT: usize = 32 * 1024 * 1024;
const FILE: &str = "workspace.json";

fn folder(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?
        .join("library");
    let mut builder = fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::DirBuilderExt;
        builder.mode(0o700);
    }
    builder
        .create(&dir)
        .map_err(|e| format!("Cannot open local storage: {e}"))?;
    Ok(dir)
}

// User-selected exports must never replace the active database or its lock.
pub fn check_destination(app: &tauri::AppHandle, path: &Path) -> Result<(), String> {
    let parent = path.parent().ok_or("Choose a destination folder")?;
    let parent = parent.canonicalize().map_err(|e| e.to_string())?;
    let library = folder(app)?.canonicalize().map_err(|e| e.to_string())?;
    if parent == library || path.is_symlink() {
        return Err("Choose a regular file outside DMT’s workspace folder.".into());
    }
    Ok(())
}

fn read(dir: &Path) -> Result<Option<String>, String> {
    let file = match File::open(dir.join(FILE)) {
        Ok(file) => file,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(format!("Cannot read workspace: {e}")),
    };
    let mut raw = String::new();
    file.take(LIMIT as u64 + 1)
        .read_to_string(&mut raw)
        .map_err(|e| {
            format!("Cannot read workspace.json. Preserve a copy before repairing it: {e}")
        })?;
    if raw.len() > LIMIT {
        return Err("workspace.json exceeds 32 MiB. Preserve a copy before repairing it.".into());
    }
    Ok(Some(raw))
}

fn revision(raw: &str) -> String {
    format!("{:x}", Sha256::digest(raw.as_bytes()))
}

fn stage(dir: &Path, bytes: &[u8]) -> std::io::Result<tempfile::NamedTempFile> {
    let mut temp = tempfile::NamedTempFile::new_in(dir)?;
    temp.write_all(bytes)?;
    temp.as_file().sync_all()?;
    Ok(temp)
}

fn commit(dir: &Path, expected: Option<String>, data: &str) -> Result<String, String> {
    if data.len() > LIMIT {
        return Err("Workspace exceeds 32 MiB. Back up and remove records in Storage.".into());
    }
    let doc: Value = serde_json::from_str(data).map_err(|_| "Invalid workspace JSON")?;
    if !doc["files"].is_array() || !doc["offers"].is_array() || doc["version"] != 1 {
        return Err("Invalid workspace format".into());
    }
    let lock = File::options()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .open(dir.join("workspace.lock"))
        .map_err(|e| format!("Cannot access storage: {e}"))?;
    fs2::FileExt::try_lock_exclusive(&lock).map_err(|_| "Storage is busy. Try again.")?;
    if read(dir)?.as_deref().map(revision) != expected {
        return Err(
            "Another window changed this workspace. Reopen DMT before making changes.".into(),
        );
    }
    stage(dir, data.as_bytes())
        .and_then(|temp| temp.persist(dir.join(FILE)).map_err(|e| e.error))
        .map_err(|e| format!("Workspace unchanged. Check disk space and permissions: {e}"))?;
    #[cfg(unix)]
    if let Ok(directory) = File::open(dir) {
        let _ = directory.sync_all();
    }
    Ok(revision(data))
}

pub fn export(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let dir = path.parent().ok_or("Choose a backup folder")?;
    stage(dir, bytes)
        .and_then(|temp| temp.persist_noclobber(path).map_err(|e| e.error))
        .map_err(|e| format!("Choose a new filename in a writable folder: {e}"))?;
    Ok(())
}

#[tauri::command]
pub async fn workspace_read(app: tauri::AppHandle) -> Result<Value, String> {
    let raw = read(&folder(&app)?)?;
    Ok(json!({"revision":raw.as_deref().map(revision),"raw":raw}))
}

#[tauri::command]
pub async fn workspace_write(
    app: tauri::AppHandle,
    expected: Option<String>,
    data: String,
) -> Result<String, String> {
    let dir = folder(&app)?;
    tauri::async_runtime::spawn_blocking(move || commit(&dir, expected, &data))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn workspace_info(app: tauri::AppHandle) -> Result<Value, String> {
    let dir = folder(&app)?;
    let size = match fs::metadata(dir.join(FILE)) {
        Ok(m) => m.len(),
        Err(e) if e.kind() == ErrorKind::NotFound => 0,
        Err(e) => return Err(e.to_string()),
    };
    Ok(json!({"folder":dir, "bytes":size,"free":fs2::available_space(&dir).ok()}))
}

#[tauri::command]
pub fn workspace_folder(app: tauri::AppHandle) -> Result<(), String> {
    open::that_detached(folder(&app)?).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn workspace_backup(app: tauri::AppHandle, data: String) -> Result<(), String> {
    if data.len() > LIMIT {
        return Err("Backup exceeds 32 MiB".into());
    }
    let file = rfd::AsyncFileDialog::new()
        .set_file_name("dmt-backup.json")
        .add_filter("DMT workspace", &["json"])
        .save_file()
        .await
        .ok_or("Backup cancelled")?;
    if file.path().extension().and_then(|s| s.to_str()) != Some("json") {
        return Err("Choose a new .json file".into());
    }
    check_destination(&app, file.path())?;
    export(file.path(), data.as_bytes())
}

#[cfg(test)]
mod tests {
    use super::*;
    const FIRST: &str = r#"{"version":1,"files":[],"offers":[]}"#;
    #[test]
    fn atomic_replacement_and_stale_window_protection() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = tmp.path();
        let rev = commit(dir, None, FIRST).unwrap();
        assert!(commit(dir, None, FIRST).is_err());
        assert!(commit(dir, Some(rev.clone()), "{").is_err());
        assert!(export(&dir.join(FILE), b"overwrite").is_err());
        let backup = dir.join("backup.json");
        export(&backup, FIRST.as_bytes()).unwrap();
        assert_eq!(fs::read_to_string(&backup).unwrap(), FIRST);
        assert_eq!(read(dir).unwrap().as_deref(), Some(FIRST));
        let second = format!("{FIRST}\n");
        commit(dir, Some(rev.clone()), &second).unwrap();
        assert!(commit(dir, Some(rev), FIRST).is_err());
        assert_eq!(read(dir).unwrap(), Some(second));
    }
}
