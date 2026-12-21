# Pay Per Rupee API: build from the REPOSITORY ROOT (the binary embeds data/companies):
#   docker build -f api/Dockerfile -t pay-per-rupee-api .
#   docker run --rm -p 8080:8080 pay-per-rupee-api

# --- Build stage --------------------------------------------------------------
FROM rust:1.93-slim-trixie AS build
WORKDIR /app/api

# Build dependencies alone first, so code changes don't rebuild them (layer cache).
COPY api/Cargo.toml api/Cargo.lock ./
RUN mkdir src && echo "fn main() {}" > src/main.rs && touch src/lib.rs \
    && cargo build --release --locked \
    && rm -rf src

# Now the real code and the company data it embeds.
COPY data/companies /app/data/companies
COPY api/src ./src
RUN touch src/main.rs src/lib.rs && cargo build --release --locked

# --- Run stage: a small image with just the binary ----------------------------
FROM debian:trixie-slim
RUN useradd --system --uid 10001 --no-create-home api
COPY --from=build /app/api/target/release/pay-per-rupee-api /usr/local/bin/pay-per-rupee-api
USER api
ENV PORT=8080
EXPOSE 8080
CMD ["pay-per-rupee-api"]
