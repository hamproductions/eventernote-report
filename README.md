# Eventernote Reports ✨

Comprehensive reporting and analytics for Eventernote attendance data built with Elysia + React.

**Status:** ✅ MVP COMPLETE - Backend, Database, Crawler, and Basic Frontend operational

## Tech Stack

- **Backend:** Elysia (Bun runtime)
- **Frontend:** React 19 + Vike (SSR)
- **Database:** PostgreSQL + Drizzle ORM
- **Styling:** PandaCSS + Park UI
- **State:** TanStack Query

## Prerequisites

- [Bun](https://bun.sh) installed
- PostgreSQL database (local or cloud)
- Your Eventernote user ID

## Setup

### 1. Install Dependencies

```bash
bun install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` and set your `DATABASE_URL`:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/eventernote_reports
```

### 3. Set Up Database

```bash
# Generate migration
bun run db:generate

# Run migration
bun run db:migrate

# Optional: Open Drizzle Studio
bun run db:studio
```

### 4. Generate PandaCSS

```bash
bunx panda codegen
```

## アクセス解析

GTM を使う場合は、ビルド前に `VITE_GTM_CONTAINER_ID` を設定してください。Docker では `--build-arg VITE_GTM_CONTAINER_ID=...` で渡します。コンテナーを一度だけ読み込み、ページビューと自動イベントは公開済みコンテナーの設定に従います。アプリから手動ページビューを重ねて送りません。計測先の変更は GTM 側で反映してください。

GTM を使わず GA4 を直接読み込む場合は、ウェブストリームの測定 ID を `VITE_GA4_MEASUREMENT_ID` に設定してください。Docker では `--build-arg VITE_GA4_MEASUREMENT_ID=...` で渡します。開発環境、ブラウザーの Do Not Track 有効時、設定がない場合は、どちらのタグも読み込みません。

アプリから渡すページ URL は `/` または `/eventernote-matome` のみで、クエリー、フラグメント、アカウント名、個人別のページタイトルを除きます。外部参照元はオリジンのみです。GTM 側で追加する自動イベントやタグの送信内容は、公開前にコンテナーで確認してください。GA4 直接読み込みでは、同じページのアカウント、言語、フィルター変更を重複計測しません。

GA4 直接読み込みでは、[Google の設定手順](https://developers.google.com/analytics/devguides/collection/ga4/views#disable_page_changes_based_on_browser_history_events)に従い、ウェブストリームの拡張計測で履歴変更によるページビューとその他の自動イベントを無効にしてください。アプリの手動送信との二重計測を防ぎます。

## エラー収集

既存の the-sorter と同じ Sentry 互換の自己ホスト先を使います。ブラウザーは `VITE_ERROR_DSN`、サーバーは `SENTRY_DSN` を設定します。DSN は `.env.local` または配備環境に置き、Git に追加しません。`APP_RELEASE` にコミットなどの配備識別子を設定すると、ブラウザーのビルドとサーバーの実行環境を対応させられます。Docker のブラウザー設定は `--build-arg VITE_ERROR_DSN=... --build-arg APP_RELEASE=...`、サーバー設定は実行時の環境変数で渡します。

ページ描画前のブラウザー初期化、未処理の例外・Promise 拒否、ストーリー iframe、API の処理失敗を収集します。`app=eventernote-report` と `surface` タグで既存アプリと区別します。セッション、リプレイ、トランザクション、操作履歴は送りません。リクエスト、ユーザー情報、追加コンテキスト、URL のクエリーを除去します。開発環境と localhost は対象外、サーバーは `DO_NOT_TRACK=1` でも無効です。

## Development

```bash
bun dev
```

Server runs at `http://localhost:3000`

## Build

```bash
bun run build
```

Generates:
- `dist/` - Frontend bundle
- `build/server` - Compiled server binary

## Production

```bash
bun run start:prod
```

## API Endpoints

### Get User Events
```
GET /api/events/user/:userId?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
```

### Get Artist Statistics
```
GET /api/stats/artists/:userId?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&limit=1000
```

### Get Venue Statistics
```
GET /api/stats/venues/:userId?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&limit=1000
```

### Health Check
```
GET /health
```

## Project Structure

```
src/
├── server/           # Backend (Elysia)
│   ├── crawlers/     # Eventernote crawlers
│   ├── routes/       # API routes
│   └── utils/        # Utilities
├── pages/            # Frontend (Vike)
├── components/       # React components
└── shared/           # Shared types/utils
```

## License

MIT
