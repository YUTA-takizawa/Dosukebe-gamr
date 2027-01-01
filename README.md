# Night Dice

18歳以上の二人が、合意の上で1台のスマホで遊ぶすごろくです。

- [要件定義書](docs/requirements.md)
- [画面設計](docs/screens.md)

## 開発
```
npm ci
npm run dev
npm run build
```

## 公開(GitHub Pages)
1. リポジトリを公開にする(Settings → General → Change visibility)
2. Settings → Pages → Source で「GitHub Actions」を選ぶ
3. `main` ブランチに反映すると自動で公開される

パスコードは `src/main.ts` の `PASSCODE` で変えられます(仮に `0000`)。公開コードから読めるため、保護にはなりません。
