use axum::extract::{DefaultBodyLimit, Multipart};
use axum::{
    extract::ConnectInfo,
    http::StatusCode,
    response::{Html, IntoResponse},
    routing::get,
    Router,
};
use std::sync::Arc;
use std::{
    net::{Ipv4Addr, SocketAddr},
    sync::Mutex,
    time::Duration,
};
use tokio::{task::JoinHandle, time::Instant};

const LIMIT: usize = 64 * 1024 * 1024;
struct Upload {
    name: String,
    data: axum::body::Bytes,
}
type Inbox = Arc<Mutex<Option<Upload>>>;
struct Active {
    handle: JoinHandle<()>,
    inbox: Inbox,
    deadline: Instant,
}
impl Drop for Active {
    fn drop(&mut self) {
        self.handle.abort()
    }
}

#[derive(Default)]
pub struct Session(Mutex<Option<Active>>);

#[tauri::command]
pub fn pending(session: tauri::State<Session>) -> Result<Option<(String, usize)>, String> {
    let mut guard = session.0.lock().unwrap();
    if guard
        .as_ref()
        .is_none_or(|s| s.deadline <= Instant::now() || s.handle.is_finished())
    {
        guard.take();
        return Err("Session ended".into());
    }
    let queued = guard.as_ref().unwrap().inbox.lock().unwrap();
    Ok(queued.as_ref().map(|f| (f.name.clone(), f.data.len())))
}

#[tauri::command]
pub async fn decide(
    app: tauri::AppHandle,
    accept: bool,
    session: tauri::State<'_, Session>,
) -> Result<tauri::ipc::Response, String> {
    let upload = {
        let guard = session.0.lock().unwrap();
        let active = guard
            .as_ref()
            .filter(|s| s.deadline > Instant::now())
            .ok_or("Session ended")?;
        let upload = active
            .inbox
            .lock()
            .unwrap()
            .take()
            .ok_or("No pending upload")?;
        upload
    };
    if !accept {
        return Ok(tauri::ipc::Response::new(Vec::new()));
    }
    let suffix = upload
        .name
        .rsplit_once('.')
        .map(|(_, s)| s.to_ascii_lowercase())
        .unwrap_or_default();
    let ext = match suffix.as_str() {
        "jpg" | "jpeg" | "heic" | "webp" | "png" | "gif" | "mov" | "mp4" | "m4v" | "webm"
        | "mp3" | "wav" | "m4a" | "txt" | "csv" | "json" | "pdf" => suffix.as_str(),
        _ => "bin",
    };
    let file = rfd::AsyncFileDialog::new()
        .set_file_name(format!("mobile-{}.{ext}", uuid::Uuid::new_v4().simple()))
        .save_file()
        .await
        .ok_or("Save cancelled; resend from phone to retry.")?;
    crate::storage::check_destination(&app, file.path())?;
    file.write(&upload.data).await.map_err(|e| e.to_string())?;
    Ok(tauri::ipc::Response::new(upload.data.to_vec()))
}

async fn receive(
    mut body: Multipart,
    inbox: Inbox,
    deadline: Instant,
) -> Result<&'static str, (StatusCode, &'static str)> {
    let invalid = (
        StatusCode::BAD_REQUEST,
        "Choose one nonempty file up to 64 MiB or enter a message.",
    );
    let field = body
        .next_field()
        .await
        .map_err(|_| invalid)?
        .ok_or(invalid)?;
    let message = field.name() == Some("message");
    let name = if message {
        "message.txt".to_owned()
    } else {
        field
            .file_name()
            .ok_or(invalid)?
            .rsplit(['/', '\\'])
            .next()
            .unwrap()
            .to_owned()
    };
    if name.is_empty() || name.len() > 255 || name.chars().any(char::is_control) {
        return Err(invalid);
    }
    let data = field.bytes().await.map_err(|_| invalid)?;
    if data.is_empty()
        || data.len() > LIMIT
        || (message && (data.len() > 131072 || std::str::from_utf8(&data).is_err()))
    {
        return Err(invalid);
    }
    let mut slot = inbox.lock().unwrap();
    if deadline <= Instant::now() {
        return Err((StatusCode::GONE, "Session ended."));
    }
    if slot.is_some() {
        return Err((
            StatusCode::CONFLICT,
            "Desktop approval pending. Try again later.",
        ));
    }
    *slot = Some(Upload { name, data });
    Ok("Sent. Approve and save on your desktop. Keep your original file.")
}

fn private(ip: Ipv4Addr) -> bool {
    ip.is_private() || (ip.octets()[0] == 100 && (64..128).contains(&ip.octets()[1]))
}

#[tauri::command]
pub fn interfaces() -> Result<Vec<Ipv4Addr>, String> {
    Ok(if_addrs::get_if_addrs()
        .map_err(|e| e.to_string())?
        .into_iter()
        .filter_map(|i| match i.ip() {
            std::net::IpAddr::V4(a) if private(a) => Some(a),
            _ => None,
        })
        .collect())
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Offer {
    title: String,
    license: String,
    terms: String,
    contact: String,
    hash: String,
    usd_cents: u32,
    count: Option<u32>,
    columns: Option<u16>,
    score: Option<u8>,
    bytes: u64,
}

fn escape(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

impl Offer {
    fn render(&self) -> Result<String, String> {
        if self.title.len()
            + self.license.len()
            + self.terms.len()
            + self.contact.len()
            + self.hash.len()
            > 8192
        {
            return Err("Oversized offer".into());
        }
        let stats = match (self.count, self.columns, self.score) {
            (Some(r), Some(c), Some(s)) => format!("{r} rows · {c} columns · Quality {s}/100"),
            _ => format!("{} bytes", self.bytes),
        };
        let card=format!("<small>{}</small><h1>{}</h1><strong>${}.{:02} USD</strong><p>{stats}</p><p>{}</p><p>Seller · {}</p><small>SHA-256</small><code>{}</code>",
            escape(&self.license),escape(&self.title),self.usd_cents/100,self.usd_cents%100,
            escape(&self.terms),escape(&self.contact),escape(&self.hash));
        Ok(include_str!("../mobile.html").replace("<!--OFFER-->", &card))
    }
}

#[tauri::command]
pub fn stop(session: tauri::State<Session>) {
    session.0.lock().unwrap().take();
}

#[tauri::command]
pub async fn share(
    ip: Ipv4Addr,
    offer: Option<Offer>,
    session: tauri::State<'_, Session>,
) -> Result<String, String> {
    if !interfaces()?.contains(&ip) {
        return Err("Select a local network or Tailscale IPv4 address".into());
    }
    let page = match offer {
        Some(o) => o.render()?,
        None => include_str!("../mobile.html").replace("<article>\n<!--OFFER-->\n</article>", ""),
    };
    let (url, active) = listen(ip, page).await?;
    session.0.lock().unwrap().replace(active);
    Ok(url)
}

fn allowed_peer(peer: SocketAddr) -> bool {
    matches!(peer,SocketAddr::V4(a) if private(*a.ip()) || (cfg!(test) && a.ip().is_loopback()))
}

async fn listen(ip: Ipv4Addr, page: String) -> Result<(String, Active), String> {
    let inbox = Inbox::default();
    let queue = Arc::downgrade(&inbox);
    let sharing = queue.clone();
    let gate = Arc::new(tokio::sync::Semaphore::new(1));
    let listener = tokio::net::TcpListener::bind((ip, 0))
        .await
        .map_err(|e| e.to_string())?;
    let addr = listener.local_addr().map_err(|e| e.to_string())?;
    let path = format!("/{}", uuid::Uuid::new_v4().simple());
    let deadline = tokio::time::Instant::now() + Duration::from_secs(300);
    let view = get(
        move |ConnectInfo(peer): ConnectInfo<SocketAddr>| async move {
            if sharing.upgrade().is_none() || Instant::now() >= deadline || !allowed_peer(peer) {
                return StatusCode::FORBIDDEN.into_response();
            }
            let policy="default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'";
            let headers = [
                ("cache-control", "no-store"),
                ("connection", "close"),
                ("content-security-policy", policy),
            ];
            (headers, Html(page)).into_response()
        },
    );
    let route = view.post(
        move |ConnectInfo(peer): ConnectInfo<SocketAddr>, body: Multipart| async move {
            if !allowed_peer(peer) {
                return Err((StatusCode::FORBIDDEN, "Private network required"));
            }
            let _permit = gate
                .try_acquire()
                .map_err(|_| (StatusCode::CONFLICT, "Upload in progress"))?;
            let queue = queue.upgrade().ok_or((StatusCode::GONE, "Session ended"))?;
            if queue.lock().unwrap().is_some() {
                return Err((StatusCode::CONFLICT, "Desktop approval pending"));
            }
            tokio::time::timeout_at(deadline, receive(body, queue, deadline))
                .await
                .map_err(|_| (StatusCode::GONE, "Session ended"))?
        },
    );
    let app = Router::new()
        .route(&path, route)
        .layer(DefaultBodyLimit::max(LIMIT + 16384));
    let server = tokio::spawn(async move {
        let _ = axum::serve(
            listener,
            app.into_make_service_with_connect_info::<SocketAddr>(),
        )
        .with_graceful_shutdown(tokio::time::sleep_until(deadline))
        .await;
    });
    let active = Active {
        handle: server,
        inbox,
        deadline,
    };
    Ok((format!("http://{addr}{path}"), active))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{body::Body, extract::FromRequest, http::Request};
    #[test]
    #[ignore = "requires Node, Playwright and Chrome"]
    fn phone_browser_transfer() {
        tauri::async_runtime::block_on(async {
            let (url, session) = listen(Ipv4Addr::LOCALHOST, include_str!("../mobile.html").into())
                .await
                .unwrap();
            let offer = Offer {
                title: "T".repeat(100),
                license: "Research only".into(),
                terms: "x".repeat(800),
                contact: "seller@example.invalid".into(),
                hash: "a".repeat(64),
                usd_cents: 999_999_999,
                count: Some(4),
                columns: Some(3),
                score: Some(89),
                bytes: 80,
            };
            let (note_url, notes) = listen(Ipv4Addr::LOCALHOST, offer.render().unwrap())
                .await
                .unwrap();
            let status = std::process::Command::new("node")
                .arg("../scripts/phone-test.js")
                .arg(url)
                .arg(note_url)
                .status()
                .unwrap();
            assert!(status.success());
            let file = session.inbox.lock().unwrap().take().unwrap();
            assert_eq!(file.name, "photo.png");
            assert_eq!(file.data.as_ref(), include_bytes!("../icons/32x32.png"));
            let note = notes.inbox.lock().unwrap().take().unwrap();
            assert_eq!(note.name, "message.txt");
            // HTML textarea submission normalizes lone CR and LF to CRLF.
            assert_eq!(
                note.data.as_ref(),
                "Café 👩‍🔬\r\nनमस्ते\r\n東京\r\nFin".as_bytes()
            );
        })
    }

    async fn multipart(field: &str, data: &[u8]) -> Multipart {
        let mut bytes =
            format!("--test\r\nContent-Disposition: form-data; {field}\r\n\r\n").into_bytes();
        bytes.extend_from_slice(data);
        bytes.extend_from_slice(b"\r\n--test--\r\n");
        let request = Request::post("/")
            .header("Content-Type", "multipart/form-data; boundary=test")
            .body(Body::from(bytes))
            .unwrap();
        Multipart::from_request(request, &()).await.unwrap()
    }

    #[test]
    fn phone_submissions_require_a_free_inbox_and_live_session() {
        tauri::async_runtime::block_on(async {
            let inbox = Inbox::default();
            let deadline = Instant::now() + Duration::from_secs(30);
            for (field, data, name) in [
                ("name=\"message\"", b"field note".as_slice(), "message.txt"),
                (
                    "name=\"file\"; filename=\"camera/photo.jpg\"",
                    b"\xff\xd8\0\xfe".as_slice(),
                    "photo.jpg",
                ),
                (
                    "name=\"file\"; filename=\"clip.mp4\"",
                    b"\0\0\0\x18ftyp".as_slice(),
                    "clip.mp4",
                ),
            ] {
                receive(multipart(field, data).await, inbox.clone(), deadline)
                    .await
                    .unwrap();
                let conflict = receive(multipart(field, data).await, inbox.clone(), deadline)
                    .await
                    .unwrap_err();
                assert_eq!(conflict.0, StatusCode::CONFLICT);
                let item = inbox.lock().unwrap().take().unwrap();
                assert_eq!(item.name, name);
                assert_eq!(item.data.as_ref(), data);
            }
            let expired = receive(
                multipart("name=\"message\"", b"late").await,
                inbox.clone(),
                Instant::now(),
            )
            .await
            .unwrap_err();
            assert_eq!(expired.0, StatusCode::GONE);
            assert!(inbox.lock().unwrap().is_none());
        });
    }
    #[test]
    fn network_ranges() {
        for ip in [
            "10.0.0.2",
            "192.168.1.9",
            "172.16.0.3",
            "100.64.0.1",
            "100.127.255.255",
        ] {
            assert!(private(ip.parse().unwrap()))
        }
        for ip in ["0.0.0.0", "100.128.0.1", "1.1.1.1", "127.0.0.1"] {
            assert!(!private(ip.parse().unwrap()))
        }
    }
    #[test]
    fn template_escapes_content() {
        assert_eq!(escape("<b>&"), "&lt;b&gt;&amp;");
        assert_eq!(
            include_str!("../mobile.html")
                .matches("<!--OFFER-->")
                .count(),
            1
        );
    }
}
