# ChatGPT ↔ Claude Code GitHub Issue通信試験（2026-12-16）

## 対象
- Repo: `gusk2020/kudo-fudo-miseisen`
- Test issue: https://github.com/gusk2020/kudo-fudo-miseisen/issues/111
- Workflow: `.github/workflows/chatgpt-claude-smoke.yml`
- Trigger: **Issue #111へのgusk2020のコメントに`@claude`が含まれる場合のみ**。他のIssueやPRは起動しない。

## 状態
- これは検証用Draft PR。**既定ブランチへの統合を行うまでは、Issueコメントを受けるワークフローは稼働しない。**
- 現在のGitHub既定ブランチは`claude/stage1-map-generator`。`main`ではない。対象ブランチを変更しない。
- 認証キー`ANTHROPIC_API_KEY`はGitHub ActionsのSecretsに利用者本人が登録する。Issue、PR、チャット本文に入力しない。
- アプリ認可についてはGitHub App「Claude」の対象リポジトリへのインストール状況を確認する。

## 第1フェーズ（実行前に必要な条件）
1. GitHub App「Claude」が対象repoで利用可能である。
2. `ANTHROPIC_API_KEY` の登録が完了した（API料金・使用上限も確認）。
3. 既定ブランチにこのワークフローを反映することについて、**個別の明示許可**がある。
4. 反映後、Issue #111に`@claude`を含む試験コメントを一回投稿する。実行を繰り返さない。
5. GitHub Actions実行記録、Issueの応答、ファイル差分なしを監査する。

## 安全制約
- この試験ではcontents: readのみに制限し、ゲームのコード、セーブ、既存PR、公開先に手を触れない。
- issues: writeはIssueへの回答用である。テストはIssue #111限定。
- Actionsのサードパーティ処理はデフォルトブランチのワークフローが有効になるまで実行されない。
- API利用は従量課金の可能性がある。料金承認なく有料試験を自動開始しない。
- 失敗時は起動原因を記録し、修正はDraft PRで行い、暗黙のマージを禁止する。

## 第2フェーズ
疎通成功後、文書作成だけを許した別の検証を行う。具体的には試験用ブランチに`docs/ai-bridge/claude-smoke-result.md`をClaudeが生成し、Draft PRで結果を確認する。**第1フェーズでゲームファイルは変更しない**。

## ChatGPT向け
ユーザーに技術手順を大量に求めない。実装・検査は権限内で進め、技術記録はGitHubに残す。報告は試験成功・失敗・未確認・次操作だけを簡潔に示す。必要ならClaude向け指示は一つの非表示ワンタップコピーボタンで提供する。
