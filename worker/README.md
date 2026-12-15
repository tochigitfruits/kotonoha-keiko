# かるたの2台対戦の中継役（Cloudflare Workers）

ことのは稽古帖の「離れた相手と」かるたで使う中継役です。部屋の合言葉（4桁）ごとに Durable Object を1つ作り、2台の端末をつなぎます。

- 設置は Cloudflare のダッシュボードで、このリポジトリを読み込み、Root directory を `worker` にするだけです。
- 無料プランで動きます（Durable Objects は SQLite 方式）。
