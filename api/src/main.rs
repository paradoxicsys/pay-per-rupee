use std::net::SocketAddr;
use std::process::ExitCode;
use std::sync::Arc;

use pay_per_rupee_api::app::{Config, app};
use pay_per_rupee_api::catalog::Catalog;
use pay_per_rupee_api::date::IsoDate;
use tokio::net::TcpListener;

#[tokio::main]
async fn main() -> ExitCode {
    // Validate the bundled data first: a broken file means no server, never
    // half-working endpoints (the same rule as the website's build).
    let catalog = match Catalog::bundled(IsoDate::today_in_india()) {
        Ok(c) => Arc::new(c),
        Err(errors) => {
            for e in errors {
                eprintln!("{e}");
            }
            eprintln!("Refusing to start: fix the company data above.");
            return ExitCode::FAILURE;
        }
    };

    let (config, rejected) = Config::new(std::env::var("ALLOWED_ORIGINS").ok().as_deref());
    for o in rejected {
        eprintln!(
            "Ignoring invalid ALLOWED_ORIGINS entry: {o:?} (use full origins like https://example.com)"
        );
    }

    // Hosting platforms usually pass the port in $PORT.
    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8080);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));

    let listener = match TcpListener::bind(addr).await {
        Ok(l) => l,
        Err(e) => {
            eprintln!("Could not listen on {addr}: {e}");
            return ExitCode::FAILURE;
        }
    };
    println!(
        "Pay Per Rupee API: {} companies, listening on http://{addr}",
        catalog.len()
    );

    if let Err(e) = axum::serve(listener, app(catalog, &config))
        .with_graceful_shutdown(shutdown_signal())
        .await
    {
        eprintln!("Server error: {e}");
        return ExitCode::FAILURE;
    }
    ExitCode::SUCCESS
}

/// Finish in-flight requests before exiting on Ctrl-C or SIGTERM (what hosts send on redeploy).
async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c().await.expect("Ctrl-C handler");
    };
    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("SIGTERM handler")
            .recv()
            .await;
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        () = ctrl_c => {},
        () = terminate => {},
    }
    println!("Shutting down");
}
